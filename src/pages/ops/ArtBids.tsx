import { useMemo, useState } from 'react'
import { PageHead } from '../../components/PageHead'
import { ErrorBanner, LoadingRow, EmptyRow } from '../../components/States'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/useQuery'
import { useAuth } from '../../lib/auth'
import { won, dateOnly } from '../../lib/format'

// ===================== 미술 · 입찰관리 =====================
const STATUSES = ['검토', '서류준비', '제출완료', '낙찰', '탈락', '포기'] as const
type BidStatus = (typeof STATUSES)[number]
const ACTIVE: BidStatus[] = ['검토', '서류준비', '제출완료']
const METHODS = ['적격심사', '최저가', '제한경쟁', '협상에 의한 계약', '수의계약', '기타']

interface Bid {
  id: string
  title: string
  client: string | null
  notice_url: string | null
  notice_date: string | null
  due_date: string | null
  due_time: string | null
  est_amount: number
  bid_amount: number
  method: string | null
  status: BidStatus
  owner_id: string | null
  docs: string | null
  result_date: string | null
  memo: string | null
}
interface Emp { id: string; name: string }

const ST_CHIP: Record<BidStatus, string> = {
  검토: 'c-plan', 서류준비: 'c-prog', 제출완료: 'c-wait', 낙찰: 'c-done', 탈락: 'set-hold', 포기: 'set-hold',
}
const nn = (v: string) => v.trim() || null
const num = (v: string) => parseInt(v.replace(/[^0-9]/g, ''), 10) || 0
const todayYmd = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dayDiff = (ymd: string) => Math.round((+new Date(ymd + 'T00:00:00') - +new Date(todayYmd() + 'T00:00:00')) / 86_400_000)
const docsOf = (t: string | null) => (t ?? '').split('\n').map((s) => s.trim()).filter(Boolean)
const docDone = (s: string) => /^\[(x|X|v|V|✓)\]/.test(s)

function Dday({ b }: { b: Bid }) {
  if (!b.due_date) return <span className="t-sub">—</span>
  const d = dayDiff(dateOnly(b.due_date))
  const live = ACTIVE.includes(b.status)
  const cls = !live ? '' : d < 0 ? 'late' : d <= 3 ? 'hot' : d <= 7 ? 'soon' : ''
  const label = d === 0 ? 'D-DAY' : d > 0 ? `D-${d}` : `D+${-d}`
  return (
    <div className="bid-due">
      <b>{dateOnly(b.due_date).slice(5).replace('-', '/')}{b.due_time ? ` ${b.due_time}` : ''}</b>
      {live && <span className={`bid-dd ${cls}`}>{label}</span>}
    </div>
  )
}

