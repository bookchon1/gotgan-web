// 홍보 부서자료 — 프로필·홍보글·이력 데이터 형식과 꾸러미(인쇄·메일·zip) 출력 도구
import { zipSync, strToU8 } from 'fflate'
import { supabase } from './supabase'

export interface PromoProfile {
  id: string; key: string; kind: 'person' | 'org' | string
  name: string; role: string | null; genre: string | null; sort: number
}
export interface PromoRecord {
  id: string; profile_key: string; section: string
  year: string | null; title: string; org: string | null; place: string | null
  detail: string | null; link: string | null; sort: number; seeded: boolean
}
export interface PromoText {
  id: string; profile_key: string; title: string; body: string; starred: boolean; sort: number
}
export interface PromoPrivate { profile_key: string; phone: string | null; email: string | null; birth: string | null; gender: string | null }

export interface SectionDef {
  k: string; t: string
  /** 입력 칸 이름 */
  orgL: string; placeL: string; detailL: string; yearL: string
}
const S = (k: string, t: string, yearL: string, orgL: string, placeL: string, detailL: string): SectionDef => ({ k, t, yearL, orgL, placeL, detailL })
export const SECTIONS: SectionDef[] = [
  S('edu', '학력·수료', '일자', '기관', '', '전공·비고'),
  S('cert', '자격증', '취득일', '발급기관', '', '자격번호'),
  S('paper', '논문', '발행', '', '', ''),
  S('book', '저서', '발행', '', '', ''),
  S('work', '작품', '', '재료', '크기(cm)', '작품 설명'),
  S('career', '주요 약력', '', '', '', ''),
  S('exhibit', '주요 전시', '연도·일자', '주최', '장소', ''),
  S('lecture', '주요 강의·외부활동', '연도·일자', '주최', '장소', '구분'),
  S('award', '상장·수상', '수상일', '주관기관', '', '훈격'),
  S('lab_arch', '건축 (단청·보수)', '연도', '', '위치', ''),
  S('lab_paint', '서화 (탱화·보존처리)', '연도', '', '위치', ''),
  S('lab_form', '조형 (불상·조각)', '연도', '', '위치', ''),
]
/** 프로필별로 보여 줄 섹션 */
export const PROFILE_SECTIONS: Record<string, string[]> = {
  kdr: ['edu', 'cert', 'paper', 'book', 'work', 'career', 'exhibit', 'lecture', 'award'],
  ksh: ['edu', 'cert', 'career'],
  dorae: [],
  lab: ['lab_arch', 'lab_paint', 'lab_form'],
  hok: ['lab_arch', 'lab_paint', 'lab_form'],
  ihk: ['lab_arch', 'lab_paint', 'lab_form'],
}
export const secDef = (k: string): SectionDef => SECTIONS.find((s) => s.k === k) ?? S(k, k, '연도', '', '', '')

/** 한 항목을 글로 풀어 쓰기 (인쇄·메일·txt 공통) */
export function recBlock(sec: string, r: PromoRecord): { head: string; body?: string } {
  const meta: (string | null)[] = []
  if (sec === 'work') meta.push(r.place ? (/^[\d.*\s]+$/.test(r.place) ? `${r.place}cm` : r.place) : null, r.org)
  else if (sec === 'cert' || sec === 'edu' || sec === 'award') meta.push(r.org, r.detail)
  else if (sec === 'exhibit') meta.push(r.org, r.place)
  else if (sec === 'lecture') meta.push(r.detail, r.org, r.place)
  else if (sec.startsWith('lab_')) meta.push(r.place)
  const m = meta.filter(Boolean).join(' · ')
  const head = `${r.year ? r.year + '  ' : ''}${r.title}${m ? ` — ${m}` : ''}${r.link ? `\n${r.link}` : ''}`
  return { head, body: sec === 'work' && r.detail ? r.detail : undefined }
}

