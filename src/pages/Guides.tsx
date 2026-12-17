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
  const canEdit = isAdmin || (!!me?.dept_key && me.dept_key === area)
  const q = useQuery<DeptGuide[]>(
    async () => await supabase.from('dept_guides').select('*').eq('dept_key', area).order('sort').order('created_at'),
    [area],
  )
  const [team, setTeam] = useState('전체')
  const [kw, setKw] = useState('')
  const [open, setOpen] = useState<DeptGuide | null>(null)
  const [edit, setEdit] = useState<DeptGuide | 'new' | null>(null)
  const all = q.data ?? []
  const teams = useMemo(() => {
    const t: string[] = []
    for (const g of all) { const k = g.team || '일반'; if (!t.includes(k)) t.push(k) }
    return t
  }, [all])
  const list = all
    .filter((g) => team === '전체' || (g.team || '일반') === team)
    .filter((g) => !kw || `${g.title} ${g.body ?? ''} ${g.team ?? ''}`.includes(kw))
  // 팀별로 묶어서 보여주기
  const groups = useMemo(() => {
    const m = new Map<string, DeptGuide[]>()
    for (const g of list) { const k = g.team || '일반'; m.set(k, [...(m.get(k) ?? []), g]) }
    return [...m.entries()]
  }, [list])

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
      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            {['전체', ...teams].map((t) => (
              <button key={t} className={team === t ? 'on' : ''} onClick={() => setTeam(t)}>
                {t} <span>{t === '전체' ? all.length : all.filter((g) => (g.team || '일반') === t).length}</span>
              </button>
            ))}
          </div>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="지침 검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
        </div>

        <div className="gd-wrap">
          {groups.map(([t, items]) => (
            <div key={t} className="gd-group">
              <h3 className="gd-team">{t} <span>{items.length}</span></h3>
              <div className="gd-grid">
                {items.map((g) => {
                  const lines = (g.body ?? '').split('\n').map((x) => x.replace(/^[·•\-]\s*/, '').trim()).filter(Boolean)
                  return (
                    <button key={g.id} className="gd-card" onClick={() => setOpen(g)}>
                      <b>{g.title}</b>
                      {lines.length ? (
                        <span>{lines.slice(0, 3).join(' · ')}{lines.length > 3 ? ' …' : ''}</span>
                      ) : (
                        <span className="gd-empty">{canEdit ? '내용을 적어 주세요' : '준비 중'}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {!q.loading && all.length === 0 && !q.error && (
            <div className="t-sub" style={{ textAlign: 'center', padding: '32px 0' }}>
              등록된 업무지침이 없습니다.{canEdit ? ' 오른쪽 위 [+ 지침 등록]으로 시작해 보세요.' : ''}
            </div>
          )}
        </div>
      </section>

      {open && (
        <div className="modal-bg" onClick={() => setOpen(null)}>
          <div className="modal nt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mh nt-mh">
              <div>
                <div className="nt-meta"><span>{label} 업무지침{open.team ? ` · ${open.team}` : ''} · 수정 {dateOnly(open.updated_at)}</span></div>
                <h3 className="nt-title">{open.title}</h3>
              </div>
              <button className="x" onClick={() => setOpen(null)}>✕</button>
            </div>
            <div className="mb nt-mb">
              {open.body?.trim() ? <NoticeBody text={open.body} /> : <span className="t-sub">아직 작성된 내용이 없습니다.</span>}
            </div>
            <div className="mf" style={{ display: 'flex' }}>
              {canEdit && <button className="btn sec" style={{ marginRight: 'auto' }} onClick={() => { setEdit(open); setOpen(null) }}>수정</button>}
              <button className="btn pri" onClick={() => setOpen(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}

      {edit && (
        <GuideEdit
          g={edit === 'new' ? null : edit}
          area={area}
          teams={teams}
          nextSort={all.length ? Math.max(...all.map((x) => x.sort)) + 1 : 0}
          defaultTeam={team !== '전체' ? team : ''}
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
