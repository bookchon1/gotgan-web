// 나라장터 입찰공고 자동 수집 (Vercel 서버리스 함수)
//  · 매일 아침 Vercel Cron 이 GET 으로 호출(Authorization: Bearer CRON_SECRET)
//  · 입찰관리 화면의 "지금 가져오기" 버튼은 로그인 토큰으로 POST (관리자·미술·경영지원만)
//  업종코드 6475(전문국가유산수리업 단청공사업), 1127(전문국가유산수리업) 공고 중
//  아직 마감되지 않은 것을 art_bids 에 '검토' 상태로 넣는다. 이미 있는 공고번호는 건너뛴다.
// 필요 환경변수: G2B_SERVICE_KEY(공공데이터포털 Decoding 인증키), SUPABASE_SERVICE_ROLE_KEY,
//               CRON_SECRET(자동 실행용), VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
import { createClient } from '@supabase/supabase-js'

export const config = { maxDuration: 60 }

// 공공데이터포털 개발계정 화면의 End Point 는 .../ad/BidPublicInfoService02 — 안 되면 이전 주소로 한 번 더 시도
const BASES = (process.env.G2B_BASE_URL ? [{ base: process.env.G2B_BASE_URL, suf: '02' }] : []).concat([
  { base: 'https://apis.data.go.kr/1230000/ad/BidPublicInfoService02', suf: '02' }, // 새 서비스: 오퍼레이션 이름 끝에 02
  { base: 'https://apis.data.go.kr/1230000/ad/BidPublicInfoService', suf: '' }, // 이전 주소(예비)
])
let goodBase = null
let trace = [] // 진단용: 호출마다 결과코드·건수를 남긴다
const OPS = [
  ['공사', 'getBidPblancListInfoCnstwkPPSSrch'],
  ['용역', 'getBidPblancListInfoServcPPSSrch'],
]
const CODES = (process.env.G2B_INDUSTRY_CODES || '6475,1127').split(',').map((s) => s.trim()).filter(Boolean)
const WINDOW_DAYS = 7 // 이 서비스는 한 번에 조회 가능한 기간이 짧아 7일씩 나눠 조회한다