// ── 꾸러미 항목 ──
export type PackItem =
  | { key: string; kind: 'doc'; id: string; title: string; file_path: string | null; file_name: string | null; body: string | null }
  | { key: string; kind: 'text'; id: string; title: string; text: string }
  | { key: string; kind: 'sec'; profile: string; section: string; title: string; rowIds: string[]; blocks: { head: string; body?: string }[] }
  | { key: string; kind: 'intro'; profile: string; title: string; text: string; withContact: boolean }

export type PackRef =
  | { kind: 'doc'; id: string }
  | { kind: 'text'; id: string }
  | { kind: 'sec'; profile: string; section: string; rowIds: string[] }
  | { kind: 'intro'; profile: string; withContact: boolean }

export function toRef(it: PackItem): PackRef {
  if (it.kind === 'doc') return { kind: 'doc', id: it.id }
  if (it.kind === 'text') return { kind: 'text', id: it.id }
  if (it.kind === 'sec') return { kind: 'sec', profile: it.profile, section: it.section, rowIds: it.rowIds }
  return { kind: 'intro', profile: it.profile, withContact: it.withContact }
}

export function introText(p: PromoProfile, priv: PromoPrivate | null, withContact: boolean): string {
  const lines = [`성명  ${p.name}`]
  if (p.role) lines.push(`소속·직함  ${p.role}`)
  if (p.genre) lines.push(`세부장르  ${p.genre}`)
  if (withContact && priv) {
    if (priv.phone) lines.push(`휴대전화  ${priv.phone}`)
    if (priv.email) lines.push(`메일  ${priv.email}`)
    if (priv.birth) lines.push(`생년월일  ${priv.birth}`)
  }
  return lines.join('\n')
}

export function introItem(p: PromoProfile, priv: PromoPrivate | null, withContact: boolean): PackItem {
  return { key: `intro:${p.key}`, kind: 'intro', profile: p.key, title: `${p.name} 소개`, text: introText(p, priv, withContact), withContact }
}
export function textItem(p: PromoProfile | undefined, t: PromoText): PackItem {
  return { key: `text:${t.id}`, kind: 'text', id: t.id, title: `${p?.name ?? ''} 홍보글 · ${t.title}${t.starred ? ' ★' : ''}`.trim(), text: t.body }
}
export function secItem(p: PromoProfile | undefined, section: string, rows: PromoRecord[]): PackItem {
  return {
    key: `sec:${p?.key ?? rows[0]?.profile_key}:${section}`, kind: 'sec', profile: p?.key ?? rows[0]?.profile_key ?? '', section,
    title: `${p?.name ?? ''} ${secDef(section).t}`.trim(), rowIds: rows.map((r) => r.id), blocks: rows.map((r) => recBlock(section, r)),
  }
}
export function docItem(d: { id: string; title: string; file_path: string | null; file_name: string | null; body: string | null }): PackItem {
  return { key: `doc:${d.id}`, kind: 'doc', id: d.id, title: d.title, file_path: d.file_path, file_name: d.file_name, body: d.body }
}

/** 저장해 둔 꾸러미를 지금 데이터로 다시 불러오기 */
export async function resolveRefs(refs: PackRef[], isAdmin: boolean): Promise<PackItem[]> {
  const profiles = ((await supabase.from('promo_profiles').select('*')).data ?? []) as PromoProfile[]
  const pf = (k: string) => profiles.find((p) => p.key === k)
  const out: PackItem[] = []
  for (const r of refs) {
    if (r.kind === 'doc') {
      const { data } = await supabase.from('documents').select('id,title,file_path,file_name,body').eq('id', r.id).maybeSingle()
      if (data) out.push(docItem(data as never))
    } else if (r.kind === 'text') {
      const { data } = await supabase.from('promo_texts').select('*').eq('id', r.id).maybeSingle()
      if (data) out.push(textItem(pf((data as PromoText).profile_key), data as PromoText))
    } else if (r.kind === 'sec') {
      const { data } = await supabase.from('promo_records').select('*').in('id', r.rowIds).order('sort')
      const rows = (data ?? []) as PromoRecord[]
      if (rows.length) out.push(secItem(pf(r.profile), r.section, rows))
    } else {
      const p = pf(r.profile)
      if (!p) continue
      const priv = isAdmin ? (((await supabase.from('promo_profile_private').select('*').eq('profile_key', r.profile).maybeSingle()).data ?? null) as PromoPrivate | null) : null
      out.push(introItem(p, priv, r.withContact && isAdmin))
    }
  }
  return out
}

