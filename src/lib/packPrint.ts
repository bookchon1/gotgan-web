// 인쇄 디자인 — 용도별 양식(프로필 한 장 / 제출용 표 / 소개서 / 도록)
import { LOGO_H, LOGO_H_W, LOGO_V_W } from './logoData'
import { signed, isImage, secDef, type PackItem } from './promo'

export type PrintTemplate = 'profile' | 'brochure' | 'card' | 'press' | 'table' | 'fields' | 'timeline' | 'bio' | 'catalog' | 'sheet'
export interface PrintOpts {
  template: PrintTemplate
  landscape: boolean
  /** 본문 글자 크기(px). 제목·표제는 이 값에 비례해 커진다 */
  fs: number
  font: FontKey
  theme: ThemeKey
  cols: 1 | 2 | 3
  showDate: boolean
  subtitle: string
}
export type FontKey = 'gothic' | 'pretendard' | 'ibmplex' | 'nanumgothic' | 'gowundodum' | 'sunflower' | 'myeongjo' | 'nanummyeongjo' | 'gowun' | 'hahmlet' | 'songmyung' | 'blackhan' | 'dohyeon' | 'jua' | 'pen'
export const FONTS: { k: FontKey; g: string; t: string; stack: string; url: string }[] = [
  { k: 'gothic', g: '고딕체', t: '고딕 (Noto Sans)', stack: '"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;600;800&display=swap' },
  { k: 'pretendard', g: '고딕체', t: '프리텐다드', stack: '"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif', url: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css' },
  { k: 'ibmplex', g: '고딕체', t: 'IBM Plex Sans KR', stack: '"IBM Plex Sans KR","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap' },
  { k: 'nanumgothic', g: '고딕체', t: '나눔고딕', stack: '"Nanum Gothic","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Nanum+Gothic:wght@400;700;800&display=swap' },
  { k: 'gowundodum', g: '고딕체', t: '고운돋움', stack: '"Gowun Dodum","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Gowun+Dodum&display=swap' },
  { k: 'sunflower', g: '고딕체', t: '해바라기 (Sunflower)', stack: '"Sunflower","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Sunflower:wght@300;500;700&display=swap' },
  { k: 'myeongjo', g: '명조체', t: '명조 (Noto Serif)', stack: '"Noto Serif KR","Batang","AppleMyungjo",serif', url: 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;800&display=swap' },
  { k: 'nanummyeongjo', g: '명조체', t: '나눔명조', stack: '"Nanum Myeongjo","Batang",serif', url: 'https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&display=swap' },
  { k: 'gowun', g: '명조체', t: '고운바탕', stack: '"Gowun Batang","Batang",serif', url: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap' },
  { k: 'hahmlet', g: '명조체', t: '함렛 (Hahmlet)', stack: '"Hahmlet","Batang",serif', url: 'https://fonts.googleapis.com/css2?family=Hahmlet:wght@400;600;800&display=swap' },
  { k: 'songmyung', g: '명조체', t: '송명 (Song Myung)', stack: '"Song Myung","Batang",serif', url: 'https://fonts.googleapis.com/css2?family=Song+Myung&display=swap' },
  { k: 'blackhan', g: '개성체', t: '검은고딕 (제목용)', stack: '"Black Han Sans","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Black+Han+Sans&display=swap' },
  { k: 'dohyeon', g: '개성체', t: '도현', stack: '"Do Hyeon","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Do+Hyeon&display=swap' },
  { k: 'jua', g: '개성체', t: '주아', stack: '"Jua","Malgun Gothic",sans-serif', url: 'https://fonts.googleapis.com/css2?family=Jua&display=swap' },
  { k: 'pen', g: '개성체', t: '나눔 펜 손글씨', stack: '"Nanum Pen Script","Malgun Gothic",cursive', url: 'https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap' },
]
export const TEMPLATES: { g: string; k: PrintTemplate; t: string; d: string }[] = [
  { g: '소개 자료', k: 'profile', t: '프로필 요약본', d: 'A4 한 장. 이름·소개·주요 이력을 요약' },
  { g: '소개 자료', k: 'brochure', t: '인물 소개서 (표지형)', d: '전면 표지 + 번호 붙은 항목 구성. 표지 다음 장부터 쪽 번호' },
  { g: '소개 자료', k: 'card', t: '카드형 요약 자료', d: '이력 하나하나를 카드로 나란히 배치' },
  { g: '소개 자료', k: 'press', t: '보도자료', d: '보도자료 헤더·제목·본문·문의처 서식' },
  { g: '제출 서류', k: 'table', t: '경력·실적 증명표', d: '연도·내용·비고 표. 쪽이 넘어가면 머리글 반복' },
  { g: '제출 서류', k: 'fields', t: '이력서 서식 (라벨·값)', d: '인적사항과 항목별 연도·명칭·기관을 칸으로 구분' },
  { g: '제출 서류', k: 'timeline', t: '경력기술서 (연혁형)', d: '연도별 세로 타임라인' },
  { g: '제출 서류', k: 'bio', t: '약력서 (텍스트형)', d: '도록·행사 책자에 싣는 간결한 약력' },
  { g: '사진·도록', k: 'catalog', t: '작품 도록 (표지형)', d: '표지 + 사진을 크게, 설명은 캡션으로' },
  { g: '사진·도록', k: 'sheet', t: '사진 대지', d: '사진과 설명 칸을 표로. 증빙·결과보고서 첨부용' },
]
export type ThemeKey = string
// 회사소개서 톤의 절제된 20색: 강조색 / 표지·제목 진한색 → 연한 바탕·선은 강조색에서 계산
const mix = (hex: string, w: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - w) + 255 * w).toString(16).padStart(2, '0')).join('')
const th = (k: string, t: string, ac: string, ac2: string) => ({ k, t, ac, ac2, soft: mix(ac, 0.9), line: mix(ac, 0.74) })
export const THEMES: { k: ThemeKey; t: string; ac: string; ac2: string; soft: string; line: string }[] = [
  th('sage', '세이지', '#5F7753', '#34452D'), th('green', '포레스트', '#2C6049', '#1B3D2E'),
  th('moss', '모스', '#6E7A3A', '#3F4720'), th('mint', '민트', '#3E8E7E', '#1F5247'),
  th('teal', '딥틸', '#14656D', '#0A3E44'), th('ocean', '오션', '#1F6F8B', '#0F4256'),
  th('navy', '네이비', '#28497A', '#14284A'), th('indigo', '인디고', '#3F4A8A', '#232B58'),
  th('lavender', '라벤더', '#7A6FA0', '#473F68'), th('plum', '플럼', '#5E3A6B', '#3A2143'),
  th('wine', '와인', '#7C2D3D', '#4F1824'), th('rose', '더스티로즈', '#A0566A', '#632F3B'),
  th('terra', '테라코타', '#B35A3C', '#6E321F'), th('amber', '앰버', '#A8741A', '#6B4608'),
  th('gold', '브랜드 금', '#8C6E17', '#5C4709'), th('mocha', '모카', '#6E4B2E', '#412B17'),
  th('taupe', '토프', '#8A7968', '#51463B'), th('steel', '스틸', '#5B7083', '#33414E'),
  th('slate', '슬레이트', '#3E4C59', '#1F2933'), { k: 'mono', t: '차콜(흑백)', ac: '#2b2b2b', ac2: '#111111', soft: '#f2f2f2', line: '#c8c8c8' },
]

export const DEFAULT_OPTS: PrintOpts = { template: 'profile', landscape: false, fs: 13, font: 'gothic', theme: 'sage', cols: 2, showDate: true, subtitle: '' }
/** 선택한 내용에 맞는 양식을 먼저 골라 준다 */
export function suggestTemplate(items: PackItem[]): PrintTemplate {
  const imgs = items.filter((i) => i.kind === 'doc' && isImage(i.file_name)).length
  const secs = items.filter((i) => i.kind === 'sec').length
  if (imgs >= 4 && imgs >= secs * 2) return 'catalog'
  if (secs >= 3 || items.length >= 7) return 'brochure'
  return 'profile'
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const para = (s: string) => esc(s).replace(/\n/g, '<br>')

/** 선택한 이미지의 임시 주소 (미리보기·인쇄용, 1시간) */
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


const BB_LABEL: Partial<Record<PrintTemplate, string>> = { profile: 'Profile', press: 'Press Release', card: 'Summary', table: 'Career Record', fields: 'Resume', timeline: 'Career Statement', bio: 'Biography', sheet: 'Photo Sheet' }
const ORG = '북촌불교미술보존연구소'
const MT = 15, MB = 18, MH = 15 // 용지 여백(mm): 위·아래(쪽 번호 자리 포함)·좌우

function css(o: PrintOpts, today: string): string {
  const base = o.fs
  const fnt = FONTS.find((x) => x.k === o.font) ?? FONTS[0]
  const tm = THEMES.find((x) => x.k === o.theme) ?? THEMES[0]
  const { ac, ac2, soft, line } = tm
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
  .brandbar{display:flex;align-items:flex-end;justify-content:space-between;padding-bottom:2.8mm;margin-bottom:8mm;background:linear-gradient(to right,#C8A42E 0,#C8A42E 18mm,${ac} 18mm,${ac} 100%) left bottom/100% 1.3pt no-repeat}
  .brandbar img{height:6.2mm;width:auto${o.theme === 'mono' ? ';filter:grayscale(1)' : ''}}
  .brandbar .bl{text-align:right;font-size:7pt;letter-spacing:.22em;color:#8a8a8a;line-height:1.5;text-transform:uppercase}
  .att table{width:100%;border-collapse:collapse;font-size:.92em}
  .att th{background:${soft};color:${ac2};text-align:left;font-weight:700;padding:1.4mm 3mm;border:.5pt solid ${line}}
  .att td{padding:1.4mm 3mm;border:.5pt solid ${line};vertical-align:top}
  .att td.n{width:11%;text-align:center;color:#666}
  .gal img,.bimg img,.head .ph,.info .ph{border-radius:2.2mm}
  .card,.pr-box,.im{border-radius:2.6mm}
  .meta{color:#6b6b6b;font-size:.86em}
  .m{color:#6b6b6b;font-size:.86em}
  .mp{display:inline-block;max-width:100%;vertical-align:baseline}
  h2{break-after:avoid;page-break-after:avoid}
  /* 화면 미리보기: 실제 A4 쪽처럼 나열 (인쇄에는 적용 안 됨) */
  @media screen{
    html{background:#cdd2cf}
    .pagedjs_pages{display:flex;flex-direction:column;align-items:center;padding:8mm 0 12mm}
    .pagedjs_page{background:#fff;margin-bottom:8mm;box-shadow:0 2px 16px rgba(0,0,0,.28)}
    .pagedjs_page_content [contenteditable]{outline:none}
    .pagedjs_page_content:hover{outline:1px dashed rgba(44,96,73,.35);outline-offset:-1px}
    .pagedjs_page_content:focus-within{outline:1.5px solid ${ac};outline-offset:-1px}
    ::selection{background:rgba(44,96,73,.25)}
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
  .wk{break-inside:auto;page-break-inside:auto}
  .wk.fit,.fr.fit,.item.fit{break-inside:avoid;page-break-inside:avoid}
  .wk .r{break-after:avoid;page-break-after:avoid}
  .bimg{display:block;font-size:0;line-height:0;orphans:1;widows:1;margin:1.4mm 0 1.6mm}
  .bimg img{display:inline-block;vertical-align:top;margin:0 2mm 2mm 0;height:${o.cols === 1 ? 70 : o.cols === 2 ? 44 : 30}mm;width:auto;max-width:100%;object-fit:contain;background:${soft};border:.4pt solid ${line}}
  .gal{margin:2mm 0 0}
  .grow{display:flex;gap:3mm;margin-bottom:3.5mm;break-inside:avoid;page-break-inside:avoid}
  .gal figure{flex:1 1 0;min-width:0}
  .gal figure.e{visibility:hidden}
  .gal .im{height:${gh}mm;background:${soft};display:flex;align-items:center;justify-content:center;overflow:hidden}
  .gal img{max-width:100%;max-height:100%;object-fit:contain;display:block}
  .gal figcaption{font-size:.82em;color:#444;margin-top:1.2mm;line-height:1.35}
  ${o.template === 'profile' ? `
  .head{display:flex;gap:6mm;align-items:flex-start;padding-top:1mm;margin-bottom:6mm}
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
  .fr{margin:0 0 4mm}
  .fr table.f{break-inside:avoid;page-break-inside:avoid;break-after:avoid;page-break-after:avoid}
  .frp{margin-top:2mm}
  table.f tr.sp{break-inside:auto;page-break-inside:auto}
  .fr .no{display:inline-block;background:${ac};color:#fff;font-size:.78em;font-weight:700;padding:0 2.4mm;border-radius:2px 2px 0 0;line-height:1.55}
  .fr table.f th{width:19%}
  table.f tr{break-inside:avoid;page-break-inside:avoid}
  .nl .it{display:flex;gap:2.2mm;padding:.5mm 0;break-inside:avoid;page-break-inside:avoid}
  .nl .no{flex:none;min-width:1.7em;color:${ac};font-weight:700;font-variant-numeric:tabular-nums}
  .nl .tx{min-width:0}
  .nl .tx .m{margin-left:1mm}
  .nl .tx .meta{margin-top:.4mm}
  table.f td.cat-more{color:#888}
  table.f th small{display:block;font-weight:400;color:#888;margin-top:.8mm}` : ''}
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
  .doc-t{font-size:1.9em;font-weight:800;color:${ac2};padding-top:0;margin-bottom:1.5mm}
  .doc-s{color:#555;margin-bottom:5mm}
  .crow{display:flex;gap:3.2mm;margin-bottom:3.2mm;break-inside:avoid;page-break-inside:avoid}
  .card{flex:1 1 0;min-width:0}
  .card>div{height:100%;border:.6pt solid ${line};border-top:2.4pt solid ${ac};border-radius:0 0 3px 3px;padding:2.6mm 3.2mm 2.8mm;min-height:19mm;background:#fff}
  .card .y{display:inline-block;color:${ac};font-weight:800;font-size:.85em;letter-spacing:.03em}
  .card .tt{font-weight:700;line-height:1.38;margin-top:.4mm}
  .card .m{margin-top:.8mm}
  .card p{margin-top:1.4mm;font-size:.88em;color:#444;line-height:1.5}` : ''}

  ${o.template === 'timeline' ? `
  .doc-t{font-size:1.9em;font-weight:800;color:${ac2};padding-top:0;margin-bottom:1.5mm}
  .doc-s{color:#555;margin-bottom:5mm}
  .tl-row{display:flex;break-inside:avoid;page-break-inside:avoid}
  .tl-y{flex:none;width:25mm;white-space:nowrap;text-align:right;padding-right:4.6mm;font-weight:700;color:${ac};font-variant-numeric:tabular-nums}
  .tl-c{flex:1;border-left:1.2pt solid ${line};padding:0 0 2.8mm 5mm;position:relative}
  .tl-c::before{content:"";position:absolute;left:-3.6pt;top:.62em;width:6pt;height:6pt;border-radius:50%;background:${ac}}
  .tl-ph{margin-left:25mm;border-left:1.2pt solid ${line};padding:0 0 3mm 5mm}
  .tl-c b{font-weight:600}
  .tl-c .m{margin-left:2.4mm}` : ''}
  ${o.template === 'bio' ? `
  .bio-h{text-align:center;margin:2mm 0 9mm}
  .bio-h .nm{font-size:2em;font-weight:800;letter-spacing:.32em;color:${ac2}}
  .bio-h .sub{margin-top:2.5mm;color:#444}
  .bio-h .bar{width:14mm;height:2pt;background:${ac};margin:4.5mm auto 0}
  .sec h2{text-align:center;font-size:1.02em;letter-spacing:.35em;color:${ac2};border:0;margin-bottom:3mm}
  .sec h2::before{display:none}
  .sec h2 small{display:none}
  .r{line-height:1.75;padding:.3mm 0}
  .r .y{color:${ac2};min-width:3.4em}` : ''}
  ${o.template === 'press' ? `
  .pr-top{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2.2pt solid #111;padding-bottom:2.2mm}
  .pr-top b{font-size:1.5em;letter-spacing:.55em;font-weight:800}
  .pr-top span{color:#444;font-size:.88em}
  .pr-t{font-size:2.05em;font-weight:800;line-height:1.3;margin:8mm 0 2.5mm;color:${ac2}}
  .pr-s{border-left:3pt solid ${ac};padding:.5mm 0 .5mm 3.5mm;color:#333;font-size:1.06em;margin-bottom:6.5mm}
  .pr-b p{margin:0 0 3.2mm;text-align:justify}
  .pr-box{border:.7pt solid #8a8a8a;background:${soft};padding:3mm 4.5mm;margin-top:7mm;font-size:.92em;line-height:1.75;break-inside:avoid}
  .pr-box b{margin-right:3mm}` : ''}
  ${o.template === 'sheet' ? `
  .doc-t{text-align:center;font-size:1.75em;font-weight:800;letter-spacing:.4em;margin:1mm 0 2mm}
  .doc-s{text-align:center;color:#444;margin-bottom:5mm;min-height:1.2em}
  table.ps{width:100%;border-collapse:collapse;table-layout:fixed}
  table.ps td{border:.7pt solid #444;padding:2mm;vertical-align:top}
  table.ps tr{break-inside:avoid;page-break-inside:avoid}
  table.ps .im{height:${gh}mm;display:flex;align-items:center;justify-content:center;background:#fafafa}
  table.ps .im img{max-width:100%;max-height:100%;object-fit:contain}
  table.ps .cap{margin-top:1.6mm;font-size:.88em;border-top:.5pt solid #999;padding-top:1.3mm;line-height:1.4}
  table.ps .cap b{margin-right:2mm}
  .foot{margin-top:7mm;text-align:right;color:#222;line-height:1.9}` : ''}
  ${o.template === 'brochure' || o.template === 'catalog' ? `
  .cover{page:cover;height:${phh - 0.6}mm;background:${ac2};color:#fff;padding:${o.landscape ? '24mm 26mm 16mm' : '30mm 24mm 18mm'};display:flex;flex-direction:column;position:relative;overflow:hidden}
  .cover::before{content:"";position:absolute;right:${o.landscape ? 26 : 24}mm;top:0;width:.8pt;height:${o.landscape ? 38 : 52}mm;background:#C8A42E}
  .cover .lg{display:block;width:${o.landscape ? 96 : 58}mm;height:auto;position:relative}
  .cover .ck{position:absolute;right:${o.landscape ? 26 : 24}mm;top:${o.landscape ? 44 : 58}mm;margin-right:-1.2mm;font-size:7pt;letter-spacing:.3em;color:rgba(255,255,255,.55);writing-mode:vertical-rl}
  .cover .mid{margin:auto 0;position:relative}
  .cover .ey{font-size:.82em;letter-spacing:.34em;color:#D9BC5A;font-weight:600;margin-bottom:4mm}
  .cover .bar{width:16mm;height:2.4pt;background:#C8A42E;margin:0 0 9mm}
  .cover h1{font-size:${o.landscape ? 3.2 : 3.6}em;line-height:1.2;font-weight:800;margin:0 0 5mm;letter-spacing:.01em;max-width:88%}
  .cover .s{font-size:1.18em;color:rgba(255,255,255,.88);font-weight:400}
  .cover .s2{font-size:.95em;margin-top:1.5mm;color:rgba(255,255,255,.62)}
  .cover .d{font-size:.82em;color:rgba(255,255,255,.7);line-height:1.8;border-top:.5pt solid rgba(255,255,255,.28);padding-top:4mm;display:flex;justify-content:space-between;position:relative}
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
/** 사진 묶음이 한 쪽 안에 들어가면 true — 들어가면 제목+사진을 한 덩어리로 묶어 쪽 끝에서 제목만 떨어지지 않게 한다 */
function fitsPage(html: string, o: PrintOpts): boolean {
  const n = (html.match(/<img/g) ?? []).length
  if (!n) return true
  const ph = (o.landscape ? 210 : 297) - MT - MB
  const gh = o.cols === 1 ? Math.round(ph * 0.82) : Math.round(ph / (o.landscape ? 3 : o.cols === 2 ? 4 : 5) - 10)
  return Math.ceil(n / o.cols) * (gh + 3) + 16 < ph * 0.92
}
/** 부가정보(기관 · 번호 …)는 ' · ' 단위로만 줄이 바뀌고, 한 덩어리("제 0719호")는 중간에서 끊기지 않게 한다 */
const mp = (m: string | null | undefined, sep = ' · ') => (m ?? '').split(sep).map((x) => x.trim()).filter(Boolean).map((x) => `<span class="mp">${esc(x)}</span>`).join(sep)
const nrm = (t: string) => t.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()
function secRows(it: Sec, o: PrintOpts, thumbs: (title: string) => string = () => ''): string {
  const rows = it.blocks
  const T = (b: (typeof rows)[number]) => thumbs(b.title ?? b.head)
  const noYear = rows.every((b) => !b.year) // 연도가 없는 분류(작품 등)는 연도 칸을 없애 글·사진을 왼쪽 선에 맞춘다
  const yw = Math.max(0, ...rows.map((b) => (b.year ?? '').length)) // 연도 칸 너비를 가장 긴 값에 맞춰 날짜 없는 줄도 제목이 같은 세로선에 서게 한다
  const line0 = (b: (typeof rows)[number]) => `<div class="r">${noYear ? '' : `<span class="y" style="width:${yw}ch;min-width:3.7em">${esc(b.year ?? '')}</span>`}<span class="t"><b>${esc(b.title ?? b.head)}</b>${b.meta ? ` <span class="m">${mp(b.meta)}</span>` : ''}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}</span></div>`
  const line = (b: (typeof rows)[number]) => { const t = T(b); return t ? `<div class="wk${fitsPage(t, o) ? ' fit' : ''}">${line0(b)}${t}</div>` : line0(b) }
  if (o.template === 'table') {
    return `<table class="t"><thead><tr><th>연도</th><th>내용</th><th>비고</th></tr></thead><tbody>${rows.map((b) =>
      `<tr><td class="y">${esc(b.year ?? '')}</td><td>${esc(b.title ?? b.head)}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}</td><td class="m">${mp(b.meta)}</td></tr>`).join('')}</tbody></table>${rows.map((b) => T(b)).join('')}`
  }
  if (o.template === 'card') {
    return `<div class="cards">${Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => rows.slice(i * 2, i * 2 + 2)).map((pair) => `<div class="crow">${pair.map((b) => `<div class="card"><div>${b.year ? `<span class="y">${esc(b.year)}</span>` : ''}<div class="tt">${esc(b.title ?? b.head)}</div>${b.meta ? `<div class="m">${mp(b.meta)}</div>` : ''}${b.body ? `<p>${para(b.body)}</p>` : ''}</div></div>`).join('')}${pair.length < 2 ? '<div class="card"></div>' : ''}</div>${pair.map((b) => T(b)).join('')}`).join('')}</div>`
  }
  if (o.template === 'timeline') {
    return rows.map((b) => `<div class="tl-row"><div class="tl-y">${esc(b.year ?? '')}</div><div class="tl-c"><b>${esc(b.title ?? b.head)}</b>${b.meta ? ` <span class="m">${mp(b.meta)}</span>` : ''}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}</div></div>${T(b) ? `<div class="tl-ph">${T(b)}</div>` : ''}`).join('')
  }
  if (o.template === 'profile') {
    if (rows.length > 4 && rows.length <= 28 && !rows.some((b) => T(b))) {
      const half = Math.ceil(rows.length / 2)
      return `<div class="cols"><div>${rows.slice(0, half).map(line).join('')}</div><div>${rows.slice(half).map(line).join('')}</div></div>`
    }
    return rows.map(line).join('')
  }
  if (rows.some((b) => b.body)) {
    return rows.map((b) => `<div class="item${fitsPage(T(b), o) ? ' fit' : ''}"><b>${esc(b.title ?? b.head)}</b> <span class="m">${mp([b.year, b.meta].filter(Boolean).join(' · '))}</span>${b.body ? `<p>${para(b.body)}</p>` : ''}${T(b)}</div>`).join('')
  }
  return rows.map(line).join('')
}

/** 선택한 자료 → 인쇄용 HTML (한 문서, A4 쪽 나눔은 paged.js 가 처리). urls 는 signImages 결과 */
export function buildPrintHtml(items: PackItem[], title: string, o: PrintOpts, urls: Record<string, string>): string {
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  const intro = items.find((i) => i.kind === 'intro') as Extract<PackItem, { kind: 'intro' }> | undefined
  const texts = items.filter((i) => i.kind === 'text') as Extract<PackItem, { kind: 'text' }>[]
  const secs = items.filter((i) => i.kind === 'sec') as Sec[]
  const docs = items.filter((i) => i.kind === 'doc') as Extract<PackItem, { kind: 'doc' }>[]
  const imgsAll = docs.filter((d) => urls[d.key])
  // 이력 항목과 같은 이름의 폴더에서 온 사진은 그 항목 아래에 붙여 인쇄하고, 따로 모은 사진면에서는 뺀다 (사진 대지·도록 제외)
  const bind = o.template !== 'sheet' && o.template !== 'catalog'
  const titleSet = new Set(secs.flatMap((s) => s.blocks.map((b) => nrm(b.title ?? b.head))))
  const owned = (d: (typeof docs)[number]) => bind && !!d.folder && titleSet.has(nrm(d.folder))
  // 인물 사진(맨 위 증명·프로필 사진)은 이름·폴더에 프로필/증명/인물/얼굴 이 들어간 사진을 우선 쓴다
  const isPortrait = (d: (typeof docs)[number]) => /프로필|증명|인물|얼굴|portrait|profile|id.?photo/i.test(`${d.title} ${d.file_name ?? ''} ${d.folder ?? ''}`) ? 1 : 0
  const imgs = imgsAll.filter((d) => !owned(d)).sort((a, b) => isPortrait(b) - isPortrait(a))
  const thumbs = (title: string) => {
    if (!bind) return ''
    const list = imgsAll.filter((d) => d.folder && nrm(d.folder) === nrm(title))
    return list.length ? `<div class="bimg">${list.map((d) => `<img src="${urls[d.key]}" alt="${esc(d.title)}">`).join('')}</div>` : ''
  }
  const bodies = docs.filter((d) => d.body)
  const fig = (d: (typeof docs)[number]) => `<figure><div class="im"><img src="${urls[d.key]}" alt=""></div><figcaption>${esc(d.title)}</figcaption></figure>`
  const chunk = <T,>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
  const gallery = (list: typeof docs) => (list.length ? `<div class="gal">${chunk(list.map(fig), o.cols).map((r) => `<div class="grow">${r.join('')}${'<figure class="e"></figure>'.repeat(o.cols - r.length)}</div>`).join('')}</div>` : '')
  const introLines = intro ? intro.text.split('\n').map((l) => l.split(/\s{2,}/)) : []
  const nameLine = introLines.find((l) => l[0] === '성명')?.[1] ?? ''
  const roleLine = introLines.find((l) => l[0] === '소속·직함')?.[1] ?? ''
  const genre = introLines.find((l) => l[0] === '세부장르')?.[1] ?? ''
  const contact = introLines.filter((l) => ['휴대전화', '메일', '생년월일'].includes(l[0])).map((l) => `${l[0]} ${l[1]}`).join(' · ')
  const shortT = (t: string) => t.replace(/^.*홍보글 · /, '')
  const sub = o.subtitle ? `<div class="doc-s">${esc(o.subtitle)}</div>` : '<div class="doc-s"></div>'
  const secBlocks = (numbered = false) => secs.map((s, i) => `<div class="sec${numbered ? '' : ''}"><h2>${numbered ? `<span class="n">${String(i + 1).padStart(2, '0')}</span>` : ''}${esc(s.title)}<small>${s.blocks.length}</small></h2>${secRows(s, o, thumbs)}</div>`).join('')
  const bodyBlocks = bodies.map((d) => `<div class="sec"><h2>${esc(d.title)}</h2><p>${para(d.body ?? '')}</p></div>`).join('')
  let body = ''
  if (o.template !== 'brochure' && o.template !== 'catalog') body += `<div class="brandbar"><img src="${LOGO_H}" alt="${ORG}"><div class="bl">${BB_LABEL[o.template] ?? ''}${o.showDate && o.template !== 'profile' ? `<br>${today}` : ''}</div></div>`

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
    // 같은 분류는 한 칸에 1. 2. 3. 으로 묶는다 (이력서 서식). 항목이 많으면 10개 단위로 나눠 쪽을 넘길 수 있게 한다
    const works = secs.filter((sc) => sc.section === 'work')
    const grouped = secs.filter((sc) => sc.section !== 'work')
    // 작품은 작품마다 따로 표(필드 목록)로 보여준다
    works.forEach((sc) => {
      body += `<div class="sec"><h2>${esc(secDef(sc.section).t)}</h2>${sc.blocks.map((b, i) => `<div class="fr${fitsPage(thumbs(b.title ?? b.head), o) ? ' fit' : ''}"><span class="no">${String(i + 1).padStart(2, '0')}</span><table class="f"><tbody>${(b.fields?.length ? b.fields : [['명칭', b.title ?? b.head] as [string, string]]).map(([l, v]) => `<tr><th>${esc(l)}</th><td>${para(v)}</td></tr>`).join('')}</tbody></table>${thumbs(b.title ?? b.head) ? `<div class="frp">${thumbs(b.title ?? b.head)}</div>` : ''}</div>`).join('')}</div>`
    })
    if (grouped.length) {
      const per = (b: (typeof secs)[number]['blocks'][number]) => thumbs(b.title ?? b.head) ? 1 : 10
      const rowsHtml = grouped.flatMap((sc) => {
        const label = secDef(sc.section).t
        const chunks: (typeof sc.blocks)[] = []
        for (let i = 0; i < sc.blocks.length;) { const n = per(sc.blocks[i]); chunks.push(sc.blocks.slice(i, i + n)); i += n }
        let no = 0
        return chunks.map((ch, ci) => `<tr${ch.some((b) => thumbs(b.title ?? b.head)) ? ' class="sp"' : ''}><th>${esc(label)}${ci ? '<small>(계속)</small>' : `<small>${sc.blocks.length}건</small>`}</th><td class="nl">${ch.map((b) => {
          no++
          const sub = [b.year, b.meta].filter(Boolean).join(' · ')
          return `<div class="it"><span class="no">${no}.</span><span class="tx">${esc(b.title ?? b.head)}${sub ? `<span class="m">(${mp(sub)})</span>` : ''}${b.body ? `<div class="meta">${para(b.body)}</div>` : ''}${thumbs(b.title ?? b.head)}</span></div>`
        }).join('')}</td></tr>`)
      })
      body += `<div class="sec"><h2>경력·실적</h2><table class="f"><tbody>${rowsHtml.join('')}</tbody></table></div>`
    }
    body += bodyBlocks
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
  } else if (o.template === 'timeline') {
    body += `<h1 class="doc-t">${esc(nameLine || title)}</h1>${o.subtitle || roleLine ? `<div class="doc-s">${esc([roleLine, o.subtitle].filter(Boolean).join(' · '))}</div>` : sub}`
    texts.forEach((t, i) => { body += i === 0 ? `<div class="lead"><p>${para(t.text)}</p></div>` : `<div class="txt"><h3>${esc(shortT(t.title))}</h3><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    if (imgs.length) body += `<div class="sec"><h2>사진·자료</h2>${gallery(imgs)}</div>`
  } else if (o.template === 'bio') {
    body += `<div class="bio-h"><div class="nm">${esc(nameLine || title)}</div>${roleLine || o.subtitle ? `<div class="sub">${esc([roleLine, o.subtitle].filter(Boolean).join(' · '))}</div>` : ''}<div class="bar"></div></div>`
    texts.forEach((t) => { body += `<div class="txt" style="text-align:justify"><p>${para(t.text)}</p></div>` })
    body += secBlocks() + bodyBlocks
    if (imgs.length) body += `<div class="sec">${gallery(imgs)}</div>`
  } else if (o.template === 'press') {
    body += `<div class="pr-top"><b>보 도 자 료</b><span>${o.showDate ? `배포일 ${today} · ` : ''}즉시 배포 가능</span></div><div class="pr-t">${esc(title)}</div>${o.subtitle ? `<div class="pr-s">${esc(o.subtitle)}</div>` : ''}`
    body += `<div class="pr-b">${texts.map((t) => `<p>${para(t.text)}</p>`).join('')}</div>`
    if (intro) body += `<div class="sec"><h2>${esc(nameLine ? `${nameLine} 소개` : '소개')}</h2><p>${para(intro.text)}</p></div>`
    body += secBlocks() + bodyBlocks
    if (imgs.length) body += `<div class="sec"><h2>사진</h2>${gallery(imgs)}</div>`
    body += `<div class="pr-box"><b>문의</b>${ORG}${contact ? `<br><b>연락처</b>${esc(contact)}` : ''}</div>`
  } else if (o.template === 'sheet') {
    body += `<h1 class="doc-t">사진 대지</h1>${sub}`
    if (imgs.length) {
      const cells = imgs.map((d, i) => `<td><div class="im"><img src="${urls[d.key]}" alt=""></div><div class="cap"><b>사진 ${String(i + 1).padStart(2, '0')}</b>${/^사진\s*\d+$/.test(d.title.trim()) ? '' : esc(d.title)}</div></td>`)
      while (cells.length % o.cols) cells.push('<td></td>')
      const trs: string[] = []
      for (let i = 0; i < cells.length; i += o.cols) trs.push(`<tr>${cells.slice(i, i + o.cols).join('')}</tr>`)
      body += `<table class="ps"><tbody>${trs.join('')}</tbody></table>`
    } else body += '<p class="meta">선택한 사진이 없습니다.</p>'
    body += `<div class="foot">${o.showDate ? `${today}<br>` : ''}<b>${ORG}</b></div>`
  } else {
    // 소개서·도록: 전면 표지 + 본문
    const generic = !title || title === '홍보자료'
    const label = o.template === 'catalog' ? '작품 도록' : nameLine ? '인물 소개서' : '소개서'
    const h1 = generic && nameLine ? nameLine : title
    const subs = generic && nameLine ? [roleLine, o.subtitle] : [nameLine, roleLine, o.subtitle]
    body += `<div class="cover"><img class="lg" src="${o.landscape ? LOGO_H_W : LOGO_V_W}" alt="${ORG}"><div class="ck">${o.template === 'catalog' ? 'CATALOGUE' : 'PROFILE'}</div><div class="mid"><div class="ey">${esc(label)}</div><div class="bar"></div><h1>${esc(h1)}</h1>${subs.filter(Boolean).map((x, k) => `<div class="s${k ? ' s2' : ''}">${esc(x)}</div>`).join('') || `<div class="s">${ORG}</div>`}</div><div class="d"><span>${ORG}</span><span>${o.showDate ? today : ''}</span></div></div>`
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
  // HWP·PDF 처럼 화면에서 인쇄할 수 없는 파일도 선택했다면 문서 끝에 목록으로 남긴다
  const att = unprintable(items) as Extract<PackItem, { kind: 'doc' }>[]
  if (att.length) {
    const sect = `<div class="sec att"><h2>첨부 자료 <small>${att.length}</small></h2><table><thead><tr><th style="width:11%">번호</th><th>파일명</th><th style="width:24%">구분</th></tr></thead><tbody>${att.map((d, i) => `<tr><td class="n">${i + 1}</td><td>${esc(d.file_name ?? d.title)}</td><td>${esc(d.folder ?? '')}</td></tr>`).join('')}</tbody></table><p class="meta" style="margin-top:2mm">※ 위 파일은 원본 파일(한글·PDF)이라 이 문서에는 인쇄되지 않습니다.</p></div>`
    if (o.template === 'brochure' || o.template === 'catalog') body = body.replace(/<\/div>$/, sect + '</div>')
    else body += sect
  }
  const fontUrl = (FONTS.find((x) => x.k === o.font) ?? FONTS[0]).url
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="${fontUrl}"><style>${css(o, today)}</style><script>window.PagedConfig={auto:true,after:function(){document.querySelectorAll('.pagedjs_page_content').forEach(function(e){e.setAttribute('contenteditable','true');e.setAttribute('spellcheck','false')});var d=false;document.addEventListener('input',function(){if(!d){d=true;parent.postMessage({pv:'dirty'},'*')}});document.addEventListener('paste',function(ev){ev.preventDefault();var t=(ev.clipboardData||window.clipboardData).getData('text/plain');document.execCommand('insertText',false,t)});parent.postMessage({pv:'ready'},'*')}}</script><script src="https://cdn.jsdelivr.net/npm/pagedjs@0.4.3/dist/paged.polyfill.js"></script></head><body>${body}</body></html>`
}
