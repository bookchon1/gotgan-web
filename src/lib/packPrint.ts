// 꾸러미 인쇄 디자인 — 용도별 양식(프로필 한 장 / 제출용 표 / 소개서 / 도록)
import { signed, isImage, type PackItem } from './promo'

export type PrintTemplate = 'profile' | 'fields' | 'table' | 'card' | 'brochure' | 'catalog'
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
  { k: 'profile', t: '프로필 한 장', d: '이름·소개·이력을 A4 한 장에 요약. 강사·위원 소개용' },
  { k: 'fields', t: '필드 목록형', d: '항목마다 연도·명칭·기관·장소를 라벨/값 칸으로. 이력서·신청서 서식 느낌' },
  { k: 'table', t: '제출용 표', d: '연도·내용·비고 표(머리글 반복). 공공기관·입찰 서류 첨부' },
  { k: 'card', t: '카드형', d: '이력 하나를 작은 카드로 나란히. 보기 편한 요약 자료' },
  { k: 'brochure', t: '소개서', d: '표지 + 번호 매긴 항목 구성. 표지 다음 장부터 쪽 번호 1. 외부 발송·미팅용' },
  { k: 'catalog', t: '도록', d: '표지 + 사진을 크게, 설명은 캡션으로. 표지 다음 장부터 쪽 번호. 작품·행사 자료' },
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


const ORG = '북촌불교미술보존연구소'
const MT = 15, MB = 18, MH = 15 // 용지 여백(mm): 위·아래(쪽 번호 자리 포함)·좌우

