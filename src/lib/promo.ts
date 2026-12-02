// 홍보 부서자료 — 프로필·홍보글·이력 데이터 형식과 내보내기(인쇄·메일·zip) 출력 도구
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
  // 노션 홍보실 자료 — 링크(원문·백업)가 있는 항목들
  S('media', '언론·방송·유튜브', '게재일', '매체', '구분', '내용·활용'),
  S('video', '영상자료', '일자', '', '구분', 'NAS 경로'),
  S('doc', '소개서·가이드북·브랜드', '업데이트', '', '구분', ''),
  S('corp', '증명서·등록서류', '발급일', '', '', '유효기간·비고'),
  S('scert', '직원 자격증', '취득일', '발급기관', '성명', '자격번호'),
]
/** 원문·백업 링크를 입력할 수 있는 섹션 */
export const LINK_SECTIONS = ['paper', 'book', 'media', 'video', 'doc', 'corp']
/** 구분 칩으로 보여 줄 섹션 (place 칸이 '기사·방송' 같은 종류/성명) */
export const CHIP_SECTIONS = ['media', 'video', 'doc', 'scert']
/** 내용 칸이 여러 줄인 섹션 */
export const LONGTEXT_SECTIONS = ['work', 'media']
/** 여러 줄 내용 중 인쇄에 쓰는 부분 ("활용:"·"비고:" 로 시작하는 내부 메모는 뺀다) */
export const printDetail = (d: string | null): string =>
  (d ?? '').split('\n').filter((l) => l.trim() && !/^(활용|비고|NAS)\s*[:：]/.test(l.trim())).join('\n')
/** 프로필별로 보여 줄 섹션 */
export const PROFILE_SECTIONS: Record<string, string[]> = {
  kdr: ['edu', 'cert', 'paper', 'book', 'work', 'career', 'exhibit', 'lecture', 'award', 'media', 'video', 'doc', 'corp'],
  ksh: ['edu', 'cert', 'career'],
  dorae: ['media', 'doc', 'corp'],
  lab: ['lab_arch', 'lab_paint', 'lab_form', 'media', 'video', 'doc', 'corp'],
  thebook: ['corp'],
  staff: ['scert', 'media'],
  hok: ['lab_arch', 'lab_paint', 'lab_form'],
  ihk: ['lab_arch', 'lab_paint', 'lab_form', 'media', 'video'],
}
/** 직접 만든 프로필(위 표에 없는 키)은 종류에 맞는 기본 섹션을 보여 준다 */
export const profileSections = (p: { key: string; kind: string }): string[] =>
  PROFILE_SECTIONS[p.key] ?? (p.kind === 'org' ? ['lab_arch', 'lab_paint', 'lab_form'] : ['edu', 'cert', 'paper', 'book', 'work', 'career', 'exhibit', 'lecture', 'award'])
/** 연도가 있는 목록은 모두 최신순으로 보여 준다 (연도 없는 항목은 맨 뒤, 같은 해는 입력 순서 유지) */
export const NEWEST_FIRST = ['media', 'video', 'lecture', 'award', 'exhibit']
export function sortRecs(rows: PromoRecord[]): PromoRecord[] {
  // 여러 프로필·섹션이 섞여 들어오므로, 같은 프로필·섹션끼리만 정렬해 원래 자리에 다시 채운다
  // (섹션이 다른 행끼리 비교하면 정렬 기준이 일관되지 않아 최신순이 적용되지 않았다)
  const key = (r: PromoRecord) => (r.year ?? '').trim()
  const cmp = (a: { r: PromoRecord; i: number }, b: { r: PromoRecord; i: number }) => {
    const ya = key(a.r), yb = key(b.r)
    if (ya === yb) return a.i - b.i
    if (!ya) return 1
    if (!yb) return -1
    return ya < yb ? 1 : -1
  }
  const groups = new Map<string, { r: PromoRecord; i: number }[]>()
  rows.forEach((r, i) => {
    if (!NEWEST_FIRST.includes(r.section)) return
    const g = `${r.profile_key}|${r.section}`
    groups.set(g, [...(groups.get(g) ?? []), { r, i }])
  })
  const out = rows.slice()
  for (const g of groups.values()) {
    const slots = g.map((x) => x.i)
    g.slice().sort(cmp).forEach((x, k) => { out[slots[k]] = x.r })
  }
  return out
}
export const secDef = (k: string): SectionDef => SECTIONS.find((s) => s.k === k) ?? S(k, k, '연도', '', '', '')