// ── 출력 ──
const BUCKET = 'documents'
const extOf = (n: string | null) => (n?.match(/\.([A-Za-z0-9]{1,8})$/)?.[1] ?? '').toLowerCase()
export const isImage = (n: string | null) => ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extOf(n))
export const canPrintInline = (n: string | null) => isImage(n)

export function itemText(it: PackItem): string {
  if (it.kind === 'text' || it.kind === 'intro') return `■ ${it.title}\n${it.text}`
  if (it.kind === 'sec') {
    return `■ ${it.title}\n` + it.blocks.map((b) => `· ${b.head}${b.body ? '\n' + b.body : ''}`).join('\n')
  }
  return `■ ${it.title}${it.body ? '\n' + it.body : ''}${it.file_name ? `\n(파일: ${it.file_name})` : ''}`
}
export function packText(items: PackItem[]): string {
  return items.filter((i) => i.kind !== 'doc' || i.body).map(itemText).join('\n\n')
}

async function signed(path: string, secs: number): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, secs)
  return data?.signedUrl ?? null
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const para = (s: string) => esc(s).replace(/\n/g, '<br>')

/** 인쇄 창 열기: 글은 본문으로, 이미지는 그대로, PDF·한글 파일은 화면 안내(내려받아 인쇄) */
export async function printPack(items: PackItem[], title: string): Promise<void> {
  const w = window.open('', '_blank')
  if (!w) { alert('팝업이 차단되었습니다. 이 사이트의 팝업을 허용해 주세요.'); return }
  w.document.write('<p style="font-family:sans-serif;padding:24px">인쇄할 내용을 준비하는 중…</p>')
  const parts: string[] = []
  const notes: string[] = []
  for (const it of items) {
    if (it.kind === 'text' || it.kind === 'intro') {
      parts.push(`<section><h2>${esc(it.title)}</h2><p>${para(it.text)}</p></section>`)
    } else if (it.kind === 'sec') {
      parts.push(`<section><h2>${esc(it.title)}</h2><ul>${it.blocks.map((b) => `<li>${para(b.head)}${b.body ? `<div class="bd">${para(b.body)}</div>` : ''}</li>`).join('')}</ul></section>`)
    } else {
      if (it.body) parts.push(`<section><h2>${esc(it.title)}</h2><p>${para(it.body)}</p></section>`)
      if (it.file_path && isImage(it.file_name)) {
        const u = await signed(it.file_path, 3600)
        if (u) parts.push(`<section class="img"><h2>${esc(it.title)}</h2><img src="${u}" alt=""></section>`)
      } else if (it.file_path) {
        const u = await signed(it.file_path, 3600)
        notes.push(`<li>${esc(it.file_name ?? it.title)} ${u ? `— <a href="${u}" target="_blank">열기·내려받기</a>` : ''}</li>`)
      }
    }
  }
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  body{font-family:"Noto Sans KR","Malgun Gothic",sans-serif;color:#111;margin:0;padding:28px 36px;line-height:1.65;font-size:13px}
  h1{font-size:20px;margin:0 0 18px} h2{font-size:15px;margin:22px 0 8px;padding-bottom:4px;border-bottom:1.5px solid #2C6049;color:#224B39}
  p{margin:0} ul{margin:0;padding-left:18px} li{margin:0 0 4px} .bd{color:#444;font-size:12px;margin:2px 0 6px}
  img{max-width:100%;max-height:240mm;display:block;margin:6px auto} section{break-inside:avoid-page}
  .note{margin-top:28px;padding:12px 14px;background:#FBEEDA;border-radius:8px;font-size:12.5px}
  .bar{position:sticky;top:0;background:#fff;padding:8px 0;margin-bottom:8px}
  .bar button{height:36px;padding:0 16px;border-radius:8px;border:1px solid #2C6049;background:#2C6049;color:#fff;font:inherit;cursor:pointer}
  @media print{.no-print{display:none!important} body{padding:0}}
  </style></head><body>
  <div class="bar no-print"><button onclick="window.print()">인쇄</button></div>
  <h1>${esc(title)}</h1>${parts.join('')}
  ${notes.length ? `<div class="note no-print"><b>화면에서 바로 인쇄할 수 없는 파일</b> (PDF·한글 등) — 내려받아 각 프로그램에서 인쇄하세요.<ul>${notes.join('')}</ul></div>` : ''}
  <script>window.addEventListener('load',function(){setTimeout(function(){window.print()},400)})</script>
  </body></html>`
  w.document.open(); w.document.write(html); w.document.close()
}

/** 메일 작성창 열기 (파일은 7일간 유효한 내려받기 링크로 본문에 넣음) */
export async function mailPack(items: PackItem[], title: string): Promise<void> {
  const links: string[] = []
  for (const it of items) {
    if (it.kind === 'doc' && it.file_path) {
      const u = await signed(it.file_path, 7 * 24 * 3600)
      if (u) links.push(`· ${it.file_name ?? it.title}\n  ${u}`)
    }
  }
  let body = packText(items)
  if (links.length) body += `\n\n■ 첨부 파일 (내려받기 링크 · 7일간 유효)\n${links.join('\n')}`
  const subject = `[북촌불교미술보존연구소] ${title}`
  const url = (b: string) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(b)}`
  if (url(body).length > 1900) {
    try { await navigator.clipboard.writeText(body) } catch { /* 복사 실패 시 아래 안내만 */ }
    alert('내용이 길어 메일 본문에 바로 넣지 못했습니다.\n전체 내용이 복사되어 있으니, 열리는 메일 창에 붙여넣기(Ctrl+V) 하세요.')
    window.location.href = url('(여기에 붙여넣기 · Ctrl+V)')
  } else {
    window.location.href = url(body)
  }
}

export async function copyPack(items: PackItem[]): Promise<boolean> {
  try { await navigator.clipboard.writeText(packText(items)); return true } catch { return false }
}

/** 묶음(zip) 내려받기: 파일은 원본 그대로, 글은 txt 로 */
export async function zipPack(items: PackItem[], title: string, onProgress?: (m: string) => void): Promise<void> {
  const files: Record<string, Uint8Array> = {}
  const used = new Set<string>()
  const uniq = (n: string) => {
    let name = n.replace(/[\\/:*?"<>|]/g, '_'), i = 1
    while (used.has(name)) { name = n.replace(/(\.[^.]*)?$/, ` (${i++})$1`) }
    used.add(name)
    return name
  }
  let i = 0
  for (const it of items) {
    onProgress?.(`묶는 중… ${++i} / ${items.length}`)
    if (it.kind === 'doc') {
      if (it.file_path) {
        const { data, error } = await supabase.storage.from(BUCKET).download(it.file_path)
        if (error || !data) throw new Error(`'${it.file_name ?? it.title}' 파일을 가져오지 못했습니다.`)
        files[uniq(it.file_name ?? it.title)] = new Uint8Array(await data.arrayBuffer())
      }
      if (it.body) files[uniq(`${it.title}.txt`)] = strToU8('﻿' + it.body)
    } else {
      files[uniq(`${it.title}.txt`)] = strToU8('﻿' + itemText(it).replace(/\n/g, '\r\n'))
    }
  }
  if (!Object.keys(files).length) throw new Error('담긴 내용이 없습니다.')
  const zip = zipSync(files, { level: 0 })
  const blob = new Blob([zip as BlobPart], { type: 'application/zip' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${title.replace(/[\\/:*?"<>|]/g, '_') || '꾸러미'}.zip`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
