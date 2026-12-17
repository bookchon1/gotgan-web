import { useMemo, useState } from 'react'
import { PageHead } from '../components/PageHead'
import { ErrorBanner } from '../components/States'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { dateOnly, won } from '../lib/format'
import type { PolicyProgram, PolicyMeeting } from '../types/db'

/** 경영 › 정책관리 — 노션 [정책 자금&지원 사업 DB] ↔ [회의록](관련 사업)과 같은 구조 */
const STATUSES = ['사전/정보 수집', '접수/진행중', '결과/선정', '결과/미선정', '결과/중단'] as const
const KINDS = ['마케팅 지원', '디자인 개발', '실비 지원', '인력 지원', '융자 지원', '대출 지원', '자체검토'] as const
const ST_CLS: Record<string, string> = {
  '사전/정보 수집': 'c-plan',
  '접수/진행중': 'c-prog',
  '결과/선정': 'c-done',
  '결과/미선정': 'c-wait',
  '결과/중단': 'c-wait',
}
type Tab = 'all' | 'plan' | 'prog' | 'win' | 'end'
const TABS: [Tab, string][] = [
  ['all', '전체'],
  ['plan', '정보 수집'],
  ['prog', '접수·진행'],
  ['win', '선정'],
  ['end', '미선정·중단'],
]
function tabOf(st: string): Tab {
  return st === '사전/정보 수집' ? 'plan' : st === '접수/진행중' ? 'prog' : st === '결과/선정' ? 'win' : 'end'
}
const todayYmd = () => new Date().toISOString().slice(0, 10)
function dday(end: string | null, st: string): { text: string; soon: boolean } | null {
  if (!end || tabOf(st) === 'win' || tabOf(st) === 'end') return null
  const diff = Math.round((+new Date(end) - +new Date(todayYmd())) / 86_400_000)
  if (diff < 0) return { text: '마감', soon: false }
  if (diff === 0) return { text: 'D-day', soon: true }
  return { text: `D-${diff}`, soon: diff <= 14 }
}
const period = (a: string | null, b: string | null) =>
  a ? (b && b !== a ? `${a.slice(5)} ~ ${b.slice(5)}` : a.slice(5)) : b ? `~ ${b.slice(5)}` : '—'