function css(o: PrintOpts, today: string): string {
  const base = o.fs
  const fnt = FONTS.find((x) => x.k === o.font) ?? FONTS[0]
  const ac = o.color ? '#2C6049' : '#2b2b2b'
  const ac2 = o.color ? '#1E4535' : '#111'
  const soft = o.color ? '#EEF4F0' : '#f2f2f2'
  const line = o.color ? '#C9D6CE' : '#c8c8c8'
  const pw = o.landscape ? 297 : 210
  const phh = o.landscape ? 210 : 297
  const ph = phh - MT - MB
  const gh = o.cols === 1 ? Math.round(ph * 0.82) : Math.round(ph / (o.landscape ? 3 : o.cols === 2 ? 4 : 5) - 10)
  const cov = o.template === 'brochure' || o.template === 'catalog'
  const pageNo = o.template === 'profile' ? (o.showDate ? `"${today}"` : '""') : cov ? 'counter(page)' : 'counter(page) " / " counter(pages)'
  return `
  @page{size:A4 ${o.landscape ? 'landscape' : 'portrait'};margin:${MT}mm ${MH}mm ${MB}mm;
    @bottom-left{content:"${ORG}";font:400 7.5pt ${fnt.stack};color:#888;vertical-align:top;padding-top:4mm}
    @bottom-right{content:${pageNo};font:400 7.5pt ${fnt.stack};color:#888;vertical-align:top;padding-top:4mm}}
  @page cover{margin:0;@bottom-left{content:""}@bottom-right{content:""}}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0}
  body{font-family:${fnt.stack};color:#161616;font-size:${base}px;line-height:1.62;word-break:keep-all;overflow-wrap:anywhere;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  h1,h2,h3,p,ul,figure{margin:0}
  img{max-width:100%}
  .meta{color:#6b6b6b;font-size:.86em}
  .m{color:#6b6b6b;font-size:.86em}
  h2{break-after:avoid;page-break-after:avoid}
  /* 화면 미리보기: 실제 A4 쪽처럼 나열 (인쇄에는 적용 안 됨) */
  @media screen{
    html{background:#cdd2cf}
    .pagedjs_pages{display:flex;flex-direction:column;align-items:center;padding:8mm 0 12mm}
    .pagedjs_page{background:#fff;margin-bottom:8mm;box-shadow:0 2px 16px rgba(0,0,0,.28)}
  }
  @media print{html{background:#fff}}
  /* 공통 부품 */
  .sec{margin-top:6.5mm}
  .sec:first-child{margin-top:0}
  .sec h2{font-size:.98em;font-weight:800;letter-spacing:.1em;color:${ac};padding-bottom:1.6mm;margin-bottom:2.4mm;border-bottom:.6pt solid ${line};position:relative}
  .sec h2::before{content:"";position:absolute;left:0;bottom:-.6pt;width:16mm;height:2pt;background:${ac}}
  .sec h2 small{font-weight:400;letter-spacing:0;color:#888;margin-left:6px}
  .lead{border-left:3px solid ${ac};padding:1.5mm 0 1.5mm 4mm;margin:0 0 6mm;font-size:1.04em;color:#222}
  .lead+.lead{margin-top:-2mm}
  .txt{margin:0 0 4mm}
  .txt h3{font-size:.95em;color:${ac2};margin-bottom:1mm}
  .r{display:flex;gap:2.5mm;padding:.7mm 0;break-inside:avoid;page-break-inside:avoid}
  .r .y{flex:none;min-width:3.7em;color:${ac};font-weight:700;font-variant-numeric:tabular-nums}
  .r .t b{font-weight:600}
  .r .t .m,.item .m{margin-left:2mm}
  .gal{display:block;margin:2mm -1.5mm 0;font-size:0}
  .gal figure{display:inline-block;vertical-align:top;width:${(100 / o.cols).toFixed(3)}%;padding:0 1.5mm 3.5mm;break-inside:avoid;page-break-inside:avoid;font-size:${base}px}
  .gal .im{height:${gh}mm;background:${soft};display:flex;align-items:center;justify-content:center;overflow:hidden}
  .gal img{max-width:100%;max-height:100%;object-fit:contain;display:block}
  .gal figcaption{font-size:.82em;color:#444;margin-top:1.2mm;line-height:1.35}
  ${o.template === 'profile' ? `
  .head{display:flex;gap:6mm;align-items:flex-start;border-top:3.2pt solid ${ac};padding-top:5mm;margin-bottom:6mm}
  .head .nm{font-size:2.35em;font-weight:800;line-height:1.1;color:${ac2};letter-spacing:.01em}
  .head .sub{margin-top:2.2mm;font-size:1.08em;color:#222}
  .head .tags{margin-top:2.5mm}
  .head .tags span{display:inline-block;border:.7pt solid ${ac};color:${ac};border-radius:99px;padding:0 3mm;font-size:.82em;margin-right:1.5mm}
  .head .ph{margin-left:auto;flex:none;width:32mm;height:40mm;object-fit:cover;border:.5pt solid ${line}}
  .cols{display:flex;gap:9mm}.cols>div{flex:1;min-width:0}` : ''}
  ${o.template === 'fields' ? `
  .doc-t{font-size:1.9em;font-weight:800;color:${ac2};letter-spacing:.04em;border-bottom:3.2pt solid ${ac};padding-bottom:3mm;margin-bottom:1.5mm}
  .doc-s{color:#555;margin-bottom:6mm}
  .info{display:flex;gap:6mm;align-items:flex-start;margin-bottom:5mm}
  .info table{flex:1}
  .info .ph{flex:none;width:34mm;height:44mm;object-fit:cover;border:.5pt solid ${line}}
  table.f{width:100%;border-collapse:collapse}
  table.f th{width:24%;background:${soft};color:${ac2};font-weight:700;text-align:left;padding:1.6mm 3mm;border:.5pt solid ${line};font-size:.9em;vertical-align:top}
  table.f td{padding:1.6mm 3mm;border:.5pt solid ${line};vertical-align:top}
  .fr{margin:0 0 3mm;break-inside:avoid;page-break-inside:avoid}
  .fr .no{display:inline-block;background:${ac};color:#fff;font-size:.78em;font-weight:700;padding:0 2.4mm;border-radius:2px 2px 0 0;line-height:1.55}
  .fr table.f th{width:19%}` : ''}
  ${o.template === 'table' ? `
  .doc-t{text-align:center;font-size:1.85em;font-weight:800;letter-spacing:.4em;margin:2mm 0 1mm}
  .doc-s{text-align:center;color:#444;margin-bottom:2mm;min-height:1.2em}
  .rule{border:0;border-top:2.2pt solid #222;border-bottom:.6pt solid #222;height:1.4mm;margin:0 0 6mm}
  .sec h2{font-size:1em;letter-spacing:0;color:#111;border:0;padding:0 0 0 2.4mm;border-left:3pt solid #111;margin-bottom:2mm}
  .sec h2::before{display:none}
  table.t{width:100%;border-collapse:collapse;margin-bottom:1mm}
  table.t th,table.t td{border:.6pt solid #555;padding:1.4mm 2.4mm;vertical-align:top;font-size:.93em}
  table.t th{background:#ececec;font-weight:700;text-align:center}
  table.t thead{display:table-header-group}
  table.t tr{break-inside:avoid;page-break-inside:avoid}
  td.y{width:14%;text-align:center;white-space:nowrap}
  td.m{width:28%;color:#333}
  table.t.kv th{width:20%}
  .foot{margin-top:9mm;text-align:right;line-height:1.9;color:#222}
  .foot b{font-size:1.08em;letter-spacing:.06em}` : ''}
  ${o.template === 'card' ? `
  .doc-t{font-size:1.9em;font-weight:800;color:${ac2};border-top:3.2pt solid ${ac};padding-top:4mm;margin-bottom:1.5mm}
  .doc-s{color:#555;margin-bottom:5mm}
  .cards{font-size:0;margin:0 -1.6mm}
  .card{display:inline-block;vertical-align:top;width:50%;padding:0 1.6mm 3.2mm;font-size:${base}px;break-inside:avoid;page-break-inside:avoid}
  .card>div{border:.6pt solid ${line};border-top:2.4pt solid ${ac};border-radius:0 0 3px 3px;padding:2.6mm 3.2mm 2.8mm;min-height:19mm;background:#fff}
  .card .y{display:inline-block;color:${ac};font-weight:800;font-size:.85em;letter-spacing:.03em}
  .card .tt{font-weight:700;line-height:1.38;margin-top:.4mm}
  .card .m{margin-top:.8mm}
  .card p{margin-top:1.4mm;font-size:.88em;color:#444;line-height:1.5}` : ''}
  ${o.template === 'brochure' || o.template === 'catalog' ? `
  .cover{page:cover;height:${phh - 0.6}mm;background:${ac2};color:#fff;padding:${o.landscape ? 22 : 32}mm 20mm 22mm;display:flex;flex-direction:column;position:relative;overflow:hidden}
  .cover::after{content:"";position:absolute;right:-${pw * 0.12}mm;bottom:-${pw * 0.12}mm;width:${pw * 0.62}mm;height:${pw * 0.62}mm;border-radius:50%;background:rgba(255,255,255,.07)}
  .cover .k{letter-spacing:.42em;font-size:.82em;opacity:.8;font-weight:600}
  .cover .bar{width:22mm;height:3pt;background:#fff;opacity:.9;margin:6mm 0 0}
  .cover h1{font-size:${o.landscape ? 3.1 : 3.4}em;line-height:1.22;font-weight:800;margin:${o.landscape ? 14 : 38}mm 0 5mm;letter-spacing:.01em;max-width:78%;position:relative;z-index:1}
  .cover .s{font-size:1.25em;opacity:.92;position:relative;z-index:1}
  .cover .d{margin-top:auto;font-size:.9em;opacity:.85;line-height:1.8;position:relative;z-index:1}
  .sec{margin-top:8mm}
  .after{counter-reset:page 1}
  .sec h2{font-size:1.3em;letter-spacing:.02em;color:${ac2};border:0;padding:0 0 2mm;margin-bottom:3mm;border-bottom:.6pt solid ${line}}
  .sec h2 .n{color:${ac};font-weight:800;font-size:.8em;letter-spacing:.06em;margin-right:3mm}
  .sec h2::before{display:none}
  .sec.new{break-before:page;page-break-before:always;margin-top:0}
  .r{border-bottom:.4pt dotted #b5b5b5;padding:1.1mm 0}
  .item{padding:1.6mm 0 2.2mm;border-bottom:.4pt solid #ddd;break-inside:avoid;page-break-inside:avoid}
  .item b{font-size:1.04em} .item p{margin-top:1mm;color:#333}` : ''}
  `
}

type Sec = Extract<PackItem, { kind: 'sec' }>
function secRows(it: Sec, o: PrintOpts): string {
  const rows = it.blocks
  const line = (b: (typeof rows)[number]) => `<div class="r"><span class="y">${esc(b.year ?? '')}</span><span class="t"><b>${esc(b.title ?? b.head)}</b>${b.meta ? ` <span class="m">${esc(b.meta)}</span>` : ''}</span></div>`
  if (o.template === 'table') {
    return `<table class="t"><thead><tr><th>연도</th><th>내용</th><th>비고</th></tr></thead><tbody>${rows.map((b) =>
      `<tr><td class="y">${esc(b.year ?? '')}</td><td>${esc(b.title ?? b.head)}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}</td><td class="m">${esc(b.meta ?? '')}</td></tr>`).join('')}</tbody></table>`
  }
  if (o.template === 'fields') {
    return rows.map((b, i) => `<div class="fr"><span class="no">${String(i + 1).padStart(2, '0')}</span><table class="f"><tbody>${(b.fields?.length ? b.fields : [['명칭', b.title ?? b.head] as [string, string]]).map(([l, v]) => `<tr><th>${esc(l)}</th><td>${para(v)}</td></tr>`).join('')}</tbody></table></div>`).join('')
  }
  if (o.template === 'card') {
    return `<div class="cards">${rows.map((b) => `<div class="card"><div>${b.year ? `<span class="y">${esc(b.year)}</span>` : ''}<div class="tt">${esc(b.title ?? b.head)}</div>${b.meta ? `<div class="m">${esc(b.meta)}</div>` : ''}${b.body ? `<p>${para(b.body)}</p>` : ''}</div></div>`).join('')}</div>`
  }
  if (o.template === 'profile') {
    if (rows.length > 4 && rows.length <= 28) {
      const half = Math.ceil(rows.length / 2)
      return `<div class="cols"><div>${rows.slice(0, half).map(line).join('')}</div><div>${rows.slice(half).map(line).join('')}</div></div>`
    }
    return rows.map(line).join('')
  }
  if (rows.some((b) => b.body)) {
    return rows.map((b) => `<div class="item"><b>${esc(b.title ?? b.head)}</b> <span class="m">${esc([b.year, b.meta].filter(Boolean).join(' · '))}</span>${b.body ? `<p>${para(b.body)}</p>` : ''}</div>`).join('')
  }
  return rows.map(line).join('')
}

/** 꾸러미 → 인쇄용 HTML (한 문서, A4 쪽 나눔은 paged.js 가 처리). urls 는 signImages 결과 */
export function buildPrintHtml(items: PackItem[], title: string, o: PrintOpts, urls: Record<string, string>): string {
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  const intro = items.find((i) => i.kind === 'intro') as Extract<PackItem, { kind: 'intro' }> | undefined
  const texts = items.filter((i) => i.kind === 'text') as Extract<PackItem, { kind: 'text' }>[]
  const secs = items.filter((i) => i.kind === 'sec') as Sec[]
  const docs = items.filter((i) => i.kind === 'doc') as Extract<PackItem, { kind: 'doc' }>[]
  const imgs = docs.filter((d) => urls[d.key])
  const bodies = docs.filter((d) => d.body)
  const fig = (d: (typeof docs)[number]) => `<figure><div class="im"><img src="${urls[d.key]}" alt=""></div><figcaption>${esc(d.title)}</figcaption></figure>`
  const gallery = (list: typeof docs) => (list.length ? `<div class="gal">${list.map(fig).join('')}</div>` : '')
  const introLines = intro ? intro.text.split('\n').map((l) => l.split(/\s{2,}/)) : []
  const nameLine = introLines.find((l) => l[0] === '성명')?.[1] ?? ''
  const roleLine = introLines.find((l) => l[0] === '소속·직함')?.[1] ?? ''
  const genre = introLines.find((l) => l[0] === '세부장르')?.[1] ?? ''
  const contact = introLines.filter((l) => ['휴대전화', '메일', '생년월일'].includes(l[0])).map((l) => `${l[0]} ${l[1]}`).join(' · ')
  const shortT = (t: string) => t.replace(/^.*홍보글 · /, '')
  const sub = o.subtitle ? `<div class="doc-s">${esc(o.subtitle)}</div>` : '<div class="doc-s"></div>'
  const secBlocks = (numbered = false) => secs.map((s, i) => `<div class="sec${numbered ? '' : ''}"><h2>${numbered ? `<span class="n">${String(i + 1).padStart(2, '0')}</span>` : ''}${esc(s.title)}<small>${s.blocks.length}</small></h2>${secRows(s, o)}</div>`).join('')
  const bodyBlocks = bodies.map((d) => `<div class="sec"><h2>${esc(d.title)}</h2><p>${para(d.body ?? '')}</p></div>`).join('')
  let body = ''

  if (o.template === 'profile') {
    const photo = imgs[0]
    body += `<div class="head"><div><div class="nm">${esc(nameLine || title)}</div>${roleLine ? `<div class="sub">${esc(roleLine)}</div>` : ''}${genre ? `<div class="tags"><span>${esc(genre)}</span></div>` : ''}${contact ? `<div class="meta" style="margin-top:2mm">${esc(contact)}</div>` : ''}${o.subtitle ? `<div class="meta" style="margin-top:1.5mm">${esc(o.subtitle)}</div>` : ''}</div>${photo ? `<img class="ph" src="${urls[photo.key]}" alt="">` : ''}</div>`
    texts.forEach((t, i) => { body += i === 0 ? `<div class="lead"><p>${para(t.text)}</p></div>` : `<div class="txt"><h3>${esc(shortT(t.title))}</h3><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    const rest = imgs.slice(photo ? 1 : 0)
    if (rest.length) body += `<div class="sec">${gallery(rest)}</div>`
  } else if (o.template === 'fields') {
    body += `<h1 class="doc-t">${esc(title)}</h1>${sub}`
    if (intro) {
      const photo = imgs[0]
      body += `<div class="sec"><h2>인적사항</h2><div class="info"><table class="f"><tbody>${introLines.filter((l) => l[1]).map((l) => `<tr><th>${esc(l[0])}</th><td>${esc(l[1])}</td></tr>`).join('')}</tbody></table>${photo ? `<img class="ph" src="${urls[photo.key]}" alt="">` : ''}</div></div>`
    }
    texts.forEach((t) => { body += `<div class="sec"><h2>${esc(shortT(t.title))}</h2><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    const rest = imgs.slice(intro && imgs.length ? 1 : 0)
    if (rest.length) body += `<div class="sec"><h2>사진·자료</h2>${gallery(rest)}</div>`
  } else if (o.template === 'table') {
    body += `<h1 class="doc-t">${esc(title)}</h1>${sub}<hr class="rule">`
    if (intro) body += `<div class="sec"><h2>인적사항</h2><table class="t kv"><tbody>${introLines.filter((l) => l[1]).map((l) => `<tr><th>${esc(l[0])}</th><td>${esc(l[1])}</td></tr>`).join('')}</tbody></table></div>`
    texts.forEach((t) => { body += `<div class="sec"><h2>${esc(shortT(t.title))}</h2><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    if (imgs.length) body += `<div class="sec"><h2>첨부 이미지</h2>${gallery(imgs)}</div>`
    body += `<div class="foot">${o.showDate ? `${today}<br>` : ''}<b>${ORG}</b></div>`
  } else if (o.template === 'card') {
    body += `<h1 class="doc-t">${esc(nameLine || title)}</h1>${o.subtitle || roleLine ? `<div class="doc-s">${esc([roleLine, o.subtitle].filter(Boolean).join(' · '))}</div>` : sub}`
    texts.forEach((t, i) => { body += i === 0 ? `<div class="lead"><p>${para(t.text)}</p></div>` : `<div class="txt"><h3>${esc(shortT(t.title))}</h3><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    if (imgs.length) body += `<div class="sec"><h2>사진·자료</h2>${gallery(imgs)}</div>`
  } else {
    // 소개서·도록: 전면 표지 + 본문
    body += `<div class="cover"><div class="k">BOOKCHON</div><div class="bar"></div><h1>${esc(title)}</h1><div class="s">${esc(o.subtitle || nameLine || ORG)}</div><div class="d">${o.showDate ? `${today}<br>` : ''}${ORG}</div></div>`
    body += '<div class="after">'
    const intro1 = intro ? `<p style="margin-bottom:2mm">${para(intro.text)}</p>` : ''
    if (intro || texts.length) body += `<div class="sec" style="margin-top:0"><h2>${esc(nameLine ? `${nameLine} 소개` : '소개')}</h2>${intro1}${texts.map((t) => `<div class="txt"><p>${para(t.text)}</p></div>`).join('')}</div>`
    if (o.template === 'catalog') {
      if (imgs.length) body += `<div class="sec">${gallery(imgs)}</div>`
      body += secBlocks(true) + bodyBlocks
    } else {
      body += secBlocks(true) + bodyBlocks
      if (imgs.length) body += `<div class="sec new"><h2>사진·자료</h2>${gallery(imgs)}</div>`
    }
    body += '</div>'
  }
  const gf = (FONTS.find((x) => x.k === o.font) ?? FONTS[0]).gf
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${gf}&display=swap"><style>${css(o, today)}</style><script>window.PagedConfig={auto:true}</script><script src="https://cdn.jsdelivr.net/npm/pagedjs@0.4.3/dist/paged.polyfill.js"></script></head><body>${body}</body></html>`
}
