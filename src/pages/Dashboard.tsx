import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHead } from '../components/PageHead'
import { Icon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { dateOnly } from '../lib/format'
import { NoticeViewModal } from './Notices'
import { holidayName } from '../data/holidays'
import type { Approval, ApprovalLine, Notice, Payslip, PayrollRun } from '../types/db'

/* 정기 일정 — 요일별 고정 안내 (0=일 … 6=토) */
const WEEKLY: Record<number, { tag: string; msg: string }> = {
  1: { tag: '전체 주간회의', msg: '오늘은 오전 9시 30분부터 전체 주간회의가 있습니다.' },
  5: { tag: '청소·분리수거', msg: '오늘은 청소 및 분리수거 하는 날입니다.' },
}
interface LeaveRow { employee_id: string; employee_name: string; leave_type: string; start_date: string; end_date: string; status?: string }

/* ── 날짜 유틸 (브라우저 로컬 = 사용자 시간대) ── */
const WD = ['일', '월', '화', '수', '목', '금', '토']
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** 이번 주 월요일 */
function mondayOf(base: Date): Date {
  const d = new Date(base)
  const wd = (d.getDay() + 6) % 7 // 월=0 … 일=6
  d.setDate(d.getDate() - wd)
  d.setHours(0, 0, 0, 0)
  return d
}
export default function Dashboard() {
  const { me } = useAuth()
  const nav = useNavigate()
  const name = me?.name ?? '구성원'
  const myId = me?.id ?? null

  const now = new Date()
  const todayYmd = ymd(now)
  const mon = mondayOf(now)

  // 업무관리 바로가기 대상: 내 소속 부서 (부서 키 = 영역 id). 대표·미지정이면 미술.
  // 내 결재 대기 계산용
  const apQ = useQuery<Approval[]>(
    async () => await supabase.from('approvals').select('*'),
    [],
  )
  const lineQ = useQuery<ApprovalLine[]>(
    async () => await supabase.from('approval_lines').select('*'),
    [],
  )
  // 받은문서: 나에게 배포된 급여명세서(수신) + 내가 참조자인 결재문서
  const slipQ = useQuery<Payslip[]>(
    async () =>
      myId
        ? await supabase.from('payslips').select('*').eq('employee_id', myId).not('pay_date', 'is', null)
        : { data: [], error: null },
    [myId],
  )
  const runQ = useQuery<PayrollRun[]>(async () => await supabase.from('payroll_runs').select('id,ym'), [])

  // 공지사항 (고정 → 최신 순 8건)
  const noticeQ = useQuery<Notice[]>(
    async () => await supabase.from('notices').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(8),
    [],
  )
  const [noticeOpen, setNoticeOpen] = useState<Notice | null>(null)
  // 재직자 생일(월-일)
  const bdayQ = useQuery<{ id: string; name: string; birth_md: string | null }[]>(
    async () => await supabase.from('employees').select('id,name,birth_md').eq('status', '재직').not('birth_md', 'is', null),
    [],
  )
  // 오늘~이번 주 일요일까지 승인된 휴가 (SQL 60 함수: 이름·종류·기간만)
  const weekEndYmd = ymd(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6))
  const leaveQ = useQuery<LeaveRow[]>(
    async () => await supabase.rpc('dash_leaves', { p_from: todayYmd, p_to: weekEndYmd }),
    [todayYmd, weekEndYmd],
  )

  // 결재 3종 — 결재 화면(Approvals)과 같은 기준
  const apprBoxes = useMemo(() => {
    if (!myId) return { pending: [] as Approval[], drafted: [] as Approval[], label: (_a: Approval) => '', received: [] as { id: string; title: string; sub: string; date: string }[] }
    const linesBy: Record<string, ApprovalLine[]> = {}
    for (const l of lineQ.data ?? []) (linesBy[l.approval_id] ??= []).push(l)
    const all = (apQ.data ?? []).filter((a) => a.status !== '기안')
    const byDate = (x: Approval, y: Approval) => (y.req_date ?? '').localeCompare(x.req_date ?? '')
    // 결재문서: 내 차례인 문서
    const pending = all
      .filter((a) => {
        if (a.status === '반려' || a.status === '회계접수' || a.status === '회수') return false
        const sorted = (linesBy[a.id] ?? []).slice().sort((x, y) => x.seq - y.seq)
        const myIdx = sorted.findIndex((l) => l.approver_id === myId && l.decided === '대기')
        if (myIdx < 0) return false
        return sorted.slice(0, myIdx).every((l) => l.decided === '승인')
      })
      .sort(byDate)
    // 상신문서: 내가 올린 문서 중 아직 완료되지 않은 것
    const isDone = (a: Approval) => {
      if (a.status === '회계접수') return true
      if (a.status !== '승인' || a.kind === '지출결의서') return false
      return !(linesBy[a.id] ?? []).some((l) => l.role === '회계접수' && l.decided === '대기')
    }
    const drafted = all.filter((a) => a.drafter_id === myId).sort(byDate)
    const label = (a: Approval) => (isDone(a) ? '결재완료' : a.status === '반려' ? '반려' : a.status === '회수' ? '회수' : '결재진행중')
    // 받은문서: 참조 문서 + 수신 급여명세서
    const runYm: Record<string, string> = Object.fromEntries((runQ.data ?? []).map((r) => [r.id, r.ym]))
    const cc = all
      .filter((a) => (linesBy[a.id] ?? []).some((l) => l.role === '참조' && l.approver_id === myId))
      .map((a) => ({ id: 'a' + a.id, title: a.title ?? '(제목 없음)', sub: '참조', date: (a.req_date ?? '').slice(0, 10) }))
    const slips = (slipQ.data ?? []).map((sp) => ({
      id: 's' + sp.id,
      title: `${runYm[sp.run_id] ?? ''} 급여명세서`.trim(),
      sub: '수신',
      date: runYm[sp.run_id] ? runYm[sp.run_id] + '-25' : '',
    }))
    const received = [...cc, ...slips].sort((x, y) => y.date.localeCompare(x.date))
    return { pending, drafted, received, label }
  }, [apQ.data, lineQ.data, slipQ.data, runQ.data, myId])
  const apLoading = apQ.loading || lineQ.loading || slipQ.loading || runQ.loading

  // 휴가자: 오늘 / 이번 주(오늘 이후 시작)
  const leaves = leaveQ.data ?? []
  const leaveToday = leaves.filter((l) => dateOnly(l.start_date) <= todayYmd && dateOnly(l.end_date) >= todayYmd)
  // 이번 주 남은 평일(내일~금)별 휴가자
  const weekLeaves = useMemo(() => {
    const out: { ymd: string; label: string; people: { name: string; sub: string }[] }[] = []
    for (let i = 0; i < 5; i++) {
      const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)
      const y = ymd(d)
      if (y <= todayYmd) continue
      const people = leaves
        .filter((l) => dateOnly(l.start_date) <= y && dateOnly(l.end_date) >= y)
        .map((l) => ({ name: l.employee_name, sub: /반차/.test(l.leave_type) ? l.leave_type : l.status === '신청' ? '신청' : '' }))
      if (people.length) out.push({ ymd: y, label: `${d.getMonth() + 1}/${d.getDate()}`, people })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaveQ.data, todayYmd])
  // 생일: 이번 주(월~일). 오늘은 강조
  const bdays = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i))
    return (bdayQ.data ?? [])
      .map((e) => {
        const mm = /^(\d{1,2})[-./](\d{1,2})$/.exec((e.birth_md ?? '').trim())
        if (!mm) return null
        const d = days.find((x) => x.getMonth() + 1 === Number(mm[1]) && x.getDate() === Number(mm[2]))
        return d ? { name: e.name, m: d.getMonth() + 1, d: d.getDate(), ymd: ymd(d) } : null
      })
      .filter((x): x is { name: string; m: number; d: number; ymd: string } => !!x)
      .sort((a, b) => a.ymd.localeCompare(b.ymd))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bdayQ.data, todayYmd])
  const weekly = WEEKLY[now.getDay()]
  const todayHoliday = holidayName(todayYmd)
  const notices = noticeQ.data ?? []

  return (
    <div className="page on" id="p-dashboard">
      <PageHead
        eyebrow="YOUR DAILY WORKSPACE"
        title={
          <>
            <span>{name}</span>님, 안녕하세요.<span className="hello-dot" />
          </>
        }
        desc="오늘의 업무와 필요한 기록을 한곳에서 확인하세요."
      />

      {/* TODAY — 주간 스트립 */}
      <section className="today-panel" style={{ margin: '14px 0 16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span className="kick">TODAY</span>
            <div className="today-date" style={{ marginTop: 2 }}>
              {now.getMonth() + 1}월 <b className="tnum">{now.getDate()}</b> {WD[now.getDay()]}요일
            </div>
            {todayHoliday && (
              <div className="wk-today hol">🎌 오늘은 {todayHoliday}입니다.</div>
            )}
            {!todayHoliday && weekly && (
              <div className="wk-today">
                <Icon name={now.getDay() === 1 ? 'users' : 'check'} size={13} className="icon" /> {weekly.msg}
              </div>
            )}
          </div>
        </div>
        <div className="week" style={{ marginTop: 12, gridTemplateColumns: "repeat(5, 1fr)" }}>
          {Array.from({ length: 5 }).map((_, i) => {
            const d = new Date(mon)
            d.setDate(mon.getDate() + i)
            const cur = ymd(d) === todayYmd
            const hol = holidayName(ymd(d))
            return (
              <div key={i} className={[cur ? 'cur' : '', hol ? 'hol' : ''].filter(Boolean).join(' ') || undefined}>
                <small>{WD[d.getDay()]}</small>
                <strong>{d.getDate()}</strong>
                {hol ? (
                  <em className="wk-tag hol-tag">{hol.replace('대체공휴일', '대체휴일')}</em>
                ) : WEEKLY[d.getDay()] ? (
                  <em className="wk-tag">{WEEKLY[d.getDay()].tag}</em>
                ) : (
                  <i />
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* 공지사항 · 오늘 휴가 · 이번 주 생일 */}
      <div className="dash-2">
        <section className="panel">
          <div className="panel-h">
            <div>
              <h2>공지사항</h2>
            </div>
            <button className="btn txt r" onClick={() => nav('/notices')}>
              전체 보기 ›
            </button>
          </div>
          <div className="dash-notes">
            {notices.map((n) => (
              <button key={n.id} className="dn-row" onClick={() => setNoticeOpen(n)}>
                <span className="dn-pin">{n.pinned ? '📌' : ''}</span>
                <span className="dn-title">{n.title}</span>
                <span className="dn-date tnum">{dateOnly(n.created_at).slice(5)}</span>
              </button>
            ))}
            {!noticeQ.loading && notices.length === 0 && (
              <div className="t-sub" style={{ padding: '18px 0', textAlign: 'center' }}>
                {noticeQ.error && noticeQ.error !== 'config' ? '공지사항을 불러오지 못했습니다. (SQL 60번 실행 필요)' : '등록된 공지가 없습니다.'}
              </div>
            )}
          </div>
        </section>

        <div className="dash-side">
        <section className="panel">
          <div className="dash-people">
            <div className="dp-sec">
              <div className="dp-h">🌴 오늘 휴가</div>
              {leaveToday.length ? (
                <div className="dp-chips">
                  {leaveToday.map((l, i) => (
                    <span className="dp-chip" key={i}>
                      {l.employee_name} {/반차/.test(l.leave_type) ? <small>{l.leave_type}</small> : l.status === '신청' ? <small>신청</small> : null}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="t-sub">{leaveQ.error ? '불러오지 못했습니다 (SQL 71번 실행 필요)' : '오늘 휴가자가 없습니다.'}</div>
              )}
              <div className="dp-h dp-h2">📅 이번 주 예정</div>
              {weekLeaves.length ? (
                <div className="dp-wk">
                  {weekLeaves.map((w) => (
                    <div key={w.ymd}>
                      <b>{w.label}</b>
                      <span>
                        {w.people.map((p, i) => (
                          <span key={i}>{i > 0 && ', '}{p.name}{p.sub && <small> {p.sub}</small>}</span>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="t-sub">이번 주 남은 휴가 예정이 없습니다.</div>
              )}
            </div>
            <div className="dp-sec">
              <div className="dp-h">🎂 이번 주 생일</div>
              {bdays.length ? (
                <div className="dp-chips">
                  {bdays.map((b, i) => (
                    <span className={`dp-chip${b.ymd === todayYmd ? ' today' : ''}${b.ymd < todayYmd ? ' past' : ''}`} key={i}>
                      {b.name} <small>{b.m}/{b.d}{b.ymd === todayYmd ? ' 오늘' : ''}</small>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="t-sub">이번 주 생일자가 없습니다.</div>
              )}
            </div>
          </div>
        </section>

        <ApBox
          title="받은문서"
          desc="수신·참조된 문서"
          to="/approvals?folder=received"
          loading={apLoading}
          total={apprBoxes.received.length}
          items={apprBoxes.received.slice(0, 3).map((r) => ({ id: r.id, title: r.title, sub: r.sub, date: r.date }))}
          empty="받은 문서가 없습니다."
          nav={nav}
        />
        <ApBox
          title="결재문서"
          desc="내가 올린 최근 문서 · 숫자는 진행 중 건수"
          to="/approvals?folder=drafted"
          loading={apLoading}
          total={apprBoxes.drafted.filter((a) => apprBoxes.label(a) === '결재진행중').length}
          items={apprBoxes.drafted.slice(0, 3).map((a) => {
            const st = apprBoxes.label(a)
            return { id: a.id, title: a.title ?? '(제목 없음)', sub: st, date: (a.req_date ?? '').slice(0, 10), to: st === '결재완료' ? '/approvals?folder=done' : '/approvals?folder=drafted', done: st === '결재완료' }
          })}
          empty="상신한 문서가 없습니다."
          nav={nav}
        />
        <ApBox
          title="결재대기"
          desc="내가 결재해야 할 문서"
          to="/approvals?folder=pending"
          loading={apLoading}
          total={apprBoxes.pending.length}
          hot
          items={apprBoxes.pending.slice(0, 3).map((a) => ({ id: a.id, title: a.title ?? '(제목 없음)', sub: a.urgent ? '긴급' : a.kind, date: (a.req_date ?? '').slice(0, 10) }))}
          empty="결재할 문서가 없습니다."
          nav={nav}
        />
              </div>
      </div>
      {noticeOpen && <NoticeViewModal n={noticeOpen} onClose={() => setNoticeOpen(null)} />}
    </div>
  )
}

function ApBox({
  title, desc, to, loading, total, items, empty, hot, nav,
}: {
  title: string
  desc: string
  to: string
  loading: boolean
  total: number
  items: { id: string; title: string; sub: string; date: string; to?: string; done?: boolean }[]
  empty: string
  hot?: boolean
  nav: (to: string) => void
}) {
  return (
    <section className={`panel apbox${hot && total > 0 ? ' hot' : ''}`}>
      <div className="panel-h">
        <div>
          <h2>
            {title} <span className="count">{loading ? '…' : total}</span>
            {!loading && items.length === 0 && <span className="ap-empty">{empty}</span>}
          </h2>
          <p>{desc}</p>
        </div>
        <button className="btn txt r" onClick={() => nav(to)}>
          보기 ›
        </button>
      </div>
      <div className="dash-notes">
        {items.map((it) => (
          <button key={it.id} className="dn-row" onClick={() => nav(it.to ?? to)}>
            <span className="dn-title">{it.title}</span>
            <span className={`dn-tag${it.done ? ' ok' : ''}`}>{it.sub}</span>
            <span className="dn-date tnum">{it.date.slice(5)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
