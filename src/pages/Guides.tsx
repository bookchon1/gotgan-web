import { useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { AREAS } from '../data/areas'
import { PageHead } from '../components/PageHead'
import { ErrorBanner } from '../components/States'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { dateOnly } from '../lib/format'
import { NoticeBody } from './Notices'
import type { DeptGuide } from '../types/db'

/** 업무지침 — 모든 실이 같은 양식(요약 · 담당 · 주기 · 진행 순서 · 준비물/양식 · 유의사항 · 추가 설명)을 씁니다.
 *  읽기: 재직 직원 / 쓰기: 그 실 직원·관리자 */
const lines = (t: string | null) =>
  (t ?? '').split('\n').map((x) => x.replace(/^\s*(?:[·•\-]|\d+[.)])\s*/, '').trim()).filter(Boolean)
/** 분류 이름에서 '팀' 글자는 쓰지 않습니다 (공무팀 → 공무) */
const teamName = (t: string | null) => { const x = (t ?? '').trim().replace(/\s*팀$/, ''); return x || '일반' }
const hasAny = (g: DeptGuide) => !!(g.summary || g.owner || g.cycle || g.steps?.trim() || g.materials?.trim() || g.cautions?.trim() || g.body?.trim())

export default function Guides() {
  const { area = '' } = useParams()
  const a = AREAS.find((x) => x.id === area)
  if (!a) return <Navigate to="/" replace />
  return <GuideList key={area} area={area} label={a.label} />
}

function GuideList({ area, label }: { area: string; label: string }) {
  const { me, isAdmin } = useAuth()
  const color = AREAS.find((x) => x.id === area)?.color ?? 'var(--brand)'
  const canEdit = isAdmin || (!!me?.dept_key && me.dept_key === area)
  const q = useQuery<DeptGuide[]>(
    async () => await supabase.from('dept_guides').select('*').eq('dept_key', area).order('sort').order('created_at'),
    [area],
  )
  const [sel, setSel] = useState<string>('overview') // 'overview' 또는 팀 이름
  const [kw, setKw] = useState('')
  const [edit, setEdit] = useState<DeptGuide | 'new' | null>(null)
  const all = q.data ?? []
  const teamOf = (g: DeptGuide) => teamName(g.team)
  const shown = all.filter((g) =>
    !kw || [g.title, g.team, g.summary, g.owner, g.cycle, g.steps, g.materials, g.cautions, g.body].join(' ').includes(kw),
  )
  const groups = useMemo(() => {
    const m = new Map<string, DeptGuide[]>()
    for (const g of shown) m.set(teamOf(g), [...(m.get(teamOf(g)) ?? []), g])
    return [...m.entries()]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.map((g) => g.id).join(',')])
  const curTeam = sel === 'overview' ? null : groups.find(([t]) => t === sel) ?? null
  const done = all.filter(hasAny).length

  return (
    <div className="page on gd3" style={{ ['--gd' as string]: color }}>
      <PageHead
        title={`${label} 업무지침`}
        actions={canEdit ? <button className="btn pri" onClick={() => setEdit('new')}>+ 지침 등록</button> : undefined}
      />
      <ErrorBanner error={q.error} table="dept_guides" />
      {q.error && /dept_guides|schema cache/i.test(q.error) && (
        <div className="login-alert warn" style={{ margin: '0 0 12px' }}>SQL 69번을 먼저 실행해 주세요.</div>
      )}

      <div className="gd3-grid">
        <aside className="gd3-nav">
          <label className="gd3-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
          <button className={`gd3-ov${sel === 'overview' ? ' on' : ''}`} onClick={() => setSel('overview')}>
            전체 개요 <em>{all.length}</em>
          </button>
          <div className="gd3-grp">
            {groups.map(([t, items]) => (
              <button key={t} className={`gd3-it${sel === t ? ' on' : ''}`} onClick={() => setSel(t)}>
                {t}<em>{items.length}</em>
              </button>
            ))}
          </div>
          {!q.loading && shown.length === 0 && <div className="t-sub" style={{ padding: 10 }}>검색 결과가 없습니다.</div>}
        </aside>

        <section className="gd3-main">
          {curTeam ? (
            <TeamView team={curTeam[0]} items={curTeam[1]} label={label} canEdit={canEdit} onEdit={setEdit} onAdd={() => setEdit('new')} />
          ) : (
            <>
              <header className="gd3-hd">
                <div className="gd3-crumb"><span>{label} 업무지침</span></div>
                <h1>전체 개요</h1>
                <p className="gd3-lede">
                  {all.length}개 업무 중 <b>{done}개</b>가 작성되어 있습니다.{all.length - done > 0 ? ` 나머지 ${all.length - done}개는 준비 중입니다.` : ''}
                </p>
              </header>
              <div className="gd3-tgrid">
                {groups.map(([t, items]) => (
                  <button key={t} className="gd3-tcard" onClick={() => setSel(t)}>
                    <div className="gd3-tc-h"><b>{t}</b><small>{items.filter(hasAny).length} / {items.length}</small></div>
                    <div className="gd3-tc-bar"><i style={{ width: `${(items.filter(hasAny).length / items.length) * 100}%` }} /></div>
                    <div className="gd3-tc-l">
                      {items.slice(0, 6).map((g) => <span key={g.id} className={hasAny(g) ? '' : 'dim'}>{g.title}</span>)}
                      {items.length > 6 && <span className="more">+{items.length - 6}</span>}
                    </div>
                  </button>
                ))}
              </div>
              {!q.loading && all.length === 0 && !q.error && (
                <div className="gd3-blank"><b>등록된 업무지침이 없습니다.</b><span>{canEdit ? '[+ 지침 등록]으로 시작해 보세요.' : ''}</span></div>
              )}
            </>
          )}
        </section>
      </div>

      {edit && (
        <GuideEdit
          g={edit === 'new' ? null : edit}
          area={area}
          teams={[...new Set(all.map(teamOf))]}
          nextSort={all.length ? Math.max(...all.map((x) => x.sort)) + 1 : 0}
          defaultTeam={curTeam ? curTeam[0] : ''}
          onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); q.reload() }}
        />
      )}
    </div>
  )
}

