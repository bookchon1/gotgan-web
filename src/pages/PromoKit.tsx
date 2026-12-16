import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { shrinkImage } from '../lib/imageShrink'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { ErrorBanner } from '../components/States'
import {
  profileSections, secDef, sortRecs, LINK_SECTIONS, CHIP_SECTIONS, LONGTEXT_SECTIONS, introItem, secItem, textItem, docItem, isImage,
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

/** 카메라·메신저가 붙인 의미 없는 파일명인가 (IMG_0472, apreqmIRqWo_l, img_xl, KakaoTalk_… 등) */
const junkName = (n: string) => {
  const b = n.replace(/\.[^.]+$/, '').replace(/^\d{1,3}[_\-\s]+/, '')
  return /^(_*MG|IMG|DSC|DSCF|PXL|KakaoTalk|MyPhoto|apreq|img_|image|이미지|screenshot|스크린샷|사진\s*\d*$)/i.test(b) || /^[\d\-_ ]+$/.test(b) || /^[A-Za-z0-9_\-]{8,}$/.test(b)
}
const numKey = (n: string | null) => { const m = (n ?? '').match(/^(\d+)/); return m ? parseInt(m[1], 10) : 1e9 }
const natural = (a: FileRow, b: FileRow) => numKey(a.file_name) - numKey(b.file_name) || (a.file_name ?? '').localeCompare(b.file_name ?? '', 'ko', { numeric: true })

/** 화면에 들어올 때 임시 주소를 받아 사진을 보여 주는 작은 그림 */
function Thumb({ path, alt }: { path: string; alt: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let live = true
    const io = new IntersectionObserver((ents) => {
      if (!ents.some((e) => e.isIntersecting)) return
      io.disconnect()
      void supabase.storage.from('documents').createSignedUrl(path, 3600).then(({ data }) => { if (live && data) setUrl(data.signedUrl) })
    }, { rootMargin: '300px' })
    io.observe(el)
    return () => { live = false; io.disconnect() }
  }, [path])
  return <div className="pk-img" ref={ref}>{url ? <img src={url} alt={alt} loading="lazy" decoding="async" /> : <span>…</span>}</div>
}