export default function Policy() {
  const pq = useQuery<PolicyProgram[]>(
    async () => await supabase.from('policy_programs').select('*').order('apply_end', { ascending: false, nullsFirst: false }),
    [],
  )
  const mq = useQuery<PolicyMeeting[]>(
    async () => await supabase.from('policy_meetings').select('*').order('meet_date', { ascending: false }),
    [],
  )
  const [tab, setTab] = useState<Tab>('all')
  const [kw, setKw] = useState('')
  const [open, setOpen] = useState<PolicyProgram | null>(null)
  const [edit, setEdit] = useState<PolicyProgram | 'new' | null>(null)
  const all = pq.data ?? []
  const meetings = mq.data ?? []

  const stat = useMemo(() => {
    const prog = all.filter((p) => tabOf(p.status) === 'prog').length
    const soon = all.filter((p) => dday(p.apply_end, p.status)?.soon).length
    const win = all.filter((p) => p.status === '결과/선정').length
    return { prog, soon, win }
  }, [all])

  const list = all
    .filter((p) => tab === 'all' || tabOf(p.status) === tab)
    .filter((p) => !kw || `${p.name} ${p.agency ?? ''} ${p.kind ?? ''}`.includes(kw))
    // 진행·정보수집(마감 임박 순) 먼저, 결과 난 것은 뒤로
    .sort((a, b) => {
      const ra = ['win', 'end'].includes(tabOf(a.status)) ? 1 : 0
      const rb = ['win', 'end'].includes(tabOf(b.status)) ? 1 : 0
      if (ra !== rb) return ra - rb
      return (a.apply_end ?? '9999').localeCompare(b.apply_end ?? '9999')
    })

  return (
    <div className="page on">
      <PageHead
        title="정책관리"
        actions={
          <button className="btn pri" onClick={() => setEdit('new')}>
            + 사업 등록
          </button>
        }
      />
      <ErrorBanner error={pq.error} table="policy_programs" />
      {pq.error && /policy_programs|schema cache/i.test(pq.error) && (
        <div className="login-alert warn" style={{ margin: '0 0 12px' }}>SQL 65번을 먼저 실행해 주세요.</div>
      )}

      <div className="pol-stats">
        <div><span>접수·진행 중</span><b className="tnum">{stat.prog}</b></div>
        <div className={stat.soon ? 'hot' : ''}><span>접수 마감 14일 이내</span><b className="tnum">{stat.soon}</b></div>
        <div><span>선정</span><b className="tnum">{stat.win}</b></div>
        <div><span>전체 사업</span><b className="tnum">{all.length}</b></div>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            {TABS.map(([k, t]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {t} <span>{k === 'all' ? all.length : all.filter((p) => tabOf(p.status) === k).length}</span>
              </button>
            ))}
          </div>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="사업명·기관 검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr><th>사업명</th><th>공고 기관</th><th>유형</th><th>접수 기간</th><th>발표일</th><th>지원 규모</th><th>추진 현황</th></tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const d = dday(p.apply_end, p.status)
                const mc = meetings.filter((m) => m.program_id === p.id).length
                return (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(p)}>
                    <td>
                      <div className="t-title">{p.name}</div>
                      {(p.note || mc > 0) && (
                        <div className="t-sub" style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {mc > 0 && <span className="badge">회의록 {mc}</span>} {p.note}
                        </div>
                      )}
                    </td>
                    <td>{p.agency || '—'}</td>
                    <td>{p.kind ? <span className="badge">{p.kind}</span> : '—'}</td>
                    <td className="tnum">
                      {period(p.apply_start, p.apply_end)}
                      {d && <span className={`pol-d${d.soon ? ' soon' : ''}`}>{d.text}</span>}
                    </td>
                    <td className="tnum">{p.announce_date ? p.announce_date.slice(5) : '—'}</td>
                    <td className="tnum">{p.amount ? won(p.amount) : '—'}</td>
                    <td><span className={`chip ${ST_CLS[p.status] ?? 'c-plan'}`}><i />{p.status.replace('결과/', '')}</span></td>
                  </tr>
                )
              })}
              {!pq.loading && list.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: '28px 0' }}>등록된 사업이 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {open && (
        <ProgramView
          p={open}
          meetings={meetings.filter((m) => m.program_id === open.id)}
          onClose={() => setOpen(null)}
          onEdit={() => { setEdit(open); setOpen(null) }}
          onChanged={() => mq.reload()}
        />
      )}
      {edit && (
        <ProgramEdit
          p={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); pq.reload(); mq.reload() }}
        />
      )}
    </div>
  )
}

function Row({ k, v }: { k: string; v?: React.ReactNode }) {
  if (v === null || v === undefined || v === '') return null
  return (
    <div className="pol-row"><span>{k}</span><div>{v}</div></div>
  )
}

