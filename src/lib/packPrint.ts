// 꾸러미 인쇄 디자인 — 용도별 양식(프로필 한 장 / 제출용 표 / 소개서 / 도록)
import { signed, isImage, type PackItem } from './promo'

export type PrintTemplate = 'profile' | 'table' | 'brochure' | 'catalog'
export interface PrintOpts {
  template: PrintTemplate
  landscape: boolean
  /** 본문 글자 크기(px). 제목·표제는 이 값에 비례해 커진다 */
  fs: number
  font: FontKey
  color: boolean
  cols: 1 | 2 | 3
  showDate: boolean
  subtitle: string
}
export type FontKey = 'gothic' | 'myeongjo' | 'nanumgothic' | 'nanummyeongjo' | 'gowun'
export const FONTS: { k: FontKey; t: string; stack: string; gf: string }[] = [
  { k: 'gothic', t: '고딕 (Noto Sans)', stack: '"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif', gf: 'Noto+Sans+KR:wght@400;600;800' },
  { k: 'myeongjo', t: '명조 (Noto Serif)', stack: '"Noto Serif KR","Batang","AppleMyungjo",serif', gf: 'Noto+Serif+KR:wght@400;600;800' },
  { k: 'nanumgothic', t: '나눔고딕', stack: '"Nanum Gothic","Malgun Gothic",sans-serif', gf: 'Nanum+Gothic:wght@400;700;800' },
  { k: 'nanummyeongjo', t: '나눔명조', stack: '"Nanum Myeongjo","Batang",serif', gf: 'Nanum+Myeongjo:wght@400;700;800' },
  { k: 'gowun', t: '고운바탕', stack: '"Gowun Batang","Batang",serif', gf: 'Gowun+Batang:wght@400;700' },
]
export const TEMPLATES: { k: PrintTemplate; t: string; d: string }[] = [
  { k: 'profile', t: '프로필 한 장', d: '이름·소개·이력을 A4 한 장 요약. 강사·위원 소개용' },
  { k: 'table', t: '제출용 표', d: '연도·내용·비고 표. 공공기관·입찰 서류에 첨부' },
  { k: 'brochure', t: '소개서', d: '표지 + 항목별 구성. 외부 발송·미팅용' },
  { k: 'catalog', t: '도록', d: '사진·작품 중심. 이미지를 크게, 설명은 캡션으로' },
]
export const DEFAULT_OPTS: PrintOpts = { template: 'profile', landscape: false, fs: 13, font: 'gothic', color: true, cols: 2, showDate: true, subtitle: '' }
/** 꾸러미 내용에 맞는 양식을 먼저 골라 준다 */
export function suggestTemplate(items: PackItem[]): PrintTemplate {
  const imgs = items.filter((i) => i.kind === 'doc' && isImage(i.file_name)).length
  const secs = items.filter((i) => i.kind === 'sec').length
  if (imgs >= 4 && imgs >= secs * 2) return 'catalog'
  if (secs >= 3 || items.length >= 7) return 'brochure'
  return 'profile'
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const para = (s: string) => esc(s).replace(/\n/g, '<br>')

/** 꾸러미 이미지의 임시 주소 (미리보기·인쇄용, 1시간) */
export async function signImages(items: PackItem[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  await Promise.all(items.map(async (it) => {
    if (it.kind === 'doc' && it.file_path && isImage(it.file_name)) {
      const u = await signed(it.file_path, 3600)
      if (u) out[it.key] = u
    }
  }))
  return out
}
export const unprintable = (items: PackItem[]) => items.filter((i) => i.kind === 'doc' && i.file_path && !isImage(i.file_name))

function css(o: PrintOpts): string {
  const base = o.fs
  const fnt = FONTS.find((x) => x.k === o.font) ?? FONTS[0]
  const ac = o.color ? '#2C6049' : '#222'
  const ac2 = o.color ? '#224B39' : '#111'
  const soft = o.color ? '#EEF4F0' : '#f1f1f1'
  const mv = o.template === 'table' ? 16 : 14
  const mh = o.template === 'table' ? 16 : 15
  const ph = (o.landscape ? 210 : 297) - mv * 2
  return `
  @page{size:A4 ${o.landscape ? 'landscape' : 'portrait'};margin:${mv}mm ${mh}mm}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0}
  /* 화면 미리보기: 인쇄 여백(@page)을 같은 크기의 안쪽 여백으로 흉내 내고, 쪽이 나뉘는 대략의 위치를 점선으로 표시 (인쇄에는 나오지 않음) */
  @media screen{
    html{background:#fff}
    body{padding:${mv}mm ${mh}mm;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(${ph}mm - .5mm),rgba(200,60,60,.45) calc(${ph}mm - .5mm),rgba(200,60,60,.45) ${ph}mm);background-origin:content-box;background-clip:border-box}
  }
  body{font-family:${fnt.stack};color:#111;font-size:${base}px;line-height:1.6;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  h1,h2,h3,p,ul{margin:0}
  .pg{padding:0}
  .meta{color:#666;font-size:${base - 1.5}px}
  /* 공통 이미지 */
  .gal{display:grid;grid-template-columns:repeat(${o.cols},1fr);gap:10px;margin:10px 0}
  .gal figure{margin:0;break-inside:avoid;page-break-inside:avoid}
  .gal img{width:100%;height:${o.cols === 1 ? 'auto' : o.cols === 2 ? '62mm' : '44mm'};${o.cols === 1 ? 'max-height:215mm;' : ''}object-fit:${o.cols === 1 ? 'contain' : 'cover'};display:block;border-radius:2px;background:${soft}}
  .gal figcaption{font-size:${base - 2}px;color:#444;margin-top:3px}
  .sec{margin-top:16px;break-inside:avoid-page}
  .stack{display:flex;flex-direction:column;gap:6px}
  ${o.template === 'profile' ? `
  .head{display:flex;gap:16px;align-items:flex-end;border-bottom:3px solid ${ac};padding-bottom:10px;margin-bottom:12px}
  .head .nm{font-size:${base * 2}px;font-weight:800;letter-spacing:.02em;color:${ac2}}
  .head .sub{font-size:${base + 1}px;color:#333;margin-top:2px}
  .head .ph{margin-left:auto;width:30mm;height:38mm;object-fit:cover;border-radius:3px}
  .lead{background:${soft};border-radius:6px;padding:10px 12px;margin:0 0 6px}
  .sec h2{font-size:${base + 1.5}px;color:${ac2};border-bottom:1.5px solid ${ac};padding-bottom:3px;margin-bottom:6px}
  .rows{display:grid;grid-template-columns:${o.landscape ? '1fr 1fr 1fr' : '1fr 1fr'};column-gap:18px}
  .r{display:flex;gap:8px;padding:1.5px 0;break-inside:avoid}
  .r .y{flex:none;min-width:3.4em;color:${ac};font-weight:600;font-variant-numeric:tabular-nums}
  .r .t b{font-weight:600} .r .m{color:#666;font-size:${base - 1.5}px}
  .plain li{margin:2px 0}` : ''}
  ${o.template === 'table' ? `
  .doc-t{text-align:center;font-size:${base * 1.7}px;font-weight:700;letter-spacing:.3em;margin:0 0 4px}
  .doc-s{text-align:center;color:#444;margin-bottom:14px}
  .sec h2{font-size:${base + 1}px;margin:0 0 4px;padding-left:6px;border-left:4px solid #222}
  table{width:100%;border-collapse:collapse;margin-bottom:4px}
  th,td{border:1px solid #444;padding:3.5px 7px;vertical-align:top;font-size:${base - .5}px}
  th{background:#ececec;font-weight:700;text-align:center}
  td.y{width:15%;text-align:center;white-space:nowrap}
  td.m{width:30%;color:#333}
  tr{break-inside:avoid}
  .foot{margin-top:22px;text-align:right;color:#333}` : ''}
  ${o.template === 'brochure' || o.template === 'catalog' ? `
  .cover{height:${o.landscape ? '170mm' : '255mm'};display:flex;flex-direction:column;justify-content:center;padding:0 10mm;border-left:10px solid ${ac};page-break-after:always;break-after:page}
  .cover .k{letter-spacing:.35em;font-size:${base - 1}px;color:${ac}}
  .cover h1{font-size:${base * 2.9}px;line-height:1.25;margin:10px 0 12px;color:${ac2};font-weight:800}
  .cover .s{font-size:${base + 2}px;color:#333}
  .cover .d{margin-top:auto;color:#666;font-size:${base - 1}px;padding-top:40mm}
  .sec h2{font-size:${base + 3}px;color:${ac2};margin:0 0 8px;padding-bottom:5px;border-bottom:2px solid ${ac}}
  .sec.new{break-before:page;page-break-before:always}
  .r{display:flex;gap:10px;padding:3px 0;border-bottom:1px dotted #bbb;break-inside:avoid}
  .r .y{flex:none;min-width:3.6em;color:${ac};font-weight:600}
  .r .m{color:#666;font-size:${base - 1.5}px}
  .card{padding:6px 0 8px;border-bottom:1px solid #ddd;break-inside:avoid}
  .card b{font-size:${base + 1}px} .card .m{color:#555;font-size:${base - 1.5}px} .card p{margin-top:3px;color:#333}` : ''}
  .txt{margin:0 0 8px}
  .txt h3{font-size:${base}px;color:${ac2};margin-bottom:2px}
  .no-print{}
  @media print{.no-print{display:none!important}}
  `
}

function secRows(it: Extract<PackItem, { kind: 'sec' }>, o: PrintOpts): string {
  const rows = it.blocks
  if (o.template === 'table') {
    return `<table><thead><tr><th>연도</th><th>내용</th><th>비고</th></tr></thead><tbody>${rows.map((b) =>
      `<tr><td class="y">${esc(b.year ?? '')}</td><td>${esc(b.title ?? b.head)}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}</td><td class="m">${esc(b.meta ?? '')}</td></tr>`).join('')}</tbody></table>`
  }
  if (o.template === 'profile') {
    return `<div class="rows">${rows.map((b) => `<div class="r"><span class="y">${esc(b.year ?? '')}</span><span class="t"><b>${esc(b.title ?? b.head)}</b>${b.meta ? ` <span class="m">${esc(b.meta)}</span>` : ''}</span></div>`).join('')}</div>`
  }
  if (rows.some((b) => b.body)) {
    return rows.map((b) => `<div class="card"><b>${esc(b.title ?? b.head)}</b> <span class="m">${esc([b.year, b.meta].filter(Boolean).join(' · '))}</span>${b.body ? `<p>${para(b.body)}</p>` : ''}</div>`).join('')
  }
  return rows.map((b) => `<div class="r"><span class="y">${esc(b.year ?? '')}</span><span class="t"><b>${esc(b.title ?? b.head)}</b>${b.meta ? ` <span class="m">${esc(b.meta)}</span>` : ''}</span></div>`).join('')
}

/** 꾸러미 → 인쇄용 HTML (한 문서). urls 는 signImages 결과 */
export function buildPrintHtml(items: PackItem[], title: string, o: PrintOpts, urls: Record<string, string>): string {
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  const intro = items.find((i) => i.kind === 'intro') as Extract<PackItem, { kind: 'intro' }> | undefined
  const texts = items.filter((i) => i.kind === 'text') as Extract<PackItem, { kind: 'text' }>[]
  const secs = items.filter((i) => i.kind === 'sec') as Extract<PackItem, { kind: 'sec' }>[]
  const docs = items.filter((i) => i.kind === 'doc') as Extract<PackItem, { kind: 'doc' }>[]
  const imgs = docs.filter((d) => urls[d.key])
  const bodies = docs.filter((d) => d.body)
  const fig = (d: (typeof docs)[number]) => `<figure><img src="${urls[d.key]}" alt=""><figcaption>${esc(d.title)}</figcaption></figure>`
  const gallery = (list: typeof docs) => (list.length ? `<div class="gal">${list.map(fig).join('')}</div>` : '')
  const introLines = intro ? intro.text.split('\n').map((l) => l.split(/\s{2,}/)) : []
  const nameLine = introLines.find((l) => l[0] === '성명')?.[1] ?? ''
  const roleLine = introLines.find((l) => l[0] === '소속·직함')?.[1] ?? ''
  const genre = introLines.find((l) => l[0] === '세부장르')?.[1] ?? ''
  const contact = introLines.filter((l) => ['휴대전화', '메일', '생년월일'].includes(l[0])).map((l) => `${l[0]} ${l[1]}`).join(' · ')
  const dateTxt = o.showDate ? `<div class="meta">${today}</div>` : ''
  let body = ''

  if (o.template === 'profile') {
    const photo = imgs[0]
    body += `<div class="head"><div><div class="nm">${esc(nameLine || title)}</div>${roleLine ? `<div class="sub">${esc(roleLine)}${genre ? ` · ${esc(genre)}` : ''}</div>` : ''}${contact ? `<div class="meta" style="margin-top:3px">${esc(contact)}</div>` : ''}${o.subtitle ? `<div class="meta" style="margin-top:3px">${esc(o.subtitle)}</div>` : ''}</div>${photo ? `<img class="ph" src="${urls[photo.key]}" alt="">` : ''}</div>`
    texts.forEach((t, i) => { body += `<div class="${i === 0 ? 'lead' : 'txt'}">${i === 0 ? '' : `<h3>${esc(t.title)}</h3>`}<p>${para(t.text)}</p></div>` })
    if (!intro && !texts.length) body += ''
    secs.forEach((s) => { body += `<div class="sec"><h2>${esc(s.title)}</h2>${secRows(s, o)}</div>` })
    bodies.forEach((d) => { body += `<div class="sec"><h2>${esc(d.title)}</h2><p>${para(d.body ?? '')}</p></div>` })
    const rest = imgs.slice(photo ? 1 : 0)
    if (rest.length) body += `<div class="sec">${gallery(rest)}</div>`
    if (o.showDate) body += `<div class="meta" style="text-align:right;margin-top:14px">${today}</div>`
  } else if (o.template === 'table') {
    body += `<h1 class="doc-t">${esc(title)}</h1>${o.subtitle ? `<div class="doc-s">${esc(o.subtitle)}</div>` : '<div class="doc-s"></div>'}`
    if (intro) body += `<div class="sec"><h2>인적사항</h2><table><tbody>${introLines.filter((l) => l[1]).map((l) => `<tr><th style="width:22%">${esc(l[0])}</th><td>${esc(l[1])}</td></tr>`).join('')}</tbody></table></div>`
    texts.forEach((t) => { body += `<div class="sec"><h2>${esc(t.title.replace(/^.*홍보글 · /, ''))}</h2><p>${para(t.text)}</p></div>` })
    secs.forEach((s) => { body += `<div class="sec"><h2>${esc(s.title)}</h2>${secRows(s, o)}</div>` })
    bodies.forEach((d) => { body += `<div class="sec"><h2>${esc(d.title)}</h2><p>${para(d.body ?? '')}</p></div>` })
    if (imgs.length) body += `<div class="sec"><h2>첨부 이미지</h2>${gallery(imgs)}</div>`
    body += `<div class="foot">${o.showDate ? `${today}<br>` : ''}북촌불교미술보존연구소</div>`
  } else {
    // 소개서·도록: 표지 + 본문
    body += `<div class="cover"><div class="k">BOOKCHON</div><h1>${esc(title)}</h1><div class="s">${esc(o.subtitle || nameLine || '북촌불교미술보존연구소')}</div>${o.showDate ? `<div class="d">${today}<br>북촌불교미술보존연구소</div>` : '<div class="d">북촌불교미술보존연구소</div>'}</div>`
    const first = o.template === 'brochure'
    if (first && (intro || texts.length)) {
      body += `<div class="sec"><h2>${esc(nameLine ? `${nameLine} 소개` : '소개')}</h2>${intro ? `<p style="margin-bottom:8px">${para(intro.text)}</p>` : ''}${texts.map((t) => `<div class="txt"><p>${para(t.text)}</p></div>`).join('')}</div>`
    } else if (texts.length || intro) {
      body += `<div class="sec">${intro ? `<p style="margin-bottom:8px">${para(intro.text)}</p>` : ''}${texts.map((t) => `<div class="txt"><p>${para(t.text)}</p></div>`).join('')}</div>`
    }
    if (o.template === 'catalog') {
      if (imgs.length) body += `<div class="sec new">${gallery(imgs)}</div>`
      secs.forEach((s) => { body += `<div class="sec new"><h2>${esc(s.title)}</h2>${secRows(s, o)}</div>` })
    } else {
      secs.forEach((s) => { body += `<div class="sec new"><h2>${esc(s.title)}</h2>${secRows(s, o)}</div>` })
      if (imgs.length) body += `<div class="sec new"><h2>사진·자료</h2>${gallery(imgs)}</div>`
    }
    bodies.forEach((d) => { body += `<div class="sec"><h2>${esc(d.title)}</h2><p>${para(d.body ?? '')}</p></div>` })
  }
  void dateTxt
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${(FONTS.find((x) => x.k === o.font) ?? FONTS[0]).gf}&display=swap"><title>${esc(title)}</title><style>${css(o)}</style></head><body><div class="pg">${body}</div></body></html>`
}
