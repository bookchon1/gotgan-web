import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { ErrorBanner } from '../components/States'
import {
  PROFILE_SECTIONS, secDef, introItem, secItem, textItem, docItem,
  type PackItem, type PromoPrivate, type PromoProfile, type PromoRecord, type PromoText,
} from '../lib/promo'

interface FileRow { id: string; title: string; folder_id: string | null; file_path: string | null; file_name: string | null; file_size: number | null }
interface FolderRow { id: string; name: string; parent_id: string | null }
const normName = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
const fmtSize = (n: number | null) => (n == null ? '' : n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`)
async function openFile(path: string | null) {
  if (!path) return
  const w = window.open('', '_blank')
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 300)
  if (error || !data) { w?.close(); alert(error?.message ?? '파일을 열지 못했습니다.'); return }
  if (w) w.location.href = data.signedUrl
}

const isImage = (name: string | null) => /\.(jpe?g|png|gif|webp|bmp)$/i.test(name ?? '')

/** 사진 미리보기용 서명 URL 캐시 (경로별 1시간) */
const thumbUrls = new Map<string, Promise<string | null>>()
function signedThumbUrl(path: string) {
  let p = thumbUrls.get(path)
  if (!p) {
    p = supabase.storage.from('documents').createSignedUrl(path, 3600).then(({ data }) => data?.signedUrl ?? null)
    thumbUrls.set(path, p)
    setTimeout(() => thumbUrls.delete(path), 55 * 60 * 1000)
  }
  return p
}

/** 화면에 보일 때만 불러오는 작은 사진 미리보기 */
function Thumb({ path, alt }: { path: string | null; alt: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !path) return
    let alive = true
    const io = new IntersectionObserver((ents) => {
      if (!ents.some((e) => e.isIntersecting)) return
      io.disconnect()
      signedThumbUrl(path).then((u) => { if (!alive) return; if (u) setUrl(u); else setFailed(true) })
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => { alive = false; io.disconnect() }
  }, [path])
  return (
    <div ref={ref} className="pk-thumb-box">
      {url && !failed
        ? <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : <span className={`pk-thumb-ph${failed ? ' err' : ''}`}>{failed ? '미리보기 없음' : '🖼️'}</span>}
    </div>
  )
}

/** 홍보 부서자료 — 프로필·홍보글·이력. 체크하면 꾸러미에 담김 */
export function PromoKit({ canManage, pack, setPack }: {
  canManage: boolean; pack: PackItem[]; setPack: (v: PackItem[]) => void
}) {
  const { me } = useAuth()
  const isAdmin = me?.role === 'admin'
  const [cur, setCur] = useState('kdr')
  const [q, setQ] = useState('')
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({})
  const [editRec, setEditRec] = useState<{ rec: PromoRecord | null; section: string } | null>(null)
  const [editText, setEditText] = useState<PromoText | 'new' | null>(null)

  const profQ = useQuery<PromoProfile[]>(async () => await supabase.from('promo_profiles').select('*').order('sort'), [])
  const recQ = useQuery<PromoRecord[]>(async () => await supabase.from('promo_records').select('*').order('sort').limit(2000), [])
  const txtQ = useQuery<PromoText[]>(async () => await supabase.from('promo_texts').select('*').order('sort'), [])
  const privQ = useQuery<PromoPrivate[]>(async () => await supabase.from('promo_profile_private').select('*'), [isAdmin])

  const fileQ = useQuery<FileRow[]>(async () => await supabase.from('documents').select('id,title,folder_id,file_path,file_name,file_size').eq('dept_key', 'promotion').not('file_path', 'is', null).limit(3000), [])
  const folderQ = useQuery<FolderRow[]>(async () => await supabase.from('document_folders').select('id,name,parent_id').eq('dept_key', 'promotion'), [])
  const [openFiles, setOpenFiles] = useState<Record<string, boolean>>({})

  const profiles = profQ.data ?? []
  const p = profiles.find((x) => x.key === cur) ?? profiles[0]
  const priv = (privQ.data ?? []).find((x) => x.profile_key === p?.key) ?? null
  const texts = (txtQ.data ?? []).filter((t) => t.profile_key === p?.key)
  const recs = recQ.data ?? []
  const secKeys = p ? PROFILE_SECTIONS[p.key] ?? [] : []

  // 노션처럼: 프로필 이름의 폴더 아래, 항목 제목과 같은 이름의 폴더에 있는 파일이 그 항목에 붙는다
  const files = fileQ.data ?? []
  const folders = folderQ.data ?? []
  const filesBy = useMemo(() => {
    const byId = new Map(folders.map((f) => [f.id, f]))
    const under = (id: string | null, rootId: string) => { for (let c = id, n = 0; c && n < 12; n++) { if (c === rootId) return true; c = byId.get(c)?.parent_id ?? null } return false }
    const root = p ? folders.find((f) => !f.parent_id && normName(f.name) === normName(p.name)) : undefined
    const mine = root ? files.filter((d) => under(d.folder_id, root.id)) : []
    const path = (id: string | null) => { const o: string[] = []; for (let c = id, n = 0; c && c !== root?.id && n < 12; n++) { const f = byId.get(c); if (!f) break; o.unshift(f.name); c = f.parent_id } return o }
    const byTitle = new Map<string, FileRow[]>()
    for (const d of mine) { const own = byId.get(d.folder_id ?? '')?.name; if (own) { const k = normName(own); byTitle.set(k, [...(byTitle.get(k) ?? []), d]) } }
    return { mine, path, byTitle }
  }, [files, folders, p])
  const recFiles = (r: PromoRecord) => filesBy.byTitle.get(normName(r.title)) ?? []
  const claimed = useMemo(() => {
    const t = new Set(recs.filter((r) => r.profile_key === p?.key).map((r) => normName(r.title)))
    return t
  }, [recs, p])
  const looseFiles = filesBy.mine.filter((d) => { const own = folders.find((f) => f.id === d.folder_id)?.name; return !(own && claimed.has(normName(own))) })
  const toggleFile = (d: FileRow) => toggle(docItem({ id: d.id, title: d.title, file_path: d.file_path, file_name: d.file_name, body: null }))
  /** 목록 전체 선택 ↔ 전체 해제 (이미 모두 담겨 있으면 해제) */
  const toggleAllFiles = (list: FileRow[]) => {
    const ids = new Set(list.map((d) => `doc:${d.id}`))
    const keys = new Set(pack.map((x) => x.key))
    if (list.every((d) => keys.has(`doc:${d.id}`))) { setPack(pack.filter((x) => !ids.has(x.key))); return }
    setPack([...pack, ...list.filter((d) => !keys.has(`doc:${d.id}`)).map((d) => docItem({ id: d.id, title: d.title, file_path: d.file_path, file_name: d.file_name, body: null }))])
  }
  const fileList = (list: FileRow[]) => {
    const imgs = list.filter((d) => isImage(d.file_name)).sort((a, b) => (a.file_name ?? a.title).localeCompare(b.file_name ?? b.title, 'ko', { numeric: true }))
    // 사진 아래 이름: 들어 있는 폴더 이름으로 통일 (같은 폴더에 여러 장이면 번호)
    const byFolder = new Map<string, FileRow[]>()
    for (const d of imgs) { const k = d.folder_id ?? ''; byFolder.set(k, [...(byFolder.get(k) ?? []), d]) }
    const photoName = (d: FileRow) => {
      const base = folders.find((f) => f.id === d.folder_id)?.name ?? d.title
      const g = byFolder.get(d.folder_id ?? '') ?? []
      if (g.length < 2) return base
      const w = String(g.length).length < 2 ? 2 : String(g.length).length
      return `${base} ${String(g.indexOf(d) + 1).padStart(w, '0')}`
    }
    const others = list.filter((d) => !isImage(d.file_name))
    const onCount = list.filter((d) => inPack(`doc:${d.id}`)).length
    const allOn = list.length > 0 && onCount === list.length
    return (
      <div className="pk-files">
        {list.length > 1 && (
          <label className="pk-selall">
            <input type="checkbox" checked={allOn} ref={(el) => { if (el) el.indeterminate = !allOn && onCount > 0 }} onChange={() => toggleAllFiles(list)} />
            <span>{allOn ? '전체 해제' : '전체 선택'}</span>
            <small>{onCount ? `${onCount} / ${list.length}개 담김` : `${list.length}개`}</small>
          </label>
        )}
        {imgs.length > 0 && (
          <div className="pk-thumbs">
            {imgs.map((d) => {
              const on = !!inPack(`doc:${d.id}`)
              return (
                <div key={d.id} className={`pk-thumb${on ? ' sel' : ''}`}>
                  <button className="pk-thumb-img" onClick={() => openFile(d.file_path)} title={`${d.file_name ?? d.title} 열기`}>
                    <Thumb path={d.file_path} alt={d.file_name ?? d.title} />
                  </button>
                  <label className="pk-thumb-cb" title="꾸러미에 담기"><input type="checkbox" checked={on} onChange={() => toggleFile(d)} /></label>
                  <div className="pk-thumb-n" title={`${photoName(d)}\n원본 파일: ${d.file_name ?? d.title}`}>{photoName(d)}</div>
                  <div className="pk-thumb-s">{fmtSize(d.file_size)}</div>
                </div>
              )
            })}
          </div>
        )}
        {others.map((d) => (
          <div key={d.id} className="pk-file">
            <label className="pk-cb"><input type="checkbox" checked={!!inPack(`doc:${d.id}`)} onChange={() => toggleFile(d)} /></label>
            <button className="pk-fn" onClick={() => openFile(d.file_path)} title="열기">{d.file_name ?? d.title}</button>
            <span className="pk-fs">{fmtSize(d.file_size)}</span>
          </div>
        ))}
      </div>
    )
  }

  const inPack = (key: string) => pack.find((i) => i.key === key)
  const toggle = (it: PackItem) => setPack(inPack(it.key) ? pack.filter((x) => x.key !== it.key) : [...pack, it])
  /** 같은 키의 항목을 새 내용으로 바꾸거나(자리 유지) 없으면 끝에 추가 */
  const upsert = (it: PackItem) => setPack(inPack(it.key) ? pack.map((x) => (x.key === it.key ? it : x)) : [...pack, it])

  const match = (r: PromoRecord) => !q || [r.title, r.org, r.place, r.detail, r.year].some((v) => (v ?? '').includes(q))

  function toggleRow(section: string, rows: PromoRecord[], r: PromoRecord) {
    const key = `sec:${p!.key}:${section}`
    const ex = inPack(key)
    const ids = new Set(ex && ex.kind === 'sec' ? ex.rowIds : [])
    if (ids.has(r.id)) ids.delete(r.id); else ids.add(r.id)
    if (ids.size === 0) { setPack(pack.filter((x) => x.key !== key)); return }
    upsert(secItem(p, section, rows.filter((x) => ids.has(x.id))))
  }
  function toggleAll(section: string, rows: PromoRecord[]) {
    const key = `sec:${p!.key}:${section}`
    const ex = inPack(key)
    if (ex && ex.kind === 'sec' && ex.rowIds.length === rows.length) setPack(pack.filter((x) => x.key !== key))
    else upsert(secItem(p, section, rows))
  }

  async function delRec(r: PromoRecord) {
    if (!window.confirm(`'${r.title}' 항목을 삭제하시겠습니까?`)) return
    const { error } = await supabase.from('promo_records').delete().eq('id', r.id)
    if (error) { alert(error.message); return }
    setPack(pack.filter((x) => !(x.kind === 'sec' && x.rowIds.includes(r.id))))
    recQ.reload()
  }
  async function delText(t: PromoText) {
    if (!window.confirm(`'${t.title}' 홍보글을 삭제하시겠습니까?`)) return
    const { error } = await supabase.from('promo_texts').delete().eq('id', t.id)
    if (error) { alert(error.message); return }
    setPack(pack.filter((x) => x.key !== `text:${t.id}`))
    txtQ.reload()
  }
  async function copy(s: string) {
    try { await navigator.clipboard.writeText(s); alert('복사되었습니다.') } catch { alert('복사하지 못했습니다.') }
  }

  const introSel = p ? inPack(`intro:${p.key}`) : undefined
  const withContact = !!(introSel && introSel.kind === 'intro' && introSel.withContact)

  return (
    <div className="pk-wrap">
      <ErrorBanner error={profQ.error ?? recQ.error} table="promo_profiles / promo_records (SQL 50번 실행 필요)" />
      <div className="pk-tabs" role="tablist">
        {profiles.map((x) => (
          <button key={x.key} role="tab" aria-selected={x.key === p?.key} className={x.key === p?.key ? 'on' : ''} onClick={() => setCur(x.key)}>{x.name}</button>
        ))}
        <label className="search r" style={{ marginLeft: 'auto' }}>
          <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
          <input placeholder="이력 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {p && (
        <>
          <div className="pk-hero">
            <div className="pk-av">{p.name.slice(0, 1)}</div>
            <div className="pk-hero-t">
              <h2>{p.name}</h2>
              {p.role && <div className="pk-role">{p.role}</div>}
              {p.genre && <span className="pk-tg">세부장르 {p.genre}</span>}
              {p.kind === 'person' && isAdmin && priv && (
                <div className="pk-priv">
                  {[priv.phone, priv.email, priv.birth && `생년월일 ${priv.birth}`].filter(Boolean).join(' · ')}
                  <span> · 관리자에게만 보입니다</span>
                </div>
              )}
            </div>
            {p.kind === 'person' && (
              <div className="pk-hero-a">
                <label className={`pk-pick${introSel ? ' on' : ''}`}>
                  <input type="checkbox" checked={!!introSel} onChange={() => toggle(introItem(p, priv, false))} />
                  <span>소개 담기</span>
                </label>
                {isAdmin && introSel && (
                  <label className="pk-pick sub">
                    <input type="checkbox" checked={withContact} onChange={() => upsert(introItem(p, priv, !withContact))} />
                    <span>연락처 포함</span>
                  </label>
                )}
              </div>
            )}
          </div>

          {(texts.length > 0 || canManage) && p.kind === 'person' && (
            <section className="pk-card">
              <div className="pk-ch">
                <h3>홍보글 <small>문장만 골라 쓰기</small></h3>
                {canManage && <button className="btn txt" onClick={() => setEditText('new')}>＋ 홍보글</button>}
              </div>
              {texts.map((t) => {
                const sel = !!inPack(`text:${t.id}`)
                return (
                  <div key={t.id} className={`pk-txt${sel ? ' sel' : ''}`}>
                    <label className="pk-cb"><input type="checkbox" checked={sel} onChange={() => toggle(textItem(p, t))} /></label>
                    <div className="pk-txt-b">
                      <div className="pk-txt-h"><b>{t.title}</b>{t.starred && <span className="pk-star">★ 대표</span>}</div>
                      <p>{t.body}</p>
                    </div>
                    <div className="pk-txt-a">
                      <button onClick={() => copy(t.body)} title="복사">복사</button>
                      {canManage && <button onClick={() => setEditText(t)}>수정</button>}
                      {canManage && <button onClick={() => delText(t)}>삭제</button>}
                    </div>
                  </div>
                )
              })}
            </section>
          )}

          {secKeys.length === 0 && (
            <div className="pk-card pk-note">{p.name}의 사진·파일은 위 <b>파일</b> 탭에서 올리면 여기에도 나타납니다.</div>
          )}

          {secKeys.map((sk) => {
            const def = secDef(sk)
            const all = recs.filter((r) => r.profile_key === p.key && r.section === sk)
            const shown = all.filter(match)
            if (!all.length && !canManage) return null
            const sel = inPack(`sec:${p.key}:${sk}`)
            const selIds = new Set(sel && sel.kind === 'sec' ? sel.rowIds : [])
            const allOn = all.length > 0 && selIds.size === all.length
            const open = openSec[sk] ?? (!!q || all.length <= 12)
            return (
              <section className="pk-card" key={sk}>
                <div className="pk-ch">
                  <label className="pk-cb"><input type="checkbox" checked={allOn} ref={(el) => { if (el) el.indeterminate = !allOn && selIds.size > 0 }} onChange={() => toggleAll(sk, all)} disabled={!all.length} /></label>
                  <button className="pk-sh" onClick={() => setOpenSec({ ...openSec, [sk]: !open })} aria-expanded={open}>
                    <h3>{def.t} <small>{q && shown.length !== all.length ? `${shown.length} / ${all.length}` : all.length}건{selIds.size ? ` · ${selIds.size} 담김` : ''}</small></h3>
                    <span>{open ? '접기 ▾' : '펼치기 ▸'}</span>
                  </button>
                  {canManage && <button className="btn txt" onClick={() => setEditRec({ rec: null, section: sk })}>＋ 추가</button>}
                </div>
                {open && (
                  <div className="pk-rows">
                    {shown.map((r) => {
                      const on = selIds.has(r.id)
                      const meta = [def.k === 'work' ? (r.place ? `${r.place}${/^[\d.*\s]+$/.test(r.place) ? 'cm' : ''}` : null) : null,
                        def.k === 'work' ? r.org : def.k === 'cert' || def.k === 'edu' || def.k === 'award' ? [r.org, r.detail].filter(Boolean).join(' · ') : null,
                        def.k === 'exhibit' ? [r.org, r.place].filter(Boolean).join(' · ') : null,
                        def.k === 'lecture' ? [r.detail, r.org, r.place].filter(Boolean).join(' · ') : null,
                        def.k.startsWith('lab_') ? r.place : null].filter(Boolean).join(' · ')
                      return (
                        <div key={r.id} className={`pk-rec${on ? ' sel' : ''}`}>
                          <label className="pk-cb"><input type="checkbox" checked={on} onChange={() => toggleRow(sk, all, r)} /></label>
                          <span className="pk-yr">{r.year ?? ''}</span>
                          <div className="pk-rt">
                            <div>{r.link ? <a href={r.link} target="_blank" rel="noreferrer">{r.title}</a> : r.title}
                              {recFiles(r).length > 0 && (
                                <button className="pk-clip" onClick={() => setOpenFiles({ ...openFiles, [r.id]: !openFiles[r.id] })} title="첨부파일">📎 {recFiles(r).length}</button>
                              )}
                            </div>
                            {meta && <div className="pk-meta">{meta}</div>}
                            {def.k === 'work' && r.detail && <div className="pk-det">{r.detail}</div>}
                            {openFiles[r.id] && fileList(recFiles(r))}
                          </div>
                          {canManage && (
                            <span className="pk-ra">
                              <button title="수정" onClick={() => setEditRec({ rec: r, section: sk })}>✎</button>
                              <button title="삭제" onClick={() => delRec(r)}>✕</button>
                            </span>
                          )}
                        </div>
                      )
                    })}
                    {shown.length === 0 && <div className="pk-empty">{all.length ? '검색 결과가 없습니다.' : '아직 없습니다.'}</div>}
                  </div>
                )}
              </section>
            )
          })}
          {looseFiles.length > 0 && (
            <section className="pk-card">
              <div className="pk-ch"><h3>자료 파일 <small>{looseFiles.length}개 · 프로필·약력·사진 등</small></h3></div>
              {Array.from(new Set(looseFiles.map((d) => filesBy.path(d.folder_id).join(' / ')))).sort().map((g) => (
                <div key={g}>
                  <div className="pk-fg">{g || '(루트)'}</div>
                  {fileList(looseFiles.filter((d) => filesBy.path(d.folder_id).join(' / ') === g))}
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {editRec && p && (
        <RecordModal
          profileKey={p.key} section={editRec.section} rec={editRec.rec}
          nextSort={Math.max(-1, ...recs.filter((r) => r.profile_key === p.key && r.section === editRec.section).map((r) => r.sort)) + 1}
          onClose={() => setEditRec(null)}
          onSaved={() => { setEditRec(null); recQ.reload() }}
        />
      )}
      {editText && p && (
        <TextModal
          profileKey={p.key} item={editText === 'new' ? null : editText} nextSort={texts.length}
          onClose={() => setEditText(null)}
          onSaved={() => { setEditText(null); txtQ.reload() }}
        />
      )}
    </div>
  )
}

function RecordModal({ profileKey, section, rec, nextSort, onClose, onSaved }: {
  profileKey: string; section: string; rec: PromoRecord | null; nextSort: number; onClose: () => void; onSaved: () => void
}) {
  const def = secDef(section)
  const [f, setF] = useState({ year: rec?.year ?? '', title: rec?.title ?? '', org: rec?.org ?? '', place: rec?.place ?? '', detail: rec?.detail ?? '', link: rec?.link ?? '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v }))
  async function save() {
    if (!f.title.trim()) { setErr('이름(제목)을 입력하세요.'); return }
    setBusy(true); setErr(null)
    const row = { year: f.year.trim() || null, title: f.title.trim(), org: f.org.trim() || null, place: f.place.trim() || null, detail: f.detail.trim() || null, link: f.link.trim() || null }
    const { error } = rec
      ? await supabase.from('promo_records').update(row).eq('id', rec.id)
      : await supabase.from('promo_records').insert({ ...row, profile_key: profileKey, section, sort: nextSort, seeded: false })
    setBusy(false)
    if (error) { setErr(error.message); return }
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="mh"><div><div className="eyebrow">{def.t}</div><h3>{rec ? '항목 수정' : '항목 추가'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb">
          <div style={{ display: 'flex', gap: 10 }}>
            {def.yearL && <div className="mfield" style={{ width: 130 }}><label>{def.yearL}</label><input className="ctl" value={f.year} onChange={(e) => set('year', e.target.value)} placeholder="2024 또는 2024.05" /></div>}
            <div className="mfield" style={{ flex: 1 }}><label>이름(제목)</label><input className="ctl" value={f.title} onChange={(e) => set('title', e.target.value)} autoFocus /></div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {def.orgL && <div className="mfield" style={{ flex: 1 }}><label>{def.orgL}</label><input className="ctl" value={f.org} onChange={(e) => set('org', e.target.value)} /></div>}
            {def.placeL && <div className="mfield" style={{ flex: 1 }}><label>{def.placeL}</label><input className="ctl" value={f.place} onChange={(e) => set('place', e.target.value)} /></div>}
          </div>
          {def.detailL && <div className="mfield"><label>{def.detailL}</label>
            {section === 'work'
              ? <textarea className="ctl" rows={5} value={f.detail} onChange={(e) => set('detail', e.target.value)} style={{ resize: 'vertical' }} />
              : <input className="ctl" value={f.detail} onChange={(e) => set('detail', e.target.value)} />}
          </div>}
          {(section === 'paper' || section === 'book') && <div className="mfield"><label>링크</label><input className="ctl" value={f.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" /></div>}
          {err && <div className="login-alert err" style={{ margin: '8px 0 0' }}>{err}</div>}
        </div>
        <div className="mf">
          <button className="btn sec" onClick={onClose} disabled={busy}>취소</button>
          <button className="btn pri" onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</button>
        </div>
      </div>
    </div>
  )
}

function TextModal({ profileKey, item, nextSort, onClose, onSaved }: {
  profileKey: string; item: PromoText | null; nextSort: number; onClose: () => void; onSaved: () => void
}) {
  const [title, setTitle] = useState(item?.title ?? '')
  const [body, setBody] = useState(item?.body ?? '')
  const [star, setStar] = useState(item?.starred ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const len = useMemo(() => body.length, [body])
  async function save() {
    if (!title.trim() || !body.trim()) { setErr('제목과 내용을 입력하세요.'); return }
    setBusy(true); setErr(null)
    const row = { title: title.trim(), body: body.trim(), starred: star }
    const { error } = item
      ? await supabase.from('promo_texts').update(row).eq('id', item.id)
      : await supabase.from('promo_texts').insert({ ...row, profile_key: profileKey, sort: nextSort, seeded: false })
    setBusy(false)
    if (error) { setErr(error.message); return }
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 620 }}>
        <div className="mh"><div><div className="eyebrow">홍보글</div><h3>{item ? '홍보글 수정' : '새 홍보글'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb">
          <div className="mfield"><label>제목 (예: 보존 / 계승 / 교육)</label><input className="ctl" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></div>
          <div className="mfield"><label>내용 <small style={{ color: 'var(--muted)' }}>{len}자</small></label><textarea className="ctl" rows={9} value={body} onChange={(e) => setBody(e.target.value)} style={{ resize: 'vertical' }} /></div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={star} onChange={(e) => setStar(e.target.checked)} /> 대표 홍보글(★)</label>
          {err && <div className="login-alert err" style={{ margin: '8px 0 0' }}>{err}</div>}
        </div>
        <div className="mf">
          <button className="btn sec" onClick={onClose} disabled={busy}>취소</button>
          <button className="btn pri" onClick={save} disabled={busy}>{busy ? '저장 중…' : '저장'}</button>
        </div>
      </div>
    </div>
  )
}
