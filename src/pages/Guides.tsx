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

/** 업무지침 — 실(부서)별 업무 매뉴얼. 읽기: 재직 직원 / 쓰기: 그 실 직원·관리자 */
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
  const [sel, setSel] = useState<string>('overview') // 'overview' | guide id
  const [kw, setKw] = useState('')
  const [edit, setEdit] = useState<DeptGuide | 'new' | null>(null)
  const all = q.data ?? []
  const teamOf = (g: DeptGuide) => g.team || '일반'
  const shown = all.filter((g) => !kw || `${g.title} ${g.body ?? ''} ${g.team ?? ''}`.includes(kw))
  const groups = useMemo(() => {
    const m = new Map<string, DeptGuide[]>()
    for (const g of shown) m.set(teamOf(g), [...(m.get(teamOf(g)) ?? []), g])
    return [...m.entries()]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.map((g) => g.id).join(',')])
  const cur = sel === 'overview' ? null : all.find((g) => g.id === sel) ?? null
  const summary = (g: DeptGuide) => (g.body ?? '').split('\n').map((x) => x.replace(/^[·•\-]\s*/, '').trim()).filter(Boolean)
  const filled = all.filter((g) => g.body?.trim()).length

  return (
    <div className="page on">
      <PageHead
        title={`${label} 업무지침`}
        actions={canEdit ? <button className="btn pri" onClick={() => setEdit('new')}>+ 지침 등록</button> : undefined}
      />
      <ErrorBanner error={q.error} table="dept_guides" />
      {q.error && /dept_guides|schema cache/i.test(q.error) && (
        <div className="login-alert warn" style={{ margin: '0 0 12px' }}>SQL 69번을 먼저 실행해 주세요.</div>
      )}

      <div className="gd2" style={{ ['--gd' as string]: color }}>
        {/* 왼쪽: 목차 */}
        <aside className="gd2-nav">
          <label className="search gd2-search">
            <svg className="icon" width="15" height="15" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="지침 검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
          <button className={`gd2-ov${sel === 'overview' ? ' on' : ''}`} onClick={() => setSel('overview')}>
            <span>전체 개요</span><em>{all.length}</em>
          </button>
          {groups.map(([t, items]) => (
            <div key={t} className="gd2-grp">
              <div className="gd2-gh">{t}</div>
              {items.map((g) => (
                <button key={g.id} className={`gd2-it${sel === g.id ? ' on' : ''}`} onClick={() => setSel(g.id)}>
                  <span>{g.title}</span>
                  {!g.body?.trim() && <i title="내용 준비 중" />}
                </button>
              ))}
            </div>
          ))}
          {!q.loading && shown.length === 0 && <div className="t-sub" style={{ padding: 12 }}>검색 결과가 없습니다.</div>}
        </aside>

        {/* 오른쪽: 본문 */}
        <section className="gd2-main">
          {cur ? (
            <>
              <div className="gd2-head">
                <div>
                  <div className="gd2-crumb">{label} 업무지침 <b>›</b> {teamOf(cur)}</div>
                  <h2>{cur.title}</h2>
                  <div className="gd2-meta">최종 수정 {dateOnly(cur.updated_at)}</div>
                </div>
                {canEdit && <button className="btn sec" onClick={() => setEdit(cur)}>수정</button>}
              </div>
              {cur.body?.trim() ? (
                <NoticeBody text={cur.body} />
              ) : (
                <div className="gd2-blank">
                  <b>아직 작성된 내용이 없습니다.</b>
                  <span>{canEdit ? '[수정]을 눌러 업무 순서·준비물·유의사항을 적어 주세요.' : '담당 부서에서 준비 중입니다.'}</span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="gd2-head">
                <div>
                  <div className="gd2-crumb">{label} 업무지침</div>
                  <h2>전체 개요</h2>
                  <div className="gd2-meta">총 {all.length}건 · 내용 작성 {filled}건{all.length - filled > 0 ? ` · 준비 중 ${all.length - filled}건` : ''}</div>
                </div>
              </div>
              <table className="gd2-tbl">
                <thead><tr><th style={{ width: 110 }}>팀</th><th style={{ width: 190 }}>업무</th><th>주요 내용</th></tr></thead>
                <tbody>
                  {groups.map(([t, items]) =>
                    items.map((g, i) => {
                      const ln = summary(g)
                      return (
                        <tr key={g.id} className={i === 0 ? 'first' : ''} onClick={() => setSel(g.id)}>
                          {i === 0 && <th rowSpan={items.length} className="gd2-tm">{t}</th>}
                          <td className="gd2-tt">{g.title}</td>
                          <td className="gd2-sm">{ln.length ? <>{ln.slice(0, 4).join(' · ')}{ln.length > 4 ? ' …' : ''}</> : <em>준비 중</em>}</td>
                        </tr>
                      )
                    }),
                  )}
                </tbody>
              </table>
              {!q.loading && all.length === 0 && !q.error && (
                <div className="gd2-blank"><b>등록된 업무지침이 없습니다.</b><span>{canEdit ? '[+ 지침 등록]으로 시작해 보세요.' : ''}</span></div>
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
          defaultTeam={cur ? (cur.team ?? '') : ''}
          onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); q.reload() }}
        />
      )}
    </div>
  )
}

function GuideEdit({ g, area, teams, nextSort, defaultTeam, onClose, onSaved }: {
  g: DeptGuide | null; area: string; teams: string[]; nextSort: number; defaultTeam: string; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState({ team: g?.team ?? defaultTeam, title: g?.title ?? '', body: g?.body ?? '' })
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    if (!f.title.trim()) return setErr('제목을 입력하세요.')
    const row = { team: f.team.trim() || null, title: f.title.trim(), body: f.body.trim() || null, updated_at: new Date().toISOString() }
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
            <div className="mfield"><label>팀(분류)</label>
              <input className="ctl" list="gd-teams" value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })} placeholder="예) 설계팀, 대관, 학생 관리" />
              <datalist id="gd-teams">{teams.map((t) => <option key={t} value={t} />)}</datalist></div>
            <div className="mfield"><label>제목</label><input className="ctl nt-in" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus /></div>
          </div>
          <div className="mfield">
            <label>내용</label>
            <textarea className="ctl nt-ta" rows={14} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })}
              placeholder={'■ 큰 제목\n[소제목]\n· 항목\n(빈 줄은 간격)'} />
            <div className="t-sub" style={{ marginTop: 6 }}>■ 큰 제목 · [소제목] · 줄 앞에 ·(점)은 목록 / 표는 | 칸1 | 칸2 | 처럼 쓰면 표로 표시됩니다.</div>
          </div>
          {err && <div className="login-alert err" style={{ margin: 0 }}>{/dept_guides/.test(err) && /schema cache|does not exist/i.test(err) ? 'SQL 69번을 먼저 실행해 주세요.' : err}</div>}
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