/** 목록 한 줄 (head 는 글로 풀어 쓴 형태, year·title·meta 는 표·디자인용) */
export interface PackBlock { head: string; body?: string; year?: string; title?: string; meta?: string; /** 필드 목록 양식용: [라벨, 값] */ fields?: [string, string][] }

/** 한 항목을 글로 풀어 쓰기 (인쇄·메일·txt 공통) */
export function recBlock(sec: string, r: PromoRecord): PackBlock {
  const meta: (string | null)[] = []
  const cm = r.place ? (/^[\d.*\s]+$/.test(r.place) ? `${r.place}cm` : r.place) : null
  if (sec === 'work') meta.push(cm, r.org)
  else if (sec === 'lecture') meta.push(r.detail, r.org, r.place)
  else if (sec.startsWith('lab_')) meta.push(r.place, r.org, r.detail)
  else if (sec === 'media') meta.push(r.place, r.org)
  else if (sec === 'video' || sec === 'doc') meta.push(r.place)
  else if (sec === 'corp') meta.push(r.detail)
  else if (sec === 'scert') meta.push(r.place, r.org, r.detail)
  else meta.push(r.org, r.place, r.detail) // 학력·수료·수상·전시 등: 입력된 기관·장소·내용을 모두 보여준다
  const m = meta.filter(Boolean).join(' · ')
  const head = `${r.year ? r.year + '  ' : ''}${r.title}${m ? ` — ${m}` : ''}${r.link && !['video', 'doc', 'corp'].includes(sec) ? `\n${r.link}` : ''}`
  const d = secDef(sec)
  const fields = ([[d.yearL || '연도', r.year], ['명칭', r.title], [d.orgL, r.org], [d.placeL, r.place], [d.detailL, sec === 'media' ? printDetail(r.detail) : sec === 'video' ? null : r.detail]] as [string, string | null][])
    .filter(([l, v]) => l && v && String(v).trim()).map(([l, v]) => [l, String(v)] as [string, string])
  return { head, body: sec === 'work' && r.detail ? r.detail : sec === 'media' && printDetail(r.detail) ? printDetail(r.detail) : undefined, year: r.year ?? '', title: r.title, meta: m, fields }
}

// ── 선택 항목 ──
export type PackItem =
  | { key: string; kind: 'doc'; id: string; title: string; file_path: string | null; file_name: string | null; body: string | null; /** 들어 있는 폴더 이름 (이력 항목과 짝지을 때 사용) */ folder?: string | null }
  | { key: string; kind: 'text'; id: string; title: string; text: string }
  | { key: string; kind: 'sec'; profile: string; section: string; title: string; rowIds: string[]; blocks: PackBlock[] }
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
export function docItem(d: { id: string; title: string; file_path: string | null; file_name: string | null; body: string | null }, folder?: string | null): PackItem {
  return { key: `doc:${d.id}`, kind: 'doc', id: d.id, title: d.title, file_path: d.file_path, file_name: d.file_name, body: d.body, folder: folder ?? null }
}

/** 저장해 둔 구성을 지금 데이터로 다시 불러오기 */
export async function resolveRefs(refs: PackRef[], isAdmin: boolean): Promise<PackItem[]> {
  const profiles = ((await supabase.from('promo_profiles').select('*')).data ?? []) as PromoProfile[]
  const pf = (k: string) => profiles.find((p) => p.key === k)
  const out: PackItem[] = []
  for (const r of refs) {
    if (r.kind === 'doc') {
      const { data } = await supabase.from('documents').select('id,title,file_path,file_name,body,folder_id').eq('id', r.id).maybeSingle()
      if (data) {
        const fid = (data as { folder_id: string | null }).folder_id
        const fname = fid ? ((await supabase.from('document_folders').select('name').eq('id', fid).maybeSingle()).data as { name: string } | null)?.name : null
        out.push(docItem(data as never, fname))
      }
    } else if (r.kind === 'text') {
      const { data } = await supabase.from('promo_texts').select('*').eq('id', r.id).maybeSingle()
      if (data) out.push(textItem(pf((data as PromoText).profile_key), data as PromoText))
    } else if (r.kind === 'sec') {
      const { data } = await supabase.from('promo_records').select('*').in('id', r.rowIds).order('sort')
      const rows = sortRecs((data ?? []) as PromoRecord[])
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

export async function signed(path: string, secs: number): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, secs)
  return data?.signedUrl ?? null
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
  a.download = `${title.replace(/[\\/:*?"<>|]/g, '_') || '홍보자료'}.zip`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