/** 홍보 부서자료 — 프로필·홍보글·이력. 체크해서 선택 */
const sv = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const IcoEdit = () => <svg {...sv}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
const IcoDel = () => <svg {...sv}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
const IcoCopy = () => <svg {...sv}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>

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
  const [editProf, setEditProf] = useState<PromoProfile | 'new' | null>(null)
  const [upMsg, setUpMsg] = useState<string | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!menu) return
    const h = () => setMenu(false)
    window.addEventListener('click', h)
    return () => window.removeEventListener('click', h)
  }, [menu])

  const profQ = useQuery<PromoProfile[]>(async () => await supabase.from('promo_profiles').select('*').order('sort'), [])
  const recQ = useQuery<PromoRecord[]>(async () => { const r = await supabase.from('promo_records').select('*').order('sort').limit(2000); return { ...r, data: r.data ? sortRecs(r.data as PromoRecord[]) : r.data } }, [])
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
  const secKeys = p ? profileSections(p) : []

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
  // 분류를 고를 때 함께 선택되는 첨부 — 학력의 학위증명서 등은 제외(필요하면 📎 에서 직접 체크)
  const autoFiles = (r: PromoRecord) => (r.section === 'edu' ? [] : recFiles(r))
  const claimed = useMemo(() => {
    const t = new Set(recs.filter((r) => r.profile_key === p?.key).map((r) => normName(r.title)))
    return t
  }, [recs, p])
  const looseFiles = filesBy.mine.filter((d) => { const own = folders.find((f) => f.id === d.folder_id)?.name; return !(own && claimed.has(normName(own))) })
  // 사진 이름 통일: '사진' 폴더는 모두 '사진 01…', 그 밖의 폴더는 의미 없는 이름(IMG_0472 등)만 '폴더명 01…'
  const labels = useMemo(() => {
    const byId = new Map(folders.map((f) => [f.id, f.name]))
    const m = new Map<string, string>()
    const groups = new Map<string, FileRow[]>()
    for (const d of filesBy.mine) { if (isImage(d.file_name)) groups.set(d.folder_id ?? '', [...(groups.get(d.folder_id ?? '') ?? []), d]) }
    const rx = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    for (const [fid, list] of groups) {
      const fname = byId.get(fid) ?? '사진'
      const all = normName(fname) === normName('사진')
      const re = new RegExp(`^${rx(fname)} (\\d+)$`)
      const pad = (n: number) => String(n).padStart(2, '0')
      // 이미 '사진 07'처럼 정리된 것은 그대로 두고, 새로 올린 것만 다음 번호부터 붙인다
      const done = list.filter((d) => re.test(d.title.trim()))
      let n = Math.max(0, ...done.map((d) => Number(d.title.trim().match(re)![1])))
      done.forEach((d) => m.set(d.id, d.title.trim()))
      list.filter((d) => !re.test(d.title.trim()) && (all || junkName(d.file_name ?? d.title))).sort(natural).forEach((d) => m.set(d.id, `${fname} ${pad(++n)}`))
    }
    return m
  }, [filesBy, folders])
  const label = (d: FileRow) => labels.get(d.id) ?? (d.file_name ?? d.title)
  const toItem = (d: FileRow) => {
    const l = labels.get(d.id)
    const ext = (d.file_name ?? '').match(/\.[^.]+$/)?.[0] ?? ''
    return docItem({ id: d.id, title: l ?? d.title, file_path: d.file_path, file_name: l ? `${l}${ext}` : d.file_name, body: null }, folders.find((f) => f.id === d.folder_id)?.name)
  }
  const extOf = (d: FileRow) => (d.file_name ?? '').match(/\.[^.]+$/)?.[0] ?? ''
  const tidy = filesBy.mine.filter((d) => { const l = labels.get(d.id); return !!l && (d.title !== l || d.file_name !== `${l}${extOf(d)}`) })
  async function tidyNames() {
    const ex = tidy.slice(0, 3).map((d) => `${d.file_name ?? d.title}  →  ${labels.get(d.id)}${extOf(d)}`).join('\n')
    if (!window.confirm(`사진 ${tidy.length}장의 이름을 '폴더이름 01, 02…' 형태로 통일합니다.\n\n${ex}${tidy.length > 3 ? '\n…' : ''}\n\n부서자료의 파일 목록에도 같은 이름으로 보이며, 원래 파일명은 남지 않습니다. 계속할까요?`)) return
    let fail = 0
    for (let i = 0; i < tidy.length; i++) {
      setUpMsg(`이름 정리 중… ${i + 1} / ${tidy.length}`)
      const d = tidy[i]; const l = labels.get(d.id)!
      const { error } = await supabase.from('documents').update({ title: l, file_name: `${l}${extOf(d)}`, updated_at: new Date().toISOString() }).eq('id', d.id)
      if (error) fail++
    }
    setUpMsg(null); fileQ.reload()
    if (fail) alert(`${fail}장은 이름을 바꾸지 못했습니다. 권한을 확인해 주세요.`)
  }
  const toggleFile = (d: FileRow) => toggle(toItem(d))
  const setAllFiles = (list: FileRow[], on: boolean) => {
    const ids = new Set(list.map((d) => `doc:${d.id}`))
    const rest = pack.filter((x) => !ids.has(x.key))
    setPack(on ? [...rest, ...list.map(toItem)] : rest)
  }
  /** 프로필 폴더 아래 경로(예: ['사진'])의 폴더 id 를 돌려준다. 없으면 만든다 (프로필 이름 폴더도 포함) */
  async function ensurePath(names: string[]): Promise<string> {
    const { data } = await supabase.from('document_folders').select('id,name,parent_id,sort').eq('dept_key', 'promotion')
    const all = (data ?? []) as (FolderRow & { sort: number })[]
    let parent: string | null = null
    for (const nm of [p!.name, ...names]) {
      const hit = all.find((f) => (f.parent_id ?? null) === parent && normName(f.name) === normName(nm))
      if (hit) { parent = hit.id; continue }
      const sort = Math.max(0, ...all.filter((f) => (f.parent_id ?? null) === parent).map((f) => f.sort ?? 0)) + 1
      const res = await supabase.from('document_folders')
        .insert({ name: nm, sort, dept_key: 'promotion', created_by: me?.id ?? null, ...(parent ? { parent_id: parent } : {}) }).select('id,name,parent_id,sort').single()
      const ins = res.data as (FolderRow & { sort: number }) | null
      if (res.error || !ins) throw res.error ?? new Error('폴더를 만들지 못했습니다.')
      all.push(ins)
      parent = ins.id
    }
    return parent as string
  }
  /** names: 올릴 폴더 경로. null 이면 사진은 '사진' 폴더, 나머지는 프로필 폴더로 자동 분류. 사진은 올리는 즉시 '사진 01…' 이름을 붙인다 */
  async function uploadTo(names: string[] | null, picked: FileList | File[] | null) {
    const list = Array.from(picked ?? [])
    if (!list.length || !me) return
    const groups = new Map<string, { names: string[]; files: File[] }>()
    for (const f of list) {
      const nm = names ?? (isImage(f.name) ? ['사진'] : [])
      const k = nm.join('/')
      groups.set(k, { names: nm, files: [...(groups.get(k)?.files ?? []), f] })
    }
    const fails: string[] = []
    let i = 0
    try {
      for (const g of groups.values()) {
        const fid = await ensurePath(g.names)
        const fname = g.names[g.names.length - 1] ?? '사진'
        const rx = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const re = new RegExp(`^${rx(fname)} (\\d+)$`)
        const { data: ex } = await supabase.from('documents').select('title').eq('folder_id', fid)
        let n = Math.max(0, ...((ex ?? []) as { title: string }[]).map((d) => Number(d.title.trim().match(re)?.[1] ?? 0)))
        const all = normName(fname) === normName('사진')
        for (const f of g.files.slice().sort((a, b) => numKey(a.name) - numKey(b.name) || a.name.localeCompare(b.name, 'ko', { numeric: true }))) {
          i++
          setUpMsg(`올리는 중… ${i} / ${list.length}`)
          try {
            const ext = (f.name.match(/\.([A-Za-z0-9]{1,8})$/)?.[1] ?? 'bin').toLowerCase()
            const img = isImage(f.name) && (all || junkName(f.name))
            const title = img ? `${fname} ${String(++n).padStart(2, '0')}` : f.name.replace(/\.[^./]+$/, '') || f.name
            const fileName = img ? `${title}.${ext}` : f.name
            const { data, error } = await supabase.from('documents')
              .insert({ title, share_scope: '전사', dept_key: 'promotion', folder_id: fid, owner_id: me.id, updated_at: new Date().toISOString() }).select('id').single()
            if (error || !data) throw error ?? new Error('등록 실패')
            const path = `${data.id}/${Date.now()}_${i}.${ext}`
            const upFile = await shrinkImage(f) // 큰 사진은 화면·인쇄용 크기로 줄여서 저장
            const { error: upErr } = await supabase.storage.from('documents').upload(path, upFile, { upsert: true, contentType: upFile.type || undefined })
            if (upErr) { await supabase.from('documents').delete().eq('id', data.id); throw upErr }
            const { error: pErr } = await supabase.from('documents').update({ file_path: path, file_name: fileName, file_size: upFile.size }).eq('id', data.id)
            if (pErr) throw pErr
          } catch (e) { fails.push(`${f.name} (${e instanceof Error ? e.message : '실패'})`) }
        }
      }
    } catch (e) { fails.push(e instanceof Error ? e.message : '실패했습니다.') }
    setUpMsg(null)
    folderQ.reload(); fileQ.reload()
    if (fails.length) alert(`올리지 못한 파일 ${fails.length}개\n${fails.slice(0, 6).join('\n')}${fails.length > 6 ? '\n…' : ''}\n\n(50MB를 넘는 파일은 올라가지 않을 수 있습니다.)`)
  }
  async function delFile(d: FileRow) {
    if (!window.confirm(`'${label(d)}' 파일을 삭제하시겠습니까?\n(곳간에서 완전히 지워지며 되돌릴 수 없습니다.)`)) return
    if (d.file_path) await supabase.storage.from('documents').remove([d.file_path])
    const { error } = await supabase.from('documents').delete().eq('id', d.id)
    if (error) { alert(error.message); return }
    setPack(pack.filter((x) => x.key !== `doc:${d.id}`))
    fileQ.reload()
  }
  const addBtn = (names: string[] | null) => canManage && (
    <label className="btn txt pk-add pk-plus" title="여러 개를 한꺼번에 고를 수 있습니다">
      + 추가
      <input type="file" multiple hidden onChange={(e) => { void uploadTo(names, e.target.files); e.target.value = '' }} />
    </label>
  )
  const fileList = (list: FileRow[], target?: string[], bare = false) => {
    const imgs = list.filter((d) => isImage(d.file_name)).sort(natural)
    const others = list.filter((d) => !isImage(d.file_name))
    const nSel = list.filter((d) => inPack(`doc:${d.id}`)).length
    return (
      <div className="pk-files">
        {!bare && <div className="pk-fbar">
          {list.length > 1 && (
            <label className="pk-all"><input type="checkbox" checked={nSel === list.length} ref={(el) => { if (el) el.indeterminate = nSel > 0 && nSel < list.length }} onChange={(e) => setAllFiles(list, e.target.checked)} /> 전체 선택 <small>({nSel}/{list.length})</small></label>
          )}
          {target && addBtn(target)}
        </div>}
        {imgs.length > 0 && (
          <div className="pk-grid">
            {imgs.map((d) => (
              <div key={d.id} className={`pk-th${inPack(`doc:${d.id}`) ? ' on' : ''}`}>
                <label className="pk-thcb"><input type="checkbox" checked={!!inPack(`doc:${d.id}`)} onChange={() => toggleFile(d)} /></label>
                {canManage && <button className="pk-thx" title="삭제" onClick={() => delFile(d)}>✕</button>}
                <button className="pk-thb" onClick={() => openFile(d.file_path)} title={`${d.file_name ?? ''} · ${fmtSize(d.file_size)} — 크게 보기`}>
                  {d.file_path ? <Thumb path={d.file_path} alt={label(d)} /> : null}
                </button>
                <div className="pk-thn">{label(d)}</div>
              </div>
            ))}
          </div>
        )}
        {others.map((d) => (
          <div key={d.id} className="pk-file">
            <label className="pk-cb"><input type="checkbox" checked={!!inPack(`doc:${d.id}`)} onChange={() => toggleFile(d)} /></label>
            <button className="pk-fn" onClick={() => openFile(d.file_path)} title="열기">{d.file_name ?? d.title}</button>
            <span className="pk-fs">{fmtSize(d.file_size)}</span>
            {canManage && <button className="pk-fx" title="삭제" onClick={() => delFile(d)}>✕</button>}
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

  const putItem = (arr: PackItem[], it: PackItem) => (arr.some((x) => x.key === it.key) ? arr.map((x) => (x.key === it.key ? it : x)) : [...arr, it])
  const addFiles = (arr: PackItem[], list: FileRow[]) => {
    const have = new Set(arr.map((x) => x.key))
    return [...arr, ...list.filter((d) => !have.has(`doc:${d.id}`)).map(toItem)]
  }
  const dropFiles = (arr: PackItem[], list: FileRow[]) => { const ids = new Set(list.map((d) => `doc:${d.id}`)); return arr.filter((x) => !ids.has(x.key)) }

  /** 이력 항목을 체크하면 그 항목에 붙은 파일(📎)도 함께 선택되고, 해제하면 함께 빠진다 */
  function toggleRow(section: string, rows: PromoRecord[], r: PromoRecord) {
    const key = `sec:${p!.key}:${section}`
    const ex = inPack(key)
    const ids = new Set(ex && ex.kind === 'sec' ? ex.rowIds : [])
    const adding = !ids.has(r.id)
    if (adding) ids.add(r.id); else ids.delete(r.id)
    let next = ids.size === 0 ? pack.filter((x) => x.key !== key) : putItem(pack, secItem(p, section, rows.filter((x) => ids.has(x.id))))
    if (adding) next = addFiles(next, autoFiles(r))
    else {
      const keep = new Set(rows.filter((x) => ids.has(x.id)).flatMap((x) => recFiles(x).map((f) => f.id)))
      next = dropFiles(next, recFiles(r).filter((f) => !keep.has(f.id)))
    }
    setPack(next)
  }
  function toggleAll(section: string, rows: PromoRecord[]) {
    const key = `sec:${p!.key}:${section}`
    const ex = inPack(key)
    const files = rows.flatMap(autoFiles)
    if (ex && ex.kind === 'sec' && ex.rowIds.length === rows.length) setPack(dropFiles(pack.filter((x) => x.key !== key), files))
    else setPack(addFiles(putItem(pack, secItem(p, section, rows)), files))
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
  async function delProfile(x: PromoProfile) {
    const n = recs.filter((r) => r.profile_key === x.key).length
    if (!window.confirm(`'${x.name}' 프로필을 삭제하시겠습니까?\n이력 ${n}건과 홍보글도 함께 지워지며 되돌릴 수 없습니다.\n(「파일」 탭의 사진·문서 파일은 그대로 남습니다.)`)) return
    const { error } = await supabase.from('promo_profiles').delete().eq('key', x.key)
    if (error) { alert(error.message); return }
    setPack(pack.filter((i) => !i.key.includes(`:${x.key}:`) && i.key !== `intro:${x.key}` && !(i.kind === 'text' && texts.some((t) => i.key === `text:${t.id}`))))
    setCur(profiles.find((y) => y.key !== x.key)?.key ?? 'kdr')
    profQ.reload(); recQ.reload(); txtQ.reload()
  }
  async function copy(s: string) {
    try { await navigator.clipboard.writeText(s); alert('복사되었습니다.') } catch { alert('복사하지 못했습니다.') }
  }

  // 펼침(기본은 모두 접힘, 검색 중에는 펼침)
  const isOpen = (k: string) => openSec[k] ?? !!q
  const groups = Array.from(new Set(looseFiles.map((d) => filesBy.path(d.folder_id).join(' / ')))).sort()
  const gKey = (g: string) => `f:${g}`
  const allKeys = ['text', ...secKeys, ...(groups.length ? groups.map(gKey) : ['files'])]
  const allOpen = allKeys.every(isOpen)
  const setAllOpen = (v: boolean) => setOpenSec(Object.fromEntries(allKeys.map((k) => [k, v])))
  // 프로필 전체 선택: 소개 + 홍보글 + 모든 이력(첨부 포함) + 자료 파일
  const secRowsOf = (sk: string) => recs.filter((r) => r.profile_key === p?.key && r.section === sk)
  const textSelN = texts.filter((t) => inPack(`text:${t.id}`)).length
  const everything = !!p && (p.kind !== 'person' || !!inPack(`intro:${p.key}`)) && textSelN === texts.length && looseFiles.every((d) => !!inPack(`doc:${d.id}`)) &&
    secKeys.every((sk) => { const rows = secRowsOf(sk); const it = inPack(`sec:${p.key}:${sk}`); return !rows.length || (it?.kind === 'sec' && it.rowIds.length === rows.length) })
  const anySelected = !!p && (looseFiles.some((d) => !!inPack(`doc:${d.id}`)) || textSelN > 0 || !!inPack(`intro:${p.key}`) || secKeys.some((sk) => !!inPack(`sec:${p.key}:${sk}`)))
  function toggleEverything() {
    if (!p) return
    const secs = secKeys.map((sk) => [sk, secRowsOf(sk)] as const).filter(([, r]) => r.length)
    const files = secs.flatMap(([, r]) => r.flatMap(autoFiles))
    if (everything) {
      const drop = new Set([`intro:${p.key}`, ...texts.map((t) => `text:${t.id}`), ...secKeys.map((sk) => `sec:${p.key}:${sk}`)])
      setPack(dropFiles(pack.filter((x) => !drop.has(x.key)), [...files, ...looseFiles]))
      return
    }
    let next = pack
    if (p.kind === 'person' && !inPack(`intro:${p.key}`)) next = putItem(next, introItem(p, priv, false))
    for (const t of texts) if (!next.some((x) => x.key === `text:${t.id}`)) next = [...next, textItem(p, t)]
    for (const [sk, rows] of secs) next = putItem(next, secItem(p, sk, rows))
    setPack(addFiles(next, [...files, ...looseFiles]))
  }
  function toggleTexts() {
    if (!p) return
    const ids = new Set(texts.map((t) => `text:${t.id}`))
    if (textSelN === texts.length) setPack(pack.filter((x) => !ids.has(x.key)))
    else setPack([...pack, ...texts.filter((t) => !inPack(`text:${t.id}`)).map((t) => textItem(p, t))])
  }
  const introSel = p ? inPack(`intro:${p.key}`) : undefined
  const withContact = !!(introSel && introSel.kind === 'intro' && introSel.withContact)
  const showContact = !!(p && p.kind === 'person' && isAdmin && priv && (priv.phone || priv.email || priv.birth))

  return (
    <div className="pk-wrap">
      <ErrorBanner error={profQ.error ?? recQ.error} table="promo_profiles / promo_records (SQL 50번 실행 필요)" />
      <div className="pk-tabs" role="tablist">
        {profiles.map((x) => (
          <button key={x.key} role="tab" aria-selected={x.key === p?.key} className={x.key === p?.key ? 'on' : ''} onClick={() => setCur(x.key)}>{x.name}</button>
        ))}
        {canManage && <button className="pk-tabadd pk-plus" onClick={() => setEditProf('new')} title="프로필 추가">+ 추가</button>}
        <label className="search r" style={{ marginLeft: 'auto' }}>
          <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
          <input placeholder="이력 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {p && (
        <>
          <div className={`pk-hero${showContact ? '' : ' nc'}`}>
            <div className="pk-av">{p.name.slice(0, 1)}</div>
            <div className="pk-hero-t">
              <h2>{p.name}</h2>
              {p.role && <div className="pk-role">{p.role}</div>}
              {p.genre && <span className="pk-tg">{p.genre}</span>}
            </div>
            <div className="pk-hero-a">
              <div className="pk-hero-r">
                {p.kind === 'person' && (
                  <label className="pk-sw" title="이 사람의 소개(이름·직함·장르)를 인쇄물에 넣습니다">
                    <input type="checkbox" checked={!!introSel} onChange={() => toggle(introItem(p, priv, false))} />
                    <i aria-hidden="true" />
                    <span>소개 포함</span>
                  </label>
                )}
                {canManage && (
                  <div className="pk-hero-m">
                    <button className="pk-more" aria-label="프로필 메뉴" onClick={() => setMenu(!menu)}>⋯</button>
                    {menu && (
                      <div className="pk-pop" role="menu">
                        <button onClick={() => setEditProf(p)}>수정</button>
                        {isAdmin && <button className="del" onClick={() => delProfile(p)}>삭제</button>}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {p.kind === 'person' && isAdmin && introSel && (
                <label className="pk-sub">
                  <input type="checkbox" checked={withContact} onChange={() => upsert(introItem(p, priv, !withContact))} />
                  <span>연락처도 포함</span>
                </label>
              )}
            </div>
            {showContact && priv && (
              <div className="pk-contact">
                {priv.phone && <span className="it"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>{priv.phone}</span>}
                {priv.email && <span className="it"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>{priv.email}</span>}
                {priv.birth && <span className="it"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 10h18M8 2v4M16 2v4" /></svg>{priv.birth}</span>}
                <span className="lk"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>관리자에게만 보임</span>
              </div>
            )}
          </div>

          <div className="pk-tools">
            <button className="pk-tb" onClick={toggleEverything} disabled={!p}>{everything ? '전체 선택 해제' : '전체 선택'}</button>
            <button className="pk-tb" onClick={() => setAllOpen(!allOpen)}>{allOpen ? '모두 접기' : '모두 펼치기'}</button>
            <span className="pk-tn">{anySelected ? '소개·홍보글·이력·자료 파일을 모두 고릅니다' : '소개·홍보글·이력·자료 파일을 한 번에 고를 수 있어요'}</span>
          </div>

          {(texts.length > 0 || canManage) && p.kind === 'person' && (
            <section className="pk-card">
              <div className="pk-ch">
                <label className="pk-cb"><input type="checkbox" checked={texts.length > 0 && textSelN === texts.length} ref={(el) => { if (el) el.indeterminate = textSelN > 0 && textSelN < texts.length }} onChange={toggleTexts} disabled={!texts.length} /></label>
                <button className="pk-sh" onClick={() => setOpenSec({ ...openSec, text: !isOpen('text') })} aria-expanded={isOpen('text')}>
                  <h3>홍보글 <small>{texts.length}건{textSelN ? ` · ${textSelN} 선택` : ''}</small></h3>
                  <span>{isOpen('text') ? '접기 ▾' : '펼치기 ▸'}</span>
                </button>
                {canManage && <button className="btn txt pk-plus" onClick={() => setEditText('new')}>+ 추가</button>}
              </div>
              {isOpen('text') && texts.map((t) => {
                const sel = !!inPack(`text:${t.id}`)
                return (
                  <div key={t.id} className={`pk-txt${sel ? ' sel' : ''}`}>
                    <label className="pk-cb"><input type="checkbox" checked={sel} onChange={() => toggle(textItem(p, t))} /></label>
                    <div className="pk-txt-b">
                      <div className="pk-txt-h"><b>{t.title}</b>{t.starred && <span className="pk-star">★ 대표</span>}</div>
                      <p>{t.body}</p>
                    </div>
                    <div className="pk-txt-a pk-ra">
                      <button onClick={() => copy(t.body)} title="글 복사" aria-label="글 복사"><IcoCopy /></button>
                      {canManage && <button onClick={() => setEditText(t)} title="수정" aria-label="수정"><IcoEdit /></button>}
                      {canManage && <button onClick={() => delText(t)} title="삭제" aria-label="삭제"><IcoDel /></button>}
                    </div>
                  </div>
                )
              })}
            </section>
          )}

          {secKeys.length === 0 && (
            <div className="pk-card pk-note">{p.name}의 사진·파일은 위 자료 파일 칸에서 올리거나, 부서자료의 <b>파일</b>에서 올리면 여기에도 나타납니다.</div>
          )}

          {secKeys.map((sk) => {
            const def = secDef(sk)
            const all = recs.filter((r) => r.profile_key === p.key && r.section === sk)
            const shown = all.filter(match)
            if (!all.length && !canManage) return null
            const sel = inPack(`sec:${p.key}:${sk}`)
            const selIds = new Set(sel && sel.kind === 'sec' ? sel.rowIds : [])
            const allOn = all.length > 0 && selIds.size === all.length
            const open = isOpen(sk)
            return (
              <section className="pk-card" key={sk}>
                <div className="pk-ch">
                  <label className="pk-cb"><input type="checkbox" checked={allOn} ref={(el) => { if (el) el.indeterminate = !allOn && selIds.size > 0 }} onChange={() => toggleAll(sk, all)} disabled={!all.length} /></label>
                  <button className="pk-sh" onClick={() => setOpenSec({ ...openSec, [sk]: !open })} aria-expanded={open}>
                    <h3>{def.t} <small>{q && shown.length !== all.length ? `${shown.length} / ${all.length}` : all.length}건{selIds.size ? ` · ${selIds.size} 선택` : ''}</small></h3>
                    <span>{open ? '접기 ▾' : '펼치기 ▸'}</span>
                  </button>
                  {canManage && <button className="btn txt pk-plus" onClick={() => setEditRec({ rec: null, section: sk })}>+ 추가</button>}
                </div>
                {open && (
                  <div className="pk-rows">
                    {shown.map((r) => {
                      const on = selIds.has(r.id)
                      const chip = CHIP_SECTIONS.includes(def.k) ? r.place : null
                      const meta = [def.k === 'work' ? (r.place ? `${r.place}${/^[\d.*\s]+$/.test(r.place) ? 'cm' : ''}` : null) : null,
                        def.k === 'work' ? r.org : def.k === 'cert' || def.k === 'edu' || def.k === 'award' || def.k === 'scert' ? [r.org, r.detail].filter(Boolean).join(' · ') : null,
                        def.k === 'exhibit' ? [r.org, r.place].filter(Boolean).join(' · ') : null,
                        def.k === 'lecture' ? [r.detail, r.org, r.place].filter(Boolean).join(' · ') : null,
                        def.k === 'media' ? r.org : null,
                        def.k === 'corp' ? r.detail : null,
                        def.k.startsWith('lab_') ? r.place : null].filter(Boolean).join(' · ')
                      const longDet = LONGTEXT_SECTIONS.includes(def.k) && !!r.detail
                      const ext = r.link && LINK_SECTIONS.includes(def.k) && !['paper', 'book'].includes(def.k)
                      return (
                        <div key={r.id} className={`pk-rec${on ? ' sel' : ''}`}>
                          <label className="pk-cb"><input type="checkbox" checked={on} onChange={() => toggleRow(sk, all, r)} /></label>
                          <span className="pk-yr">{r.year ?? ''}</span>
                          <div className="pk-rt">
                            <div>{chip && <span className="pk-chip">{chip}</span>}{r.link && !ext ? <a href={r.link} target="_blank" rel="noreferrer">{r.title}</a> : r.title}
                              {ext && <a className="pk-ext" href={r.link!} target="_blank" rel="noreferrer" title={r.link!}>열기 ↗</a>}
                              {(recFiles(r).length > 0 || canManage) && (
                                <button className="pk-clip" onClick={() => setOpenFiles({ ...openFiles, [r.id]: !(openFiles[r.id] ?? (def.k === 'work' && recFiles(r).length > 0)) })} title="첨부파일">📎 {recFiles(r).length || '＋'}</button>
                              )}
                            </div>
                            {meta && <div className="pk-meta">{meta}</div>}
                            {longDet && <div className="pk-det">{r.detail}</div>}
                            {def.k === 'video' && r.detail && <div className="pk-meta pk-nas">{r.detail}</div>}
                            {(openFiles[r.id] ?? (def.k === 'work' && recFiles(r).length > 0)) && fileList(recFiles(r), [r.title])}
                          </div>
                          {canManage && (
                            <span className="pk-ra">
                              <button title="수정" aria-label="수정" onClick={() => setEditRec({ rec: r, section: sk })}><IcoEdit /></button>
                              <button title="삭제" aria-label="삭제" onClick={() => delRec(r)}><IcoDel /></button>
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
          {groups.map((g) => {
            const list = looseFiles.filter((d) => filesBy.path(d.folder_id).join(' / ') === g)
            const on = list.filter((d) => inPack(`doc:${d.id}`)).length
            const target = g ? g.split(' / ') : null
            const open = isOpen(gKey(g))
            return (
              <section key={g} className={`pk-card${drag === g ? ' pk-drop' : ''}`}
                onDragOver={(e) => { if (canManage && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag(g) } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(null) }}
                onDrop={(e) => { if (!canManage) return; e.preventDefault(); setDrag(null); void uploadTo(target, e.dataTransfer.files) }}>
                <div className="pk-ch">
                  <label className="pk-cb"><input type="checkbox" checked={list.length > 0 && on === list.length} ref={(el) => { if (el) el.indeterminate = on > 0 && on < list.length }} onChange={() => setAllFiles(list, on !== list.length)} /></label>
                  <button className="pk-sh" onClick={() => setOpenSec({ ...openSec, [gKey(g)]: !open })} aria-expanded={open}>
                    <h3>{g || '자료 파일'} <small>{list.length}개{on ? ` · ${on} 선택` : ''}</small></h3>
                    <span>{open ? '접기 ▾' : '펼치기 ▸'}</span>
                  </button>
                  {canManage && g === groups[0] && tidy.length > 0 && <button className="btn txt pk-plus" onClick={tidyNames} title="이미 올린 사진 이름을 폴더이름 01, 02… 로 한 번에 정리 (부서자료에도 반영)">이름 정리 ({tidy.length})</button>}
                  {addBtn(target)}
                </div>
                {upMsg && g === groups[0] && <div className="pk-busy" style={{ margin: '4px 0' }}>{upMsg}</div>}
                {open && <div className="pk-rows">{fileList(list, target ?? undefined, true)}</div>}
              </section>
            )
          })}
          {groups.length === 0 && canManage && (
            <section className={`pk-card${drag === '' ? ' pk-drop' : ''}`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag('') } }}
              onDragLeave={() => setDrag(null)}
              onDrop={(e) => { e.preventDefault(); setDrag(null); void uploadTo(null, e.dataTransfer.files) }}>
              <div className="pk-ch">
                <h3>자료 파일 <small>0개 · 프로필·약력·사진 등</small></h3>
                {addBtn(null)}
              </div>
              {upMsg && <div className="pk-busy" style={{ margin: '4px 0' }}>{upMsg}</div>}
              <div className="pk-empty">아직 없습니다. 「+ 추가」를 누르거나 파일을 이 카드 위로 끌어다 놓으세요.</div>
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
      {editProf && (
        <ProfileModal
          item={editProf === 'new' ? null : editProf} nextSort={Math.max(0, ...profiles.map((x) => x.sort)) + 1}
          onClose={() => setEditProf(null)}
          onSaved={(key) => { setEditProf(null); setCur(key); profQ.reload() }}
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
            {LONGTEXT_SECTIONS.includes(section)
              ? <textarea className="ctl" rows={5} value={f.detail} onChange={(e) => set('detail', e.target.value)} style={{ resize: 'vertical' }} />
              : <input className="ctl" value={f.detail} onChange={(e) => set('detail', e.target.value)} />}
          </div>}
          {LINK_SECTIONS.includes(section) && <div className="mfield"><label>{section === 'paper' || section === 'book' ? '링크' : '링크 (원문·백업)'}</label><input className="ctl" value={f.link} onChange={(e) => set('link', e.target.value)} placeholder="https://" /></div>}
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

function ProfileModal({ item, nextSort, onClose, onSaved }: {
  item: PromoProfile | null; nextSort: number; onClose: () => void; onSaved: (key: string) => void
}) {
  const [f, setF] = useState({ kind: item?.kind ?? 'person', name: item?.name ?? '', role: item?.role ?? '', genre: item?.genre ?? '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    if (!f.name.trim()) { setErr('이름을 입력하세요.'); return }
    setBusy(true); setErr(null)
    const row = { name: f.name.trim(), role: f.role.trim() || null, genre: f.genre.trim() || null }
    let key = item?.key ?? ''
    let error
    if (item) {
      ({ error } = await supabase.from('promo_profiles').update(row).eq('key', item.key))
    } else {
      key = `p${Date.now().toString(36)}`
      ;({ error } = await supabase.from('promo_profiles').insert({ ...row, key, kind: f.kind, sort: nextSort }))
    }
    setBusy(false)
    if (error) { setErr(error.message); return }
    onSaved(key)
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="mh"><div><div className="eyebrow">프로필</div><h3>{item ? '프로필 수정' : '새 프로필'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb">
          {!item && (
            <div className="mfield"><label>종류</label>
              <select className="ctl" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
                <option value="person">사람 (약력·학력·전시 등)</option>
                <option value="org">단체·연구소 (경력 목록)</option>
              </select>
            </div>
          )}
          <div className="mfield"><label>이름</label><input className="ctl" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></div>
          <div className="mfield"><label>소속·직함</label><input className="ctl" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="예: 북촌불교미술보존연구소, 실장" /></div>
          <div className="mfield"><label>세부장르 (선택)</label><input className="ctl" value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value })} /></div>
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
