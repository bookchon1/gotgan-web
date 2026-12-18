import { Fragment, useMemo, useState } from 'react'
import { ErrorBanner, LoadingRow, EmptyRow } from '../components/States'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { won } from '../lib/format'
import { useAuth } from '../lib/auth'
import { notifyApprovalsChanged } from '../lib/pendingApprovals'
import type { Approval, ApprovalLine, Employee, Payslip, PayrollRun } from '../types/db'
import { ApprovalDraftModal } from './ApprovalDraftModal'
import { ApprDetail, parseOrder } from '../components/ApprDetail'
import { formByName, parseFormMemo } from '../lib/apprForms'

const KIND_BADGE: Record<string, { cls: string; label: string }> = {
  지출결의서: { cls: 'badge gold', label: '지출결의' },
  품의: { cls: 'badge blue', label: '품의서' },
  휴가: { cls: 'badge', label: '휴가신청' },
  일반: { cls: 'badge', label: '일반' },
}

type Folder = 'pending' | 'received' | 'drafted' | 'done' | 'temp'

export default function Approvals() {
  const { me, isAdmin } = useAuth()
  const [folder, setFolder] = useState<Folder>(() => {
    const raw = new URLSearchParams(window.location.search).get('folder')
    const f = (raw === 'cc' ? 'received' : raw) as Folder | null // 참조문서는 수신문서로 합침
    return f && ['pending', 'received', 'drafted', 'done', 'temp'].includes(f) ? f : 'pending'
  })
  const [openId, setOpenId] = useState<string | null>(null) // 내용을 펼친 문서

  const apprQ = useQuery<Approval[]>(
    async () => await supabase.from('approvals').select('*').order('req_date', { ascending: false }),
    [],
  )
  const linesQ = useQuery<ApprovalLine[]>(
    async () => await supabase.from('approval_lines').select('*').order('seq', { ascending: true }),
    [],
  )
  const empQ = useQuery<Pick<Employee, 'id' | 'name'>[]>(
    async () => await supabase.from('employees').select('id,name'),
    [],
  )
  // 수신 문서함: 나에게 수신된 급여명세서 (본인 것만 — RLS 로 보장)
  const mySlipsQ = useQuery<Payslip[]>(
    async () =>
      me?.id
        ? await supabase.from('payslips').select('*').eq('employee_id', me.id).not('pay_date', 'is', null) // 배포(지급일 기록)된 것만
        : { data: [], error: null },
    [me?.id],
  )
  const runsQ = useQuery<PayrollRun[]>(
    async () => await supabase.from('payroll_runs').select('*'),
    [],
  )
  const runYm = useMemo(
    () => Object.fromEntries((runsQ.data ?? []).map((r) => [r.id, r.ym])),
    [runsQ.data],
  )
  const mySlips = useMemo(() => {
    const s = [...(mySlipsQ.data ?? [])]
    s.sort((a, b) => (runYm[b.run_id] ?? '').localeCompare(runYm[a.run_id] ?? ''))
    return s
  }, [mySlipsQ.data, runYm])

  const empName = useMemo(() => {
    const m: Record<string, string> = {}
    for (const e of empQ.data ?? []) m[e.id] = e.name
    return m
  }, [empQ.data])

  const linesByAppr = useMemo(() => {
    const m: Record<string, ApprovalLine[]> = {}
    for (const l of linesQ.data ?? []) (m[l.approval_id] ??= []).push(l)
    return m
  }, [linesQ.data])

  // 임시보관('기안' 상태)은 본인에게만 보이고 결재 흐름에는 들어가지 않는다
  const raw = apprQ.data ?? []
  const all = raw.filter((a) => a.status !== '기안')

  // 폴더별 필터
  const myId = me?.id
  const temps = raw.filter((a) => a.status === '기안' && a.drafter_id === myId)
  const pending = all.filter((a) => {
    const lines = linesByAppr[a.id] ?? []
    // 내 차례 = 내게 아직 대기인 결재선이 있고, 그 앞 단계가 모두 승인됨 (반려/회계접수완료 제외)
    if (a.status === '반려' || a.status === '회계접수' || a.status === '회수') return false
    const sorted = lines.slice().sort((x, y) => x.seq - y.seq)
    const myIdx = sorted.findIndex((l) => l.approver_id === myId && l.decided === '대기')
    if (myIdx < 0) return false
    return sorted.slice(0, myIdx).every((l) => l.decided === '승인')
  })
  // 참조 문서: 내가 참조자로 지정된 문서 (열람 전용)
  const ccDocs = all.filter((a) => (linesByAppr[a.id] ?? []).some((l) => l.role === '참조' && l.approver_id === myId))
  const done = all.filter((a) => {
    if (a.status === '회계접수') return true
    if (a.status !== '승인' || a.kind === '지출결의서') return false
    // 회계접수 단계가 아직 대기 중인 문서는 접수 전까지 완료 문서가 아님
    return !(linesByAppr[a.id] ?? []).some((l) => l.role === '회계접수' && l.decided === '대기')
  })
  // 상신한 문서: 내가 올린 문서 전부 (결재 완료 · 결재 진행중 표시). 완료 문서함에도 함께 나온다.
  const doneIds = new Set(done.map((d) => d.id))
  const drafted = all.filter((a) => a.drafter_id === myId)
  const stateLabel = (a: Approval) => (doneIds.has(a.id) ? '결재완료' : a.status === '반려' ? '반려' : a.status === '회수' ? '회수' : '결재진행중')

  const baseList = folder === 'pending' ? pending : folder === 'drafted' ? drafted : folder === 'received' ? ccDocs : folder === 'temp' ? temps : done
  // 검색·필터: 제목/문서번호/기안자, 종류, 기간(기안일), 상태
  const [kw, setKw] = useState('')
  const [kindF, setKindF] = useState('all')
  const [stF, setStF] = useState('all')
  const [fromD, setFromD] = useState('')
  const [toD, setToD] = useState('')
  const filtering = !!(kw.trim() || kindF !== 'all' || stF !== 'all' || fromD || toD)
  const list = baseList.filter((a) => {
    const q = kw.trim().toLowerCase()
    if (q) {
      const hay = `${a.title ?? ''} ${a.doc_no ?? ''} ${a.memo ?? ''} ${a.drafter_id ? empName[a.drafter_id] ?? '' : ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (kindF !== 'all' && a.kind !== kindF) return false
    if (stF !== 'all' && a.status !== stF) return false
    const d = (a.req_date ?? '').slice(0, 10)
    if (fromD && d < fromD) return false
    if (toD && d > toD) return false
    return true
  }).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent)) // 긴급 문서 먼저
  const title =
    folder === 'pending'
      ? '결재대기'
      : folder === 'received'
        ? '수신문서'
        : folder === 'drafted'
          ? '상신문서'
          : folder === 'temp'
            ? '임시보관'
            : '완료문서'

  const loading = apprQ.loading || linesQ.loading
  const hasAct = folder === 'pending' || folder === 'drafted' || folder === 'temp'
  const [editDraft, setEditDraft] = useState<Approval | null>(null)
  const [reDraft, setReDraft] = useState<Approval | null>(null)
  const [busy, setBusy] = useState(false)
  const [draftOpen, setDraftOpen] = useState(false)

  const reload = () => {
    apprQ.reload()
    linesQ.reload()
    notifyApprovalsChanged() // 사이드바 알림 숫자 갱신
  }

  // 회수: 상신자가 본인 문서를 결재 시작 전에 되돌린다
  const [recallId, setRecallId] = useState<string | null>(null)
  const [actErr, setActErr] = useState<string | null>(null)
  const [comments, setComments] = useState<Record<string, string>>({}) // 문서별 결재 의견 입력값
  const canRecall = (a: Approval, lines: ApprovalLine[]) =>
    a.drafter_id === myId &&
    (a.status === '진행' || a.status === '기안') &&
    lines.filter((l) => l.role !== '기안' && l.role !== '참조').every((l) => l.decided === '대기')
  const [delId, setDelId] = useState<string | null>(null)
  // 회수한 문서 삭제 (결재선은 함께 삭제됨)
  async function removeDoc(a: Approval) {
    if (delId !== a.id) return setDelId(a.id)
    setDelId(null)
    setActErr(null)
    setBusy(true)
    const { data, error } = await supabase.from('approvals').delete().eq('id', a.id).eq('status', '회수').select('id')
    setBusy(false)
    if (error) return setActErr(error.message)
    if (!data || data.length === 0) return setActErr('삭제되지 않았습니다 (권한 확인 — SQL 29 실행 필요)')
    setOpenId(null)
    reload()
  }
  // 임시보관 문서 삭제 (먼저 '회수'로 바꾼 뒤 삭제 — 삭제 권한 정책이 회수 문서만 허용)
  async function removeDraft(a: Approval) {
    if (delId !== a.id) return setDelId(a.id)
    setDelId(null)
    setActErr(null)
    setBusy(true)
    const { data: u, error: ue } = await supabase.from('approvals').update({ status: '회수' }).eq('id', a.id).eq('status', '기안').select('id')
    if (ue || !u || u.length === 0) {
      setBusy(false)
      return setActErr(ue?.message ?? '삭제되지 않았습니다.')
    }
    const { error } = await supabase.from('approvals').delete().eq('id', a.id).eq('status', '회수')
    setBusy(false)
    if (error) setActErr(error.message)
    setOpenId(null)
    reload()
  }
  async function recall(a: Approval) {
    if (recallId !== a.id) return setRecallId(a.id)
    setRecallId(null)
    setActErr(null)
    setBusy(true)
    const { data, error } = await supabase.from('approvals').update({ status: '회수' }).eq('id', a.id).in('status', ['진행', '기안']).select('id')
    if (error || !data || data.length === 0) {
      setBusy(false)
      return setActErr(error?.message ?? '회수되지 않았습니다. 이미 결재가 진행됐을 수 있습니다.')
    }
    // 현장 정산 결의서: 잠긴 일일기록을 풀어 다시 정산할 수 있게 한다
    await supabase.from('site_logs').update({ locked: false, settle_status: '미정산', approval_id: null }).eq('approval_id', a.id)
    // 미술 재고 품의: 상신 때 올라간 입고예정 수량을 되돌린다
    const { data: mv } = await supabase.from('art_supply_moves').select('id,supply_id,qty').eq('approval_id', a.id).eq('kind', '발주')
    for (const m of (mv ?? []) as { id: string; supply_id: string; qty: number }[]) {
      const { data: sp } = await supabase.from('art_supplies').select('incoming').eq('id', m.supply_id).maybeSingle()
      if (sp) await supabase.from('art_supplies').update({ incoming: Math.max(0, ((sp as { incoming: number }).incoming ?? 0) - m.qty) }).eq('id', m.supply_id)
      await supabase.from('art_supply_moves').delete().eq('id', m.id)
    }
    // 상품 재고 품의: 본문의 품목·수량으로 입고예정을 되돌린다 (품목명 기준)
    if (a.kind === '품의' && a.dept_key === 'product' && a.memo) {
      const o = parseOrder(a.memo)
      for (const r of o?.rows ?? []) {
        const qty = parseInt(r.qty.replace(/,/g, ''), 10) || 0
        const { data: inv } = await supabase.from('inventory').select('id,incoming').eq('name', r.name).maybeSingle()
        if (inv && qty > 0) await supabase.from('inventory').update({ incoming: Math.max(0, ((inv as { incoming: number }).incoming ?? 0) - qty) }).eq('id', (inv as { id: string }).id)
      }
    }
    setBusy(false)
    reload()
  }

  // 승인/반려 처리
  async function decide(a: Approval, decision: '승인' | '반려') {
    const lines = (linesByAppr[a.id] ?? []).slice().sort((x, y) => x.seq - y.seq)
    const myLine = lines.find((l) => l.approver_id === myId && l.decided === '대기')
    if (!myLine) return
    const cmt = (comments[a.id] ?? '').trim()
    if (decision === '반려' && !cmt) {
      setOpenId(a.id)
      setActErr('반려할 때는 문서를 펼쳐 아래 "결재 의견"에 사유를 적어 주세요.')
      return
    }
    setActErr(null)
    setBusy(true)
    // 내 단계 처리 (의견이 있으면 함께 저장)
    const { error: lineErr } = await supabase
      .from('approval_lines')
      .update({ decided: decision, decided_at: new Date().toISOString(), ...(cmt ? { comment: cmt } : {}) })
      .eq('id', myLine.id)
    if (lineErr) {
      setBusy(false)
      setActErr(lineErr.message.includes('comment') ? '결재 의견 저장에 필요한 SQL 37번을 먼저 실행해 주세요.' : lineErr.message)
      return
    }

    if (decision === '반려') {
      await supabase.from('approvals').update({ status: '반려' }).eq('id', a.id)
    } else {
      // 승인: 남은 검토·승인 단계(회계접수 제외)가 있나?
      const remainApproval = lines.some(
        (l) => l.id !== myLine.id && (l.role === '검토' || l.role === '합의' || l.role === '승인') && l.decided === '대기',
      )
      const isAcctStep = myLine.role === '회계접수'
      let newStatus: Approval['status'] = a.status
      if (isAcctStep) {
        newStatus = '회계접수'
      } else if (!remainApproval) {
        // 승인 단계 모두 끝 → 회계접수 단계가 있으면 '승인'(회계접수 대기), 없으면 '승인'
        newStatus = '승인'
      } else {
        newStatus = '진행'
      }
      await supabase.from('approvals').update({ status: newStatus }).eq('id', a.id)

      // 지출결의서가 최종 승인되면 회계 전표 생성 (회계접수 단계에서)
      if (isAcctStep && a.kind === '지출결의서' && a.amount) {
        await supabase.from('acct_tx').insert({
          date: new Date().toISOString().slice(0, 10),
          biz_code: a.biz_code ?? '법인',
          dept_key: a.dept_key,
          tx_type: '지출',
          account: a.account,
          amount: a.amount,
          memo: a.title ?? a.memo,
          project_id: a.project_id,
          budget_item: a.budget_item,
          src: '결의서',
          year: new Date().getFullYear(),
        })
      }
    }
    setBusy(false)
    reload()
  }

  return (
    <div className="page on ap">
      <header className="ap-head">
        <div>
          <h1>전자결재</h1>
          <p>
            {pending.length > 0 ? (
              <>
                내가 결재할 문서 <b>{pending.length}건</b>이 있습니다.
              </>
            ) : (
              '지금 결재할 문서가 없습니다.'
            )}
            {drafted.filter((a) => !doneIds.has(a.id) && a.status === '진행').length > 0 && ` · 결재가 진행 중인 상신 ${drafted.filter((a) => !doneIds.has(a.id) && a.status === '진행').length}건`}
          </p>
        </div>
        <button className="ap-new" onClick={() => setDraftOpen(true)}>
          <span>＋</span> 기안 작성
        </button>
      </header>

      <nav className="ap-tabs" role="tablist">
        <Tab k="pending" cur={folder} set={setFolder} title="결재대기" n={pending.length} hot />
        <Tab k="received" cur={folder} set={setFolder} title="수신문서" n={ccDocs.length + mySlips.length} />
        <Tab k="drafted" cur={folder} set={setFolder} title="상신문서" n={drafted.length} />
        <Tab k="done" cur={folder} set={setFolder} title="완료문서" n={done.length} />
        <Tab k="temp" cur={folder} set={setFolder} title="임시보관" n={temps.length} />
      </nav>

      {!(folder === 'received' && ccDocs.length === 0 && (mySlips.length > 0 || mySlipsQ.loading)) && (
      <section className="ap-card">
        <ErrorBanner error={apprQ.error} table="approvals" />
        {actErr && <div className="login-alert err" style={{ margin: '0 0 8px' }}>{actErr}</div>}
        <div className="ap-sec">
          <h2>
            {title} <span>{loading ? '…' : filtering ? `${list.length} / ${baseList.length}` : list.length}</span>
          </h2>
        </div>
        <div className="ap-bar">
          <label className="ap-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4-4" />
            </svg>
            <input placeholder="검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
          <select className="ap-sel" value={kindF} onChange={(e) => setKindF(e.target.value)}>
            <option value="all">전체 종류</option>
            <option value="지출결의서">지출결의</option>
            <option value="품의">업무기안·품의</option>
            <option value="휴가">휴가신청</option>
            <option value="일반">출장·연장근무·기타</option>
          </select>
          <select className="ap-sel" value={stF} onChange={(e) => setStF(e.target.value)}>
            <option value="all">전체 상태</option>
            <option value="진행">진행</option>
            <option value="승인">승인</option>
            <option value="반려">반려</option>
            <option value="회수">회수</option>
            <option value="회계접수">회계접수</option>
          </select>
          <div className="ap-range" title="기안일 기간">
            <input type="date" value={fromD} onChange={(e) => setFromD(e.target.value)} aria-label="기안일 시작" />
            <span>~</span>
            <input type="date" value={toD} onChange={(e) => setToD(e.target.value)} aria-label="기안일 끝" />
          </div>
          {filtering && (
            <button
              className="ap-lnk"
              onClick={() => {
                setKw('')
                setKindF('all')
                setStF('all')
                setFromD('')
                setToD('')
              }}
            >
              초기화
            </button>
          )}
        </div>
        <div className="tbl-wrap">
          <table className="ap-tbl">
            <thead>
              <tr>
                <th>문서</th>
                <th>기안자</th>
                <th>종류</th>
                <th>결재 진행</th>
                <th style={{ textAlign: 'right' }}>금액</th>
                {(hasAct) && <th style={{ textAlign: 'right' }}>처리</th>}
              </tr>
            </thead>
            <tbody>
              {loading && <LoadingRow cols={hasAct ? 6 : 5} />}
              {!loading &&
                list.map((a) => {
                  const kb = KIND_BADGE[a.kind] ?? KIND_BADGE['일반']
                  const lines = linesByAppr[a.id] ?? []
                  const on = openId === a.id
                  const colN = hasAct ? 6 : 5
                  return (
                    <Fragment key={a.id}>
                    <tr style={{ cursor: 'pointer' }} className={on ? 'pf-row on' : undefined} onClick={() => setOpenId(on ? null : a.id)}>
                      <td>
                        <div className="t-title">{a.title || a.memo}{a.status === '회수' && <span className="badge gray" style={{ marginLeft: 6 }}>회수</span>}</div>
                        <div className="t-sub">
                          {folder === 'drafted' && <span className={`ap-st${doneIds.has(a.id) ? ' ok' : ''}`}>{stateLabel(a)}</span>}
                          {a.doc_no} · {on ? '내용 접기 ▴' : '내용 보기 ▾'}
                        </div>
                      </td>
                      <td>
                        {a.drafter_id && empName[a.drafter_id] ? (
                          <span className="ap-who">
                            <i>{empName[a.drafter_id].slice(0, 1)}</i>
                            {empName[a.drafter_id]}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className={kb.cls}>{(() => { const t = parseFormMemo(a.memo); return (t && formByName(t.form)?.label) || kb.label })()}</span>
                      </td>
                      <td>
                        <ApprFlow lines={lines} empName={empName} />
                      </td>
                      <td className="tnum" style={{ textAlign: 'right' }}>
                        {a.amount ? won(a.amount) + '원' : '—'}
                      </td>
                      {folder === 'pending' && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                          <button className="ap-ok" onClick={() => decide(a, '승인')} disabled={busy}>
                            승인
                          </button>
                          <button className="ap-no" onClick={() => decide(a, '반려')} disabled={busy}>
                            반려
                          </button>
                        </td>
                      )}
                      {folder === 'temp' && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                          <button className="sp-btn b1" onClick={() => setEditDraft(a)} disabled={busy}>
                            이어쓰기
                          </button>
                          <button
                            className="sp-btn b2"
                            style={delId === a.id ? { color: 'var(--danger,#c0392b)', fontWeight: 800, marginLeft: 5 } : { marginLeft: 5 }}
                            onClick={() => removeDraft(a)}
                            onBlur={() => setDelId(null)}
                            disabled={busy}
                          >
                            {delId === a.id ? '정말 삭제' : '삭제'}
                          </button>
                        </td>
                      )}
                      {folder === 'drafted' && (
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                          {a.status === '회수' ? (
                            <>
                              <button className="sp-btn b1" onClick={() => setReDraft(a)} disabled={busy}>
                                재기안
                              </button>
                              <span style={{ display: 'inline-block', width: 5 }} />
                              <button
                                className="sp-btn b2"
                                style={delId === a.id ? { color: 'var(--danger,#c0392b)', fontWeight: 800 } : undefined}
                                onClick={() => removeDoc(a)}
                                onBlur={() => setDelId(null)}
                                disabled={busy}
                              >
                                {delId === a.id ? '정말 삭제' : '삭제'}
                              </button>
                            </>
                          ) : canRecall(a, lines) ? (
                            <button
                              className="sp-btn b2"
                              style={recallId === a.id ? { color: 'var(--danger,#c0392b)', fontWeight: 800 } : undefined}
                              onClick={() => recall(a)}
                              onBlur={() => setRecallId(null)}
                              disabled={busy}
                            >
                              {recallId === a.id ? '정말 회수' : '회수'}
                            </button>
                          ) : a.status === '반려' ? (
                            <button className="sp-btn b1" onClick={() => setReDraft(a)} disabled={busy}>
                              재기안
                            </button>
                          ) : (
                            <span className="t-sub" title="결재가 시작된 문서는 회수할 수 없습니다">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                    {on && (
                      <tr className="pf-edit">
                        <td colSpan={colN}>
                          <ApprDetail a={a} lines={lines} empName={empName} />
                          <CcManager a={a} lines={lines} empName={empName} canEdit={isAdmin || a.drafter_id === myId} onChanged={reload} />
                          {folder === 'pending' && (
                            <div style={{ marginTop: 12 }}>
                              <div className="ad-sec">결재 의견</div>
                              <textarea
                                className="ctl"
                                rows={2}
                                value={comments[a.id] ?? ''}
                                onChange={(e) => setComments((p) => ({ ...p, [a.id]: e.target.value }))}
                                placeholder="의견"
                                onClick={(e) => e.stopPropagation()}
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  )
                })}
              {!loading && list.length === 0 && (
                <tr className="ap-empty">
                  <td colSpan={hasAct ? 6 : 5}>
                    <div className="ap-zero">
                      <i>{folder === 'pending' ? '✓' : '·'}</i>
                      <b>{filtering ? '조건에 맞는 문서가 없습니다' : folder === 'pending' ? '결재할 문서가 없습니다' : folder === 'temp' ? '임시보관한 문서가 없습니다' : folder === 'received' ? '수신된 문서가 없습니다' : '문서가 없습니다'}</b>
                      <span>
                        {filtering
                          ? '검색어나 필터를 바꿔 보세요.'
                          : folder === 'pending'
                            ? '내 차례가 된 문서가 생기면 여기에 표시됩니다.'
                            : '새 기안은 오른쪽 위 기안 작성 버튼에서 올릴 수 있습니다.'}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      )}
      {folder === 'received' && (mySlips.length > 0 || mySlipsQ.loading || !!mySlipsQ.error) && (
        <ReceivedBox slips={mySlips} runYm={runYm} loading={mySlipsQ.loading || runsQ.loading} error={mySlipsQ.error} meName={me?.name ?? ''} />
      )}

      {reDraft && (
        <ApprovalDraftModal
          reuse
          draft={reDraft}
          draftLines={linesByAppr[reDraft.id] ?? []}
          onClose={() => setReDraft(null)}
          onCreated={() => {
            setReDraft(null)
            setFolder('drafted')
            reload()
          }}
        />
      )}
      {editDraft && (
        <ApprovalDraftModal
          draft={editDraft}
          draftLines={linesByAppr[editDraft.id] ?? []}
          onClose={() => setEditDraft(null)}
          onCreated={() => {
            setEditDraft(null)
            reload()
          }}
        />
      )}
      {draftOpen && (
        <ApprovalDraftModal
          onClose={() => setDraftOpen(false)}
          onCreated={() => {
            setDraftOpen(false)
            reload()
          }}
        />
      )}
    </div>
  )
}

function Tab({ k, cur, set, title, n, hot }: { k: Folder; cur: Folder; set: (f: Folder) => void; title: string; n: number; hot?: boolean }) {
  return (
    <button role="tab" aria-selected={cur === k} className={`ap-tab${cur === k ? ' on' : ''}${hot && n > 0 ? ' hot' : ''}`} onClick={() => set(k)}>
      <small>{title}</small>
      <b className="tnum">{n}</b>
    </button>
  )
}

// 결재선 진행 표시 (시안 appr-flow)
function ApprFlow({ lines: all, empName }: { lines: ApprovalLine[]; empName?: Record<string, string> }) {
  const lines = all.filter((l) => l.role !== '참조')
  if (lines.length === 0) return <span className="t-sub">—</span>
  return (
    <div className="appr-flow">
      {lines.map((l, i) => {
        const cls = l.decided === '승인' ? 'done' : l.decided === '반려' ? 'rej' : isCurrent(lines, i) ? 'cur' : ''
        return (
          <span key={l.id} style={{ display: 'inline-flex', alignItems: 'center' }}>
            {i > 0 && <span className="bar" />}
            <div className={`step ${cls}`}>
              <span className="node" title={`${l.role} ${l.approver_id ? empName?.[l.approver_id] ?? '' : ''} · ${l.decided}`}>
                {l.decided === '승인' ? (
                  <svg className="icon" width="11" height="11" viewBox="0 0 24 24">
                    <path d="M5 12l4 4 10-10" />
                  </svg>
                ) : (
                  l.role === '회계접수' ? '회' : l.role.slice(0, 1)
                )}
              </span>
            </div>
          </span>
        )
      })}
    </div>
  )
}

// 현재 차례 = 앞 단계 모두 승인, 본인은 대기인 첫 단계
function isCurrent(lines: ApprovalLine[], i: number): boolean {
  if (lines[i].decided !== '대기') return false
  return lines.slice(0, i).every((l) => l.decided === '승인')
}

// ===================== 수신 문서함 (급여명세서) =====================
function ReceivedBox({
  slips,
  runYm,
  loading,
  error,
  meName,
}: {
  slips: Payslip[]
  runYm: Record<string, string>
  loading: boolean
  error: string | null
  meName: string
}) {
  const [view, setView] = useState<Payslip | null>(null)
  return (
    <section className="panel">
      <ErrorBanner error={error} table="payslips" />
      <div className="panel-h">
        <div>
          <h2>
            급여명세서 <span className="count">{loading ? '…' : slips.length}</span>
          </h2>
        </div>
      </div>
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>문서</th>
              <th>종류</th>
              <th>귀속월</th>
              <th style={{ textAlign: 'right' }}>실지급액</th>
              <th style={{ textAlign: 'right' }}>열람</th>
            </tr>
          </thead>
          <tbody>
            {loading && <LoadingRow cols={5} />}
            {!loading &&
              slips.map((s) => {
                const ym = runYm[s.run_id] ?? ''
                return (
                  <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => setView(s)}>
                    <td>
                      <div className="t-title">{ym} 급여명세서</div>
                    </td>
                    <td>
                      <span className="badge gold">급여명세서</span>
                    </td>
                    <td className="tnum" style={{ color: 'var(--muted)' }}>
                      {ym}
                    </td>
                    <td className="tnum" style={{ textAlign: 'right', fontWeight: 700 }}>
                      {won(s.net_pay)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn sec"
                        style={{ padding: '6px 13px' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setView(s)
                        }}
                      >
                        열람
                      </button>
                    </td>
                  </tr>
                )
              })}
            {!loading && slips.length === 0 && !error && (
              <EmptyRow cols={5} text="수신된 문서가 없습니다." />
            )}
          </tbody>
        </table>
      </div>

      {view && <PayslipModal slip={view} ym={runYm[view.run_id] ?? ''} name={meName} onClose={() => setView(null)} />}
    </section>
  )
}

function PayslipModal({
  slip,
  ym,
  name,
  onClose,
}: {
  slip: Payslip
  ym: string
  name: string
  onClose: () => void
}) {
  const gross = (Number(slip.base_pay) || 0) + (Number(slip.allowances) || 0)
  const dedRows: [string, number][] = [
    ['국민연금', slip.d_pension],
    ['건강보험', slip.d_health],
    ['장기요양', slip.d_ltc],
    ['고용보험', slip.d_employment],
    ['소득세', slip.d_income_tax],
    ['지방소득세', slip.d_local_tax],
    ['기타공제', slip.d_other],
  ]
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="mh">
          <div>
            <div className="eyebrow">급여명세서</div>
            <h3>
              {ym} · {name}
            </h3>
          </div>
          <button className="x" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="mb">
          <div className="bud-h">
            <div className="t">지급</div>
          </div>
          <PayRow label="기본급" value={slip.base_pay} />
          <PayRow label="수당" value={slip.allowances} />
          <PayRow label="지급 합계" value={gross} strong />

          <div className="bud-h" style={{ marginTop: 12 }}>
            <div className="t">공제</div>
          </div>
          {dedRows.map(([k, v]) => (
            <PayRow key={k} label={k} value={v} expense />
          ))}
          <PayRow label="공제 합계" value={slip.deductions} strong expense />

          <div
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--brand-soft)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <b style={{ fontSize: 13 }}>실지급액</b>
            <b className="tnum" style={{ fontSize: 18, color: 'var(--brand)' }}>
              {won(slip.net_pay)}원
            </b>
          </div>
        </div>
        <div className="mf">
          <button className="btn pri" onClick={onClose}>
            확인
          </button>
        </div>
      </div>
    </div>
  )
}

function PayRow({
  label,
  value,
  strong,
  expense,
}: {
  label: string
  value: number
  strong?: boolean
  expense?: boolean
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        padding: '6px 2px',
        fontSize: 13,
        fontWeight: strong ? 800 : 500,
        borderTop: strong ? '1px solid var(--line-2)' : undefined,
      }}
    >
      <span style={{ color: strong ? 'var(--ink)' : 'var(--muted)' }}>{label}</span>
      <span className="tnum" style={{ color: expense ? 'var(--expense)' : 'var(--ink)' }}>
        {expense && value ? '−' : ''}
        {won(value)}
      </span>
    </div>
  )
}

/** 수신·참조자 — 문서를 올릴 때 빠뜨렸어도 관리자·기안자가 나중에 추가할 수 있습니다 (받은문서에 표시됨) */
function CcManager({ a, lines, empName, canEdit, onChanged }: {
  a: Approval; lines: ApprovalLine[]; empName: Record<string, string>; canEdit: boolean; onChanged: () => void
}) {
  const ccs = lines.filter((l) => l.role === '참조')
  const [err, setErr] = useState<string | null>(null)
  const have = new Set([a.drafter_id, ...lines.map((l) => l.approver_id)])
  const cand = Object.entries(empName).filter(([id]) => !have.has(id)).sort((x, y) => x[1].localeCompare(y[1]))
  async function add(id: string) {
    setErr(null)
    const seq = lines.length ? Math.max(...lines.map((l) => l.seq)) + 1 : 1
    const { error } = await supabase.from('approval_lines').insert({ approval_id: a.id, seq, approver_id: id, role: '참조', decided: '승인' })
    if (error) return setErr(error.message)
    onChanged()
  }
  async function del(l: ApprovalLine) {
    setErr(null)
    const { error } = await supabase.from('approval_lines').delete().eq('id', l.id)
    if (error) return setErr(error.message)
    onChanged()
  }
  if (!canEdit && ccs.length === 0) return null
  return (
    <div style={{ marginTop: 12 }} onClick={(e) => e.stopPropagation()}>
      <div className="ad-sec">수신·참조</div>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
        {ccs.map((l) => (
          <span key={l.id} className="badge" style={canEdit ? { cursor: 'pointer' } : undefined} title={canEdit ? '누르면 제외' : undefined} onClick={() => canEdit && del(l)}>
            {l.approver_id ? empName[l.approver_id] ?? '' : ''}{canEdit ? ' ✕' : ''}
          </span>
        ))}
        {ccs.length === 0 && <span className="t-sub">지정된 수신·참조자가 없습니다.</span>}
        {canEdit && (
          <select className="ctl" style={{ width: 150, flex: 'none' }} value="" onChange={(e) => e.target.value && add(e.target.value)}>
            <option value="">+ 수신자 추가</option>
            {cand.map(([id, nm]) => <option key={id} value={id}>{nm}</option>)}
          </select>
        )}
      </div>
      {err && <div className="login-alert err" style={{ margin: '6px 0 0' }}>{err}</div>}
    </div>
  )
}