/** 팀 화면 — 팀 안의 업무들을 모두 같은 양식(요약 · 담당 · 주기 · 진행 순서 · 준비물/양식 · 유의사항)으로 보여 줍니다 */
function TeamView({ team, items, label, canEdit, onEdit, onAdd }: {
  team: string; items: DeptGuide[]; label: string; canEdit: boolean; onEdit: (g: DeptGuide) => void; onAdd: () => void
}) {
  const jump = (id: string) => document.getElementById(`gd-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return (
    <div>
      <header className="gd3-hd">
        <div className="gd3-crumb"><span>{label} 업무지침</span></div>
        <div className="gd3-title">
          <h1>{team}</h1>
          {canEdit && <button className="gd3-edit" onClick={onAdd}>+ 업무 추가</button>}
        </div>
        <p className="gd3-lede">{items.length}개 업무가 있습니다.</p>
        {items.length > 1 && (
          <div className="gd3-jump">{items.map((g) => <button key={g.id} onClick={() => jump(g.id)}>{g.title}</button>)}</div>
        )}
      </header>
      {items.map((g) => <TaskCard key={g.id} g={g} team={team} canEdit={canEdit} onEdit={() => onEdit(g)} />)}
    </div>
  )
}

function TaskCard({ g, team, canEdit, onEdit }: { g: DeptGuide; team: string; canEdit: boolean; onEdit: () => void }) {
  const steps = lines(g.steps)
  const mats = lines(g.materials)
  const cauts = lines(g.cautions)
  return (
    <article className="gd3-task" id={`gd-${g.id}`}>
      <header>
        <div>
          {g.title !== team && <h2>{g.title}</h2>}
          {g.summary && <p className="gd3-lede">{g.summary}</p>}
        </div>
        {canEdit && <button className="gd3-edit" onClick={onEdit}>수정</button>}
      </header>
      <div className="gd3-meta">
        <span><em>담당</em>{g.owner || '—'}</span>
        <span><em>주기·시기</em>{g.cycle || '—'}</span>
        <span><em>최종 수정</em>{dateOnly(g.updated_at)}</span>
      </div>
      {!hasAny(g) && (
        <div className="gd3-blank">
          <b>아직 작성된 내용이 없습니다.</b>
          <span>{canEdit ? '[수정]을 눌러 양식대로 채워 주세요.' : '담당 부서에서 준비 중입니다.'}</span>
        </div>
      )}
      {steps.length > 0 && (
        <Section title="진행 순서"><ol className="gd3-steps">{steps.map((t, i) => <li key={i}><span>{i + 1}</span><p>{t}</p></li>)}</ol></Section>
      )}
      {mats.length > 0 && (
        <Section title="준비물 · 양식"><ul className="gd3-checks">{mats.map((t, i) => <li key={i}><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{t}</li>)}</ul></Section>
      )}
      {cauts.length > 0 && (
        <Section title="유의사항" warn><ul className="gd3-cautions">{cauts.map((t, i) => <li key={i}>{t}</li>)}</ul></Section>
      )}
      {g.body?.trim() && <Section title="추가 설명"><NoticeBody text={g.body} /></Section>}
    </article>
  )
}
const Section = ({ title, warn, children }: { title: string; warn?: boolean; children: React.ReactNode }) => (
  <section className={`gd3-sec${warn ? ' warn' : ''}`}><h4>{title}</h4>{children}</section>
)

function GuideEdit({ g, area, teams, nextSort, defaultTeam, onClose, onSaved }: {
  g: DeptGuide | null; area: string; teams: string[]; nextSort: number; defaultTeam: string; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState({
    team: g ? (g.team ? teamName(g.team) : '') : defaultTeam, title: g?.title ?? '', summary: g?.summary ?? '', owner: g?.owner ?? '', cycle: g?.cycle ?? '',
    steps: g?.steps ?? '', materials: g?.materials ?? '', cautions: g?.cautions ?? '', body: g?.body ?? '',
  })
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const t = (s: string) => s.trim() || null
  async function save() {
    if (!f.title.trim()) return setErr('제목을 입력하세요.')
    const row = {
      team: t(teamName(f.team) === '일반' && !f.team.trim() ? '' : teamName(f.team)), title: f.title.trim(), summary: t(f.summary), owner: t(f.owner), cycle: t(f.cycle),
      steps: t(f.steps), materials: t(f.materials), cautions: t(f.cautions), body: t(f.body), updated_at: new Date().toISOString(),
    }
    const { error } = g
      ? await supabase.from('dept_guides').update(row).eq('id', g.id)
      : await supabase.from('dept_guides').insert({ ...row, dept_key: area, sort: nextSort })
    if (error) return setErr(error.message)
    onSaved()
  }
  async function del() {
    if (!g || !window.confirm(`"${g.title}" 지침을 삭제할까요?`)) return
    const { error } = await supabase.from('dept_guides').delete().eq('id', g.id)
    if (error) return setErr(error.message)
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal nt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mh"><div><div className="eyebrow">업무지침 {g ? '수정' : '등록'}</div></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb nt-mb">
          <div className="field-grid">
            <div className="mfield"><label>분류</label>
              <input className="ctl" list="gd-teams" value={f.team} onChange={set('team')} placeholder="예) 설계, 대관, 학생 관리" />
              <datalist id="gd-teams">{teams.map((x) => <option key={x} value={x} />)}</datalist></div>
            <div className="mfield"><label>업무(제목)</label><input className="ctl" value={f.title} onChange={set('title')} autoFocus /></div>
          </div>
          <div className="mfield"><label>한 줄 요약</label><input className="ctl" value={f.summary} onChange={set('summary')} placeholder="이 업무가 무엇이고 왜 하는지 한 문장으로" /></div>
          <div className="field-grid">
            <div className="mfield"><label>담당</label><input className="ctl" value={f.owner} onChange={set('owner')} placeholder="예) 공무 김OO" /></div>
            <div className="mfield"><label>주기·시기</label><input className="ctl" value={f.cycle} onChange={set('cycle')} placeholder="예) 매월 10일, 사업 시작 전" /></div>
          </div>
          <div className="mfield"><label>진행 순서 <span className="t-sub">(한 줄에 한 단계)</span></label>
            <textarea className="ctl" rows={6} value={f.steps} onChange={set('steps')} style={{ resize: 'vertical' }} /></div>
          <div className="field-grid">
            <div className="mfield"><label>준비물 · 양식 <span className="t-sub">(한 줄에 하나)</span></label>
              <textarea className="ctl" rows={4} value={f.materials} onChange={set('materials')} style={{ resize: 'vertical' }} /></div>
            <div className="mfield"><label>유의사항 <span className="t-sub">(한 줄에 하나)</span></label>
              <textarea className="ctl" rows={4} value={f.cautions} onChange={set('cautions')} style={{ resize: 'vertical' }} /></div>
          </div>
          <div className="mfield"><label>추가 설명 <span className="t-sub">(선택 · ■ 큰 제목, [소제목], · 목록, | 표 | 서식 사용 가능)</span></label>
            <textarea className="ctl" rows={5} value={f.body} onChange={set('body')} style={{ resize: 'vertical' }} /></div>
          {err && <div className="login-alert err" style={{ margin: 0 }}>{/dept_guides|summary|steps/.test(err) && /schema cache|does not exist|column/i.test(err) ? 'SQL 69번을 먼저(다시) 실행해 주세요.' : err}</div>}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {g && <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={del}>삭제</button>}
          <button className="btn sec" onClick={onClose}>취소</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={save}>저장</button>
        </div>
      </div>
    </div>
  )
}