const pad = (n) => String(n).padStart(2, '0')
const kst = (ms) => new Date(ms + 9 * 3600_000)
const stamp = (d, end) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${end ? '2359' : '0000'}`
const num = (v) => { const n = Math.round(Number(String(v ?? '').replace(/,/g, ''))); return Number.isFinite(n) ? n : 0 }
const str = (v) => (v == null ? '' : String(v).trim())

async function call(op, params, key) {
  const qs = new URLSearchParams({ serviceKey: key, type: 'json', inqryDiv: '1', numOfRows: '200', ...params })
  const errs = []
  for (const { base, suf } of goodBase ? [goodBase] : BASES) {
    const tag = base.split('/').pop()
    const r = await fetch(`${base}/${op}${suf}?${qs}`, { headers: { accept: 'application/json' } })
    const txt = await r.text()
    let j
    try { j = JSON.parse(txt) } catch {
      errs.push(`[${tag}] JSON 아님(${r.status}) ${txt.slice(0, 120).replace(/\s+/g, ' ')}`)
      continue // 주소가 맞지 않으면 다음 주소로
    }
    // 정상 응답은 {response:{header,body}}. 오류는 다른 모양(예: {"nkoneps...ResponseError":{header}} 이나 {header,body})으로 올 수 있어 둘 다 찾는다.
    let root = j?.response || j
    if (root && !root.header) root = Object.values(j || {}).find((v) => v && typeof v === 'object' && v.header) || root
    const head = root?.header
    const bodyX = root?.body
    trace.push({ op: op.replace('getBidPblancListInfo', '').replace('PPSSrch', ''), ind: params.indstrytyCd || '전체', win: String(params.inqryBgnDt || '').slice(0, 8), base: base.split('/').pop(), code: head?.resultCode, msg: head?.resultMsg, total: bodyX?.totalCount })
    if (!head && !bodyX) {
      errs.push(`[${tag}] ${txt.slice(0, 200).replace(/\s+/g, ' ')}`)
      continue
    }
    if (head && head.resultCode && head.resultCode !== '00') {
      if (head.resultCode === '03') { goodBase = { base, suf }; return { items: [], total: 0 } } // 데이터 없음
      errs.push(`[${tag}] ${head.resultCode} ${head.resultMsg}`)
      continue
    }
    goodBase = { base, suf }
    const body = bodyX
    let items = body?.items
    if (items && !Array.isArray(items)) items = items.item ?? []
    if (items && !Array.isArray(items)) items = [items]
    return { items: items || [], total: Number(body?.totalCount || 0) }
  }
  throw new Error(`${op.replace('getBidPblancListInfo', '')}: ${errs.join(' || ') || '응답 없음'}`)
}

async function fetchAll(op, code, bgn, end, key) {
  const out = []
  for (let page = 1; page <= 10; page++) {
    const { items, total } = await call(op, { indstrytyCd: code, inqryBgnDt: bgn, inqryEndDt: end, pageNo: String(page) }, key)
    // 업종 필터가 무시되면 전체 공고가 쏟아지므로(수천 건) 등록하지 않고 멈춘다
    if (total > 400) throw new Error(`${op}: 업종 필터(${code})가 적용되지 않은 것 같습니다(7일간 ${total}건) — 등록하지 않음`)
    out.push(...items)
    if (out.length >= total || items.length === 0) break
  }
  return out
}

function toRow(it, kind, code) {
  const no = str(it.bidNtceNo)
  if (!no) return null
  const close = str(it.bidClseDt) // 2026-12-30 10:00:00
  const post = str(it.bidNtceDt)
  return {
    bid_no: no,
    source: 'g2b',
    industry_cd: code,
    title: str(it.bidNtceNm) || `(공고명 없음) ${no}`,
    client: str(it.ntceInsttNm) || str(it.dminsttNm) || null,
    notice_url: str(it.bidNtceDtlUrl) || str(it.bidNtceUrl) || null,
    notice_date: post.slice(0, 10) || null,
    due_date: close.slice(0, 10) || null,
    due_time: close.slice(11, 16) || null,
    est_amount: num(it.presmptPrce) || num(it.asignBdgtAmt),
    method: str(it.sucsfbidMthdNm) || str(it.bidMethdNm) || str(it.cntrctCnclsMthdNm) || null,
    status: '검토',
    memo: `나라장터 자동 수집 · ${kind} · 업종 ${code}${it.dminsttNm ? ` · 수요기관 ${str(it.dminsttNm)}` : ''}`,
    _close: close,
  }
}

async function run(days, key, db, keyInfo) {
  const now = Date.now()
  const nowKst = kst(now)
  const nowStr = `${nowKst.getUTCFullYear()}-${pad(nowKst.getUTCMonth() + 1)}-${pad(nowKst.getUTCDate())} ${pad(nowKst.getUTCHours())}:${pad(nowKst.getUTCMinutes())}`
  const wins = []
  for (let off = 0; off < days; off += WINDOW_DAYS) {
    const to = kst(now - off * 86400_000)
    const from = kst(now - Math.min(off + WINDOW_DAYS - 1, days - 1) * 86400_000)
    wins.push([stamp(from, false), stamp(to, true)])
  }
  trace = []
  const report = { days, codes: CODES, fetched: 0, open: 0, added: 0, skipped: 0, errors: [], trace: [], probe: null, keyInfo }
  const rows = new Map()
  for (const [kind, op] of OPS) {
    for (const code of CODES) {
      for (const [bgn, end] of wins) {
        try {
          const items = await fetchAll(op, code, bgn, end, key)
          report.fetched += items.length
          for (const it of items) {
            const row = toRow(it, kind, code)
            if (!row) continue
            if (row._close && row._close.slice(0, 16) < nowStr) continue // 이미 마감
            if (!rows.has(row.bid_no)) rows.set(row.bid_no, row)
          }
        } catch (e) {
          report.errors.push(e instanceof Error ? e.message : String(e))
        }
      }
    }
  }
  // 업종 필터 없이 같은 기간 공사 공고가 몇 건인지(필터가 문제인지 구분하기 위한 확인용)
  if (report.fetched === 0) {
    try {
      const [bgn, end] = wins[0]
      const r = await call(OPS[0][1], { inqryBgnDt: bgn, inqryEndDt: end, numOfRows: '1' }, key)
      report.probe = { kind: '공사·업종필터없음', total: r.total }
    } catch (e) { report.probe = { error: e instanceof Error ? e.message : String(e) } }
  }
  report.trace = trace.slice(0, 16)
  report.open = rows.size
  if (rows.size) {
    const list = [...rows.values()].map(({ _close, ...r }) => r)
    const { data, error } = await db.from('art_bids').upsert(list, { onConflict: 'bid_no', ignoreDuplicates: true }).select('id')
    if (error) throw new Error(`저장 실패: ${error.message}${/bid_no|source|industry_cd/.test(error.message) ? ' (SQL 73 실행 필요)' : ''}`)
    report.added = data?.length ?? 0
    report.skipped = list.length - report.added
  }
  return report
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY
  const rawKey = process.env.G2B_SERVICE_KEY || ''
  let key = rawKey.trim().replace(/^["']|["']$/g, '')
  const keyInfo = { len: key.length, trimmed: key.length !== rawKey.length }
  if (/%[0-9A-Fa-f]{2}/.test(key)) { try { key = decodeURIComponent(key); keyInfo.decoded = true } catch { /* 그대로 사용 */ } }
  const configured = !!(url && anon && svc && key)
  if (req.method === 'GET' && !req.headers.authorization) return res.status(200).json({ configured })
  if (!configured) return res.status(501).json({ error: 'not_configured' })

  const auth = req.headers.authorization || ''
  try {
    let days = 3
    if (req.method === 'GET') {
      // Vercel Cron — Authorization: Bearer CRON_SECRET
      const secret = process.env.CRON_SECRET
      if (!secret || auth !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' })
    } else if (req.method === 'POST') {
      if (!auth.toLowerCase().startsWith('bearer ')) return res.status(401).json({ error: '로그인이 필요합니다.' })
      const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
      const [adm, dept] = await Promise.all([asUser.rpc('app_is_admin'), asUser.rpc('app_my_dept')])
      const ok = adm.data === true || ['art', 'management'].includes(dept.data)
      if (!ok) return res.status(403).json({ error: '권한이 없습니다.' })
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
      days = Math.min(Math.max(parseInt(body.days, 10) || 30, 1), 60)
    } else return res.status(405).json({ error: 'method' })

    const db = createClient(url, svc, { auth: { persistSession: false } })
    const report = await run(days, key, db, keyInfo)
    return res.status(200).json({ ok: report.errors.length === 0, ...report })
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : String(e) })
  }
}