function ProgramView({ p, meetings, onClose, onEdit, onChanged }: {
  p: PolicyProgram; meetings: PolicyMeeting[]; onClose: () => void; onEdit: () => void; onChanged: () => void
}) {
  const [mEdit, setMEdit] = useState<PolicyMeeting | 'new' | null>(null)
  const link = (u: string | null) => (u ? <a href={u} target="_blank" rel="noreferrer">{u.length > 48 ? u.slice(0, 48) + '…' : u}</a> : null)
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <div>
            <div className="eyebrow">{p.kind ?? '지원 사업'} · {p.agency ?? ''}</div>
            <h3>{p.name}</h3>
          </div>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        <div className="mb" style={{ maxHeight: '68vh', overflow: 'auto' }}>
          <Row k="추진 현황" v={<span className={`chip ${ST_CLS[p.status] ?? 'c-plan'}`}><i />{p.status}</span>} />
          <Row k="접수 기간" v={p.apply_start || p.apply_end ? `${p.apply_start ?? ''} ~ ${p.apply_end ?? ''}` : null} />
          <Row k="발표일" v={p.announce_date} />
          <Row k="지원 규모" v={p.amount ? won(p.amount) : null} />
          <Row k="담당자" v={[p.manager, p.manager_email].filter(Boolean).join(' · ') || null} />
          <Row k="정보 작성일" v={p.info_date} />
          <Row k="주요 내용" v={p.summary ? <div style={{ whiteSpace: 'pre-wrap' }}>{p.summary}</div> : null} />
          <Row k="비고" v={p.note} />
          <Row k="사업 정보" v={link(p.info_url)} />
          <Row k="파일" v={link(p.file_url)} />
          <Row k="노션 원본" v={p.notion_url ? <a href={p.notion_url} target="_blank" rel="noreferrer">노션에서 열기 ›</a> : null} />

          <div className="pol-mh">
            <b>회의록·세부 일정 <span className="count">{meetings.length}</span></b>
            <button className="btn sec" style={{ padding: '4px 10px' }} onClick={() => setMEdit('new')}>+ 회의록</button>
          </div>
          {meetings.length === 0 && <div className="t-sub" style={{ padding: '8px 0' }}>연결된 회의록이 없습니다.</div>}
          {meetings.map((m) => (
            <details key={m.id} className="pol-meet">
              <summary>
                <span className="tnum">{m.meet_date ? dateOnly(m.meet_date) : '일자 미정'}</span> {m.title || '(제목 없음)'}
              </summary>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.7 }}>{m.body || '내용이 없습니다.'}</div>
              <button className="btn txt" style={{ fontWeight: 700, marginTop: 4 }} onClick={() => setMEdit(m)}>수정</button>
            </details>
          ))}
        </div>
        <div className="mf" style={{ display: 'flex' }}>
          <button className="btn sec" onClick={onEdit}>사업 정보 수정</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={onClose}>닫기</button>
        </div>
        {mEdit && (
          <MeetingEdit
            programId={p.id}
            m={mEdit === 'new' ? null : mEdit}
            onClose={() => setMEdit(null)}
            onSaved={() => { setMEdit(null); onChanged() }}
          />
        )}
      </div>
    </div>
  )
}

function MeetingEdit({ programId, m, onClose, onSaved }: { programId: string; m: PolicyMeeting | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(m?.title ?? '')
  const [date, setDate] = useState(m?.meet_date ?? '')
  const [body, setBody] = useState(m?.body ?? '')
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    if (!title.trim()) return setErr('제목을 입력하세요.')
    const row = { title: title.trim(), meet_date: date || null, body: body.trim() || null }
    const { error } = m
      ? await supabase.from('policy_meetings').update(row).eq('id', m.id)
      : await supabase.from('policy_meetings').insert({ ...row, program_id: programId })
    if (error) return setErr(error.message)
    onSaved()
  }
  async function del() {
    if (!m || !window.confirm('이 회의록을 삭제할까요?')) return
    const { error } = await supabase.from('policy_meetings').delete().eq('id', m.id)
    if (error) return setErr(error.message)
    onSaved()
  }
  return (
    <div className="modal-bg" style={{ zIndex: 60 }} onClick={(e) => { e.stopPropagation(); onClose() }}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh"><div><div className="eyebrow">회의록·세부 일정</div><h3>{m ? '수정' : '새 회의록'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb">
          <div className="mfield"><label>주제</label><input className="ctl" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="mfield"><label>일시</label><input className="ctl" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="mfield"><label>내용</label><textarea className="ctl" rows={8} value={body} onChange={(e) => setBody(e.target.value)} style={{ resize: 'vertical' }} /></div>
          {err && <div className="login-alert err" style={{ margin: 0 }}>{err}</div>}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {m && <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={del}>삭제</button>}
          <button className="btn sec" onClick={onClose}>취소</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={save}>저장</button>
        </div>
      </div>
    </div>
  )
}