export default function ArtBids() {
  const { me, isAdmin } = useAuth()
  const canEdit = isAdmin || me?.dept_key === 'art' || me?.dept_key === 'management'
  const [tab, setTab] = useState<'live' | 'done' | 'all'>('live')
  const [kw, setKw] = useState('')
  const [edit, setEdit] = useState<Bid | 'new' | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')

  const q = useQuery<Bid[]>(async () => await supabase.from('art_bids').select('*').order('due_date', { ascending: true, nullsFirst: false }), [])
  const empQ = useQuery<Emp[]>(async () => await supabase.from('employees').select('id,name').eq('status', '재직').order('name'), [])
  const emps = empQ.data ?? []
  const empName = (id: string | null) => emps.find((e) => e.id === id)?.name ?? ''
  const all = q.data ?? []


  // 나라장터(6475·1127) 공고 가져오기 — 서버 함수 /api/g2b-sync
  const pull = async () => {
    setSyncing(true)
    setSyncMsg('')
    try {
      const { data } = await supabase.auth.getSession()
      const r = await fetch('/api/g2b-sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'content-type': 'application/json' },
        body: JSON.stringify({ days: 30 }),
      })
      const j = await r.json().catch(() => null)
      if (r.status === 501) setSyncMsg('아직 설정되지 않았습니다. Vercel 환경변수(G2B_SERVICE_KEY 등)를 확인하세요.')
      else if (!r.ok || !j) setSyncMsg(j?.error || `오류(${r.status})`)
      else if (j.errors?.length) setSyncMsg(`일부 실패: ${j.errors[0]}${j.keyInfo ? ` · 서버가 읽은 키 길이 ${j.keyInfo.len}자${j.keyInfo.trimmed ? '(앞뒤 공백 제거됨)' : ''}${j.keyInfo.decoded ? '(%인코딩 해제됨)' : ''}` : ''}`)
      else {
        let m = `최근 ${j.days}일 공고 ${j.fetched}건 조회 · 진행 중 ${j.open}건 · 새로 등록 ${j.added}건`
        if (!j.fetched) {
          const seen = new Set<string>()
          for (const x of (j.trace ?? []) as { code?: string; msg?: string }[]) seen.add(`${x.code ?? '코드없음'} ${x.msg ?? ''}`.trim())
          m += ` — 확인용: 응답 ${[...seen].join(' / ') || '없음'}${j.probe ? ` · 업종 제한 없이 조회 ${j.probe.total ?? j.probe.error}건` : ''}`
        }
        setSyncMsg(m)
      }
      if (j?.added) q.reload()
    } catch (e) {
      setSyncMsg(e instanceof Error ? e.message : String(e))
    }
    setSyncing(false)
  }

  const list = useMemo(() => {
    const k = kw.trim()
    const base = all.filter(
      (b) =>
        (tab === 'all' || (tab === 'live' ? ACTIVE.includes(b.status) : !ACTIVE.includes(b.status))) &&
        (!k || b.title.includes(k) || (b.client ?? '').includes(k) || (b.method ?? '').includes(k)),
    )
    // 진행 중: 마감 임박순 / 종료: 최근 마감순
    return [...base].sort((a, b) => {
      const la = ACTIVE.includes(a.status) ? 0 : 1
      const lb = ACTIVE.includes(b.status) ? 0 : 1
      if (la !== lb) return la - lb
      const da = a.due_date ?? '9999', db = b.due_date ?? '9999'
      return la === 0 ? da.localeCompare(db) : db.localeCompare(da)
    })
  }, [all, tab, kw])

  return (
    <div className="page on" id="p-ops-art-bids">
      <PageHead
        eyebrow="BID MANAGEMENT"
        title="입찰관리"
        actions={canEdit ? (
          <>
            <button className="btn pri" onClick={pull} disabled={syncing}>{syncing ? '가져오는 중…' : '+ 나라장터'}</button>
            <button className="btn pri" onClick={() => setEdit('new')}>+ 등록</button>
          </>
        ) : undefined}
      />
      {syncMsg && <div className="t-sub" style={{ margin: '0 4px 10px' }}>{syncMsg}</div>}
      <ErrorBanner error={q.error} table="art_bids (SQL 72 실행 필요)" />

      <div className="panel">
        <div className="toolbar">
          <div className="tabs">
            {([['live', '진행 중'], ['done', '종료'], ['all', '전체']] as const).map(([k, t]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>
            ))}
          </div>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="공고명·발주처 검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
        </div>
        <div className="tbl-wrap">
          <table className="rowtbl bid-tbl">
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>공고명 · 발주처</th>
                <th>마감</th>
                <th>추정금액</th>
                <th>투찰금액</th>
                <th>방식</th>
                <th>서류</th>
                <th>담당</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {q.loading && <LoadingRow cols={8} />}
              {!q.loading && list.length === 0 && <EmptyRow cols={8} text={q.error ? '불러오지 못했습니다.' : tab === 'live' ? '진행 중인 입찰이 없습니다.' : '입찰 기록이 없습니다.'} />}
              {list.map((b) => {
                const ds = docsOf(b.docs)
                const dd = ds.filter(docDone).length
                return (
                  <tr key={b.id} className="bid-row" onClick={() => canEdit && setEdit(b)} style={{ cursor: canEdit ? 'pointer' : undefined }}>
                    <td style={{ textAlign: 'left' }}>
                      <b>{b.title}</b>
                      <div className="t-sub">
                        {b.client || '발주처 미정'}
                        {b.notice_url && (
                          <a className="bid-link" href={b.notice_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>공고 ↗</a>
                        )}
                      </div>
                    </td>
                    <td><Dday b={b} /></td>
                    <td className="tnum">{b.est_amount ? won(b.est_amount) : '—'}</td>
                    <td className="tnum">{b.bid_amount ? won(b.bid_amount) : '—'}</td>
                    <td>{b.method || '—'}</td>
                    <td className="tnum">{ds.length ? `${dd}/${ds.length}` : '—'}</td>
                    <td>{empName(b.owner_id) || '—'}</td>
                    <td><span className={`chip ${ST_CHIP[b.status]}`}><i />{b.status}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {edit && (
        <BidEdit
          b={edit === 'new' ? null : edit}
          emps={emps}
          onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); q.reload() }}
        />
      )}
    </div>
  )
}

function BidEdit({ b, emps, onClose, onSaved }: { b: Bid | null; emps: Emp[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    title: b?.title ?? '', client: b?.client ?? '', notice_url: b?.notice_url ?? '',
    notice_date: dateOnly(b?.notice_date), due_date: dateOnly(b?.due_date), due_time: b?.due_time ?? '',
    est_amount: b?.est_amount ? won(b.est_amount) : '', bid_amount: b?.bid_amount ? won(b.bid_amount) : '',
    method: b?.method ?? '', status: (b?.status ?? '검토') as BidStatus, owner_id: b?.owner_id ?? '',
    docs: b?.docs ?? '', result_date: dateOnly(b?.result_date), memo: b?.memo ?? '',
  })
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  async function save() {
    if (!f.title.trim()) return setErr('공고명을 입력하세요.')
    const row = {
      title: f.title.trim(), client: nn(f.client), notice_url: nn(f.notice_url),
      notice_date: nn(f.notice_date), due_date: nn(f.due_date), due_time: nn(f.due_time),
      est_amount: num(f.est_amount), bid_amount: num(f.bid_amount), method: nn(f.method), status: f.status,
      owner_id: f.owner_id || null, docs: nn(f.docs), result_date: nn(f.result_date), memo: nn(f.memo),
      updated_at: new Date().toISOString(),
    }
    const { error } = b ? await supabase.from('art_bids').update(row).eq('id', b.id) : await supabase.from('art_bids').insert(row)
    if (error) return setErr(/art_bids/.test(error.message) ? 'SQL 72번을 먼저 실행해 주세요. (' + error.message + ')' : error.message)
    onSaved()
  }
  async function del() {
    if (!b || !window.confirm(`"${b.title}" 입찰 기록을 삭제할까요?`)) return
    const { error } = await supabase.from('art_bids').delete().eq('id', b.id)
    if (error) return setErr(error.message)
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal nt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mh"><div><div className="eyebrow">입찰 {b ? '수정' : '등록'}</div></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb nt-mb">
          <div className="mfield"><label>공고명</label><input className="ctl" value={f.title} onChange={set('title')} autoFocus /></div>
          <div className="field-grid">
            <div className="mfield"><label>발주처</label><input className="ctl" value={f.client} onChange={set('client')} /></div>
            <div className="mfield"><label>공고 링크</label><input className="ctl" value={f.notice_url} onChange={set('notice_url')} placeholder="https://" /></div>
          </div>
          <div className="field-grid">
            <div className="mfield"><label>공고일</label><input className="ctl" type="date" value={f.notice_date} onChange={set('notice_date')} /></div>
            <div className="mfield"><label>입찰 마감일</label><input className="ctl" type="date" value={f.due_date} onChange={set('due_date')} /></div>
            <div className="mfield"><label>마감 시각</label><input className="ctl" value={f.due_time} onChange={set('due_time')} placeholder="예) 17:00" /></div>
          </div>
          <div className="field-grid">
            <div className="mfield"><label>추정금액(원)</label><input className="ctl" inputMode="numeric" value={f.est_amount} onChange={(e) => setF((x) => ({ ...x, est_amount: num(e.target.value) ? won(num(e.target.value)) : '' }))} /></div>
            <div className="mfield"><label>투찰금액(원)</label><input className="ctl" inputMode="numeric" value={f.bid_amount} onChange={(e) => setF((x) => ({ ...x, bid_amount: num(e.target.value) ? won(num(e.target.value)) : '' }))} /></div>
            <div className="mfield"><label>낙찰방법</label>
              <input className="ctl" list="bid-methods" value={f.method} onChange={set('method')} />
              <datalist id="bid-methods">{METHODS.map((m) => <option key={m} value={m} />)}</datalist></div>
          </div>
          <div className="field-grid">
            <div className="mfield"><label>상태</label>
              <select className="ctl" value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div className="mfield"><label>담당</label>
              <select className="ctl" value={f.owner_id} onChange={set('owner_id')}>
                <option value="">미정</option>
                {emps.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select></div>
            <div className="mfield"><label>결과 발표일</label><input className="ctl" type="date" value={f.result_date} onChange={set('result_date')} /></div>
          </div>
          <div className="mfield"><label>제출서류 <span className="t-sub">(한 줄에 하나 · 완료한 줄 앞에 [x] 를 붙이세요)</span></label>
            <textarea className="ctl" rows={5} value={f.docs} onChange={set('docs')} style={{ resize: 'vertical' }} placeholder={'[x] 입찰참가신청서\n[ ] 사업자등록증 사본\n[ ] 제안서 10부'} /></div>
          <div className="mfield"><label>메모</label>
            <textarea className="ctl" rows={3} value={f.memo} onChange={set('memo')} style={{ resize: 'vertical' }} /></div>
          {err && <div className="login-alert err" style={{ margin: 0 }}>{err}</div>}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {b && <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={del}>삭제</button>}
          <button className="btn sec" onClick={onClose}>취소</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={save}>저장</button>
        </div>
      </div>
    </div>
  )
}
