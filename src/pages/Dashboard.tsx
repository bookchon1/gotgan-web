import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHead } from '../components/PageHead'
import { Icon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { AREAS } from '../data/areas'
import { dateOnly } from '../lib/format'
import { NoticeViewModal } from './Notices'
import type { WorkTask, Employee, GotganDocument, Approval, ApprovalLine, Notice } from '../types/db'

/* 영역 메타 (색상·라벨·세부) */
const AREA_META: Record<string, { label: string; color: string }> = Object.fromEntries(
  AREAS.map((a) => [a.id, { label: a.label, color: a.color }]),
)
function areaOf(key: string | null): { label: string; color: string } {
  return (key && AREA_META[key]) || { label: '공통', color: 'var(--muted)' }
}

const ST_CHIP: Record<string, [string, string]> = {
  plan: ['c-plan', '예정'],
  prog: ['c-prog', '진행중'],
  done: ['c-done', '완료'],
}
const SCOPE_BADGE: Record<string, string> = { 전사: 'badge green', 선택: 'badge blue', 개인: 'badge' }

/* 정기 일정 — 요일별 고정 안내 (0=일 … 6=토) */
const WEEKLY: Record<number, { tag: string; msg: string }> = {
  1: { tag: '전체 주간회의', msg: '오늘은 전체 주간회의가 있는 날입니다.' },
  5: { tag: '청소·분리수거', msg: '오늘은 청소 및 분리수거 하는 날입니다.' },
}
interface LeaveRow { employee_id: string; employee_name: string; leave_type: string; start_date: string; end_date: string }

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
/** 오늘 기준 D-day 표기 */
function dueLabel(due: string | null, todayYmd: string): { text: string; soon: boolean } {
  const s = dateOnly(due)
  if (!s) return { text: '—', soon: false }
  const diff = Math.round((+new Date(s) - +new Date(todayYmd)) / 86_400_000)
  if (diff === 0) return { text: '오늘', soon: true }
  if (diff < 0) return { text: s.slice(5), soon: false }
  if (diff <= 3) return { text: s.slice(5), soon: true }
  return { text: s.slice(5), soon: false }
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
  // 소속 부서가 없는 계정(대표)은 모든 부서의 업무를, 그 외에는 소속 부서 업무만 본다.
  const isRep = !AREAS.some((x) => x.id === me?.dept_key)
  const myArea = AREAS.some((x) => x.id === me?.dept_key) ? (me!.dept_key as string) : 'art'
  // 업무: 대표=전 부서, 그 외=소속 부서
  const taskQ = useQuery<WorkTask[]>(
    async () => {
      let q = supabase.from('work_tasks').select('*')
      if (!isRep) q = q.eq('area', myArea)
      return await q
    },
    [isRep, myArea],
  )
  const empQ = useQuery<Pick<Employee, 'id' | 'name'>[]>(
    async () => await supabase.from('employees').select('id,name'),
    [],
  )
  const docQ = useQuery<GotganDocument[]>(
    async () => await supabase.from('documents').select('*').order('created_at', { ascending: false }).limit(5),
    [],
  )
  // 내 결재 대기 계산용
  const apQ = useQuery<Approval[]>(
    async () => await supabase.from('approvals').select('*'),
    [],
  )
  const lineQ = useQuery<ApprovalLine[]>(
    async () => await supabase.from('approval_lines').select('*'),
    [],
  )

  // 공지사항 (고정 → 최신 순 5건)
  const noticeQ = useQuery<Notice[]>(
    async () => await supabase.from('notices').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(5),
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

  const empName = useMemo(
    () => Object.fromEntries((empQ.data ?? []).map((e) => [e.id, e.name])),
    [empQ.data],
  )
  const tasks = taskQ.data ?? []

  // KPI (내 것 기준 — 시안과 동일한 "내 업무/진행중/완료")
  const myTasks = useMemo(() => (myId ? tasks.filter((t) => t.owner_id === myId) : tasks), [tasks, myId])
  const kpi = {
    mine: myTasks.length,
    prog: myTasks.filter((t) => t.status === 'prog').length,
    done: myTasks.filter((t) => t.status === 'done').length,
  }

  // 내 결재 대기 건수 (Approvals 화면과 동일 로직)
  const pendingCount = useMemo(() => {
    if (!myId) return 0
    const lines = lineQ.data ?? []
    return (apQ.data ?? []).filter((a) => {
      if (a.status === '반려' || a.status === '회계접수' || a.status === '회수' || a.status === '기안') return false
      const sorted = lines.filter((l) => l.approval_id === a.id).sort((x, y) => x.seq - y.seq)
      const myIdx = sorted.findIndex((l) => l.approver_id === myId && l.decided === '대기')
      if (myIdx < 0) return false
      return sorted.slice(0, myIdx).every((l) => l.decided === '승인')
    }).length
  }, [apQ.data, lineQ.data, myId])

  // 업무현황 테이블: 진행 중인 업무만, 마감 가까운 순
  const tableTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'prog')
        .sort((a, b) => {
          const ad = dateOnly(a.due_date) || '9999'
          const bd = dateOnly(b.due_date) || '9999'
          return ad < bd ? -1 : ad > bd ? 1 : 0
        }),
    [tasks],
  )

  // 마감 임박: 미완료 + 마감 3일 이내(오늘 포함)
  const soonCount = useMemo(
    () =>
      tasks.filter((t) => {
        if (t.status === 'done') return false
        const s = dateOnly(t.due_date)
        if (!s) return false
        const diff = Math.round((+new Date(s) - +new Date(todayYmd)) / 86_400_000)
        return diff >= 0 && diff <= 3
      }).length,
    [tasks, todayYmd],
  )

  const docs = docQ.data ?? []

  // 휴가자: 오늘 / 이번 주(오늘 이후 시작)
  const leaves = leaveQ.data ?? []
  const leaveToday = leaves.filter((l) => dateOnly(l.start_date) <= todayYmd && dateOnly(l.end_date) >= todayYmd)
  const leaveWeek = leaves.filter((l) => dateOnly(l.start_date) > todayYmd)
  // 생일: 이번 달 (지난 날 포함, 오늘 강조)
  const bdays = useMemo(() => {
    const m = now.getMonth() + 1
    return (bdayQ.data ?? [])
      .map((e) => {
        const mm = /^(\d{1,2})[-./](\d{1,2})$/.exec((e.birth_md ?? '').trim())
        return mm ? { name: e.name, m: Number(mm[1]), d: Number(mm[2]) } : null
      })
      .filter((x): x is { name: string; m: number; d: number } => !!x && x.m === m)
      .sort((a, b) => a.d - b.d)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bdayQ.data, todayYmd])
  const weekly = WEEKLY[now.getDay()]
  const rangeLabel = (l: LeaveRow) => {
    const a = dateOnly(l.start_date).slice(5)
    const b = dateOnly(l.end_date).slice(5)
    return a === b ? a : `${a}~${b}`
  }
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
            {weekly && (
              <div className="wk-today">
                <Icon name={now.getDay() === 1 ? 'users' : 'check'} size={13} className="icon" /> {weekly.msg}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 7 }}>
            <button
              className="btn txt"
              style={{ padding: 0, fontWeight: 700, color: 'var(--brand-ink)' }}
              onClick={() => nav('/calendar')}
            >
              <Icon name="calendar" size={15} className="icon" /> 일정표 보기 ›
            </button>
            <span className="today-foot" style={{ margin: 0 }}>
              <Icon name="clock" size={15} className="icon" /> 마감 임박{' '}
              <b className="tnum">{taskQ.loading ? '…' : soonCount}건</b>
            </span>
          </div>
        </div>
        <div className="week" style={{ marginTop: 12 }}>
          {Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(mon)
            d.setDate(mon.getDate() + i)
            const cur = ymd(d) === todayYmd
            return (
              <div key={i} className={cur ? 'cur' : undefined}>
                <small>{WD[d.getDay()]}</small>
                <strong>{d.getDate()}</strong>
                {WEEKLY[d.getDay()] ? <em className="wk-tag">{WEEKLY[d.getDay()].tag}</em> : <i />}
              </div>
            )
          })}
        </div>
      </section>

      {/* 공지사항 · 함께하는 사람들(휴가·생일) */}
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

        <section className="panel">
          <div className="panel-h">
            <div>
              <h2>함께하는 사람들</h2>
            </div>
          </div>
          <div className="dash-people">
            <div className="dp-sec">
              <div className="dp-h">🌴 오늘 휴가</div>
              {leaveToday.length ? (
                <div className="dp-chips">
                  {leaveToday.map((l, i) => (
                    <span className="dp-chip" key={i}>
                      {l.employee_name} <small>{l.leave_type}</small>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="t-sub">{leaveQ.error ? '불러오지 못했습니다 (SQL 60번 실행 필요)' : '오늘 휴가자가 없습니다.'}</div>
              )}
              {leaveWeek.length > 0 && (
                <div className="dp-sub">
                  이번 주 예정:{' '}
                  {leaveWeek.map((l, i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      {l.employee_name} {rangeLabel(l)}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="dp-sec">
              <div className="dp-h">🎂 {now.getMonth() + 1}월 생일</div>
              {bdays.length ? (
                <div className="dp-chips">
                  {bdays.map((b, i) => (
                    <span className={`dp-chip${b.d === now.getDate() ? ' today' : ''}${b.d < now.getDate() ? ' past' : ''}`} key={i}>
                      {b.name} <small>{b.m}/{b.d}{b.d === now.getDate() ? ' 오늘' : ''}</small>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="t-sub">이번 달 생일자가 없습니다.</div>
              )}
            </div>
          </div>
        </section>
      </div>
      {noticeOpen && <NoticeViewModal n={noticeOpen} onClose={() => setNoticeOpen(null)} />}

      {/* 업무 중심 KPI */}
      <div className="stats">
        <div className="stat" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav(`/tasks/${myArea}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/tasks/${myArea}`)}>
          <div>
            <div className="lbl">내 업무</div>
            <div className="val tnum">
              {taskQ.loading ? '…' : kpi.mine}
              <small>건</small>
            </div>
            <div className="sub">등록된 업무</div>
          </div>
          <span className="si sage">
            <Icon name="tasks" size={21} />
          </span>
        </div>
        <div className="stat" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav(`/tasks/${myArea}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/tasks/${myArea}`)}>
          <div>
            <div className="lbl">진행 중</div>
            <div className="val tnum">
              {taskQ.loading ? '…' : kpi.prog}
              <small>건</small>
            </div>
            <div className="sub">지금 이어가는 일</div>
          </div>
          <span className="si blue">
            <Icon name="clock" size={21} />
          </span>
        </div>
        <div className="stat" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav(`/tasks/${myArea}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/tasks/${myArea}`)}>
          <div>
            <div className="lbl">완료한 업무</div>
            <div className="val tnum">
              {taskQ.loading ? '…' : kpi.done}
              <small>건</small>
            </div>
            <div className="sub">차곡차곡 쌓인 성과</div>
          </div>
          <span className="si sand">
            <Icon name="approval" size={21} />
          </span>
        </div>
        <div className="stat dark" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav('/approvals')} onKeyDown={(e) => e.key === 'Enter' && nav('/approvals')}>
          <div>
            <div className="lbl">결재대기</div>
            <div className="val tnum">
              {apQ.loading || lineQ.loading ? '…' : pendingCount}
              <small>건</small>
            </div>
            <div className="sub">내 차례</div>
          </div>
          <span className="si">
            <Icon name="approval" size={21} />
          </span>
        </div>
      </div>

      <div className="cols" style={{ gridTemplateColumns: '1fr' }}>
        <div className="col">
          {/* 전체 업무현황 */}
          <section className="panel">
            <div className="panel-h">
              <div>
                <h2>
                  진행업무{' '}
                  <span className="count">{taskQ.loading ? '…' : tableTasks.length}</span>
                </h2>
                <p>진행 중인 업무를 마감이 가까운 순으로 보여줍니다.</p>
              </div>
              {!isRep && (
                <button className="btn txt r" onClick={() => nav(`/tasks/${myArea}`)}>
                  {AREAS.find((x) => x.id === myArea)?.label ?? ''} 업무 전체 보기 ›
                </button>
              )}
            </div>
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>업무</th>
                    <th>담당자</th>
                    <th>마감</th>
                    <th>상태</th>
                  </tr>
                </thead>
                <tbody>
                  {tableTasks.map((t) => {
                    const sc = ST_CHIP[t.status] ?? ST_CHIP.plan
                    const ar = areaOf(t.area)
                    const dl = dueLabel(t.due_date, todayYmd)
                    const owner = t.owner_id ? empName[t.owner_id] ?? '—' : '—'
                    return (
                      <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/tasks/${t.area ?? myArea}`)}>
                        <td>
                          <div className="t-title">{t.title}</div>
                          <div className="t-sub">
                            <span
                              className="dot"
                              style={{ background: ar.color, display: 'inline-block' }}
                            />{' '}
                            {ar.label}
                            {t.dept && t.dept !== ar.label ? ` · ${t.dept}` : ''}
                          </div>
                        </td>
                        <td>
                          <span className="owner">
                            <span className="av-s">{owner.slice(0, 1)}</span>
                            {owner}
                          </span>
                        </td>
                        <td className="tnum" style={dl.soon ? { color: 'var(--expense)', fontWeight: 700 } : undefined}>
                          {dl.text}
                        </td>
                        <td>
                          <span className={`chip ${sc[0]}`}>
                            <i />
                            {sc[1]}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                  {!taskQ.loading && tableTasks.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: '28px 0' }}>
                        진행 중인 업무가 없습니다.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 최근 문서 */}
          <section className="panel">
            <div className="panel-h">
              <div>
                <h2>최근 문서</h2>
                <p>필요한 기록을 빠르게 찾아보세요.</p>
              </div>
              <button className="btn txt r" onClick={() => nav('/documents')}>
                부서자료 열기 ›
              </button>
            </div>
            <div className="tbl-wrap">
              <table>
                <tbody>
                  {docs.map((d) => (
                    <tr key={d.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/docs/${d.dept_key ?? 'art'}`)}>
                      <td>
                        <span className="owner">
                          <span className="av-s" style={{ borderRadius: 7 }}>
                            📄
                          </span>
                          <div>
                            <div className="t-title">{d.title}</div>
                          </div>
                        </span>
                      </td>
                      <td>
                        <span className={SCOPE_BADGE[d.share_scope]}>
                          {d.share_scope === '개인' ? '개인 보관' : `${d.share_scope} 공유`}
                        </span>
                      </td>
                      <td className="muted tnum" style={{ color: 'var(--muted)' }}>
                        {dateOnly(d.created_at).slice(5)}
                      </td>
                    </tr>
                  ))}
                  {!docQ.loading && docs.length === 0 && (
                    <tr>
                      <td style={{ textAlign: 'center', color: 'var(--muted)', padding: '28px 0' }}>
                        문서가 없습니다.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