function ProgramEdit({ p, onClose, onSaved }: { p: PolicyProgram | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: p?.name ?? '', agency: p?.agency ?? '', kind: p?.kind ?? '', status: p?.status ?? STATUSES[0],
    apply_start: p?.apply_start ?? '', apply_end: p?.apply_end ?? '', announce_date: p?.announce_date ?? '', info_date: p?.info_date ?? todayYmd(),
    amount: p?.amount ? String(p.amount) : '', manager: p?.manager ?? '', manager_email: p?.manager_email ?? '',
    info_url: p?.info_url ?? '', file_url: p?.file_url ?? '', summary: p?.summary ?? '', note: p?.note ?? '',
  })
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const t = (s: string) => s.trim() || null
  async function save() {
    if (!f.name.trim()) return setErr('사업명을 입력하세요.')
    const row = {
      name: f.name.trim(), agency: t(f.agency), kind: t(f.kind), status: f.status,
      apply_start: f.apply_start || null, apply_end: f.apply_end || null, announce_date: f.announce_date || null, info_date: f.info_date || null,
      amount: f.amount ? Number(f.amount.replace(/,/g, '')) : null, manager: t(f.manager), manager_email: t(f.manager_email),
      info_url: t(f.info_url), file_url: t(f.file_url), summary: t(f.summary), note: t(f.note), updated_at: new Date().toISOString(),
    }
    const { error } = p ? await supabase.from('policy_programs').update(row).eq('id', p.id) : await supabase.from('policy_programs').insert(row)
    if (error) return setErr(error.message)
    onSaved()
  }
  async function del() {
    if (!p || !window.confirm(`"${p.name}" 사업과 연결된 회의록을 모두 삭제할까요?`)) return
    const { error } = await supabase.from('policy_programs').delete().eq('id', p.id)
    if (error) return setErr(error.message)
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh"><div><div className="eyebrow">정책 자금·지원 사업</div><h3>{p ? '사업 수정' : '새 사업 등록'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb" style={{ maxHeight: '68vh', overflow: 'auto' }}>
          <div className="mfield"><label>사업명</label><input className="ctl" value={f.name} onChange={set('name')} autoFocus /></div>
          <div className="field-grid">
            <div className="mfield"><label>공고 기관명</label><input className="ctl" value={f.agency} onChange={set('agency')} /></div>
            <div className="mfield"><label>지원사업 유형</label>
              <select className="ctl" value={f.kind} onChange={set('kind')}><option value="">선택</option>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="mfield"><label>추진 현황</label>
              <select className="ctl" value={f.status} onChange={set('status')}>{STATUSES.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="mfield"><label>지원 규모(원)</label><input className="ctl" inputMode="numeric" value={f.amount} onChange={set('amount')} /></div>
            <div className="mfield"><label>접수 시작</label><input className="ctl" type="date" value={f.apply_start} onChange={set('apply_start')} /></div>
            <div className="mfield"><label>접수 마감</label><input className="ctl" type="date" value={f.apply_end} onChange={set('apply_end')} /></div>
            <div className="mfield"><label>발표일</label><input className="ctl" type="date" value={f.announce_date} onChange={set('announce_date')} /></div>
            <div className="mfield"><label>정보 작성일</label><input className="ctl" type="date" value={f.info_date} onChange={set('info_date')} /></div>
            <div className="mfield"><label>담당자</label><input className="ctl" value={f.manager} onChange={set('manager')} /></div>
            <div className="mfield"><label>담당자 메일</label><input className="ctl" value={f.manager_email} onChange={set('manager_email')} /></div>
          </div>
          <div className="mfield"><label>지원사업 정보 URL</label><input className="ctl" value={f.info_url} onChange={set('info_url')} /></div>
          <div className="mfield"><label>파일 링크</label><input className="ctl" value={f.file_url} onChange={set('file_url')} /></div>
          <div className="mfield"><label>지원사업 주요 내용</label><textarea className="ctl" rows={4} value={f.summary} onChange={set('summary')} style={{ resize: 'vertical' }} /></div>
          <div className="mfield"><label>비고</label><textarea className="ctl" rows={2} value={f.note} onChange={set('note')} style={{ resize: 'vertical' }} /></div>
          {err && <div className="login-alert err" style={{ margin: 0 }}>{/policy_programs/.test(err) && /schema cache|does not exist/i.test(err) ? 'SQL 65번을 먼저 실행해 주세요.' : err}</div>}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {p && <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={del}>삭제</button>}
          <button className="btn sec" onClick={onClose}>취소</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={save}>저장</button>
        </div>
      </div>
    </div>
  )
}
