// 곳간 일정표 ↔ 구글 캘린더 양방향 동기화 (Vercel 서버리스 함수)
//  POST /api/gcal  (Authorization: Bearer <로그인 토큰>) → 동기화 1회 실행
//  GET  /api/gcal  → 설정 여부만 확인
// 필요한 환경변수: GOOGLE_SERVICE_ACCOUNT_JSON, GOOGLE_CALENDAR_ID, SUPABASE_SERVICE_ROLE_KEY
//                 (+ VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY — 이미 설정되어 있음)
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { plan, desiredOneWay, windowOf, gBody, ymd } from './_gcal.js'

const MAX_GOOGLE_OPS = 120
const SCOPE = 'https://www.googleapis.com/auth/calendar'

function loadKey() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!raw) return null
  let txt = raw.trim()
  if (!txt.startsWith('{')) {
    try { txt = Buffer.from(txt, 'base64').toString('utf8') } catch { return null }
  }
  try {
    const j = JSON.parse(txt)
    if (!j.client_email || !j.private_key) return null
    return { email: j.client_email, key: String(j.private_key).replace(/\\n/g, '\n') }
  } catch { return null }
}

const b64u = (b) => Buffer.from(b).toString('base64url')

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000)
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64u(JSON.stringify({ iss: sa.email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3300 }))
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${claim}`).sign(sa.key).toString('base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.access_token) throw new Error(`구글 인증 실패: ${j.error_description || j.error || r.status}`)
  return j.access_token
}

function gApi(token, calId) {
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`
  const call = async (method, url, body) => {
    const r = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const txt = await r.text()
    let j = null
    try { j = txt ? JSON.parse(txt) : null } catch { /* empty */ }
    return { status: r.status, ok: r.ok, json: j }
  }
  return {
    async list(from, to) {
      const out = []
      let pageToken = ''
      for (let i = 0; i < 20; i++) {
        const q = new URLSearchParams({
          timeMin: `${from}T00:00:00+09:00`, timeMax: `${to}T23:59:59+09:00`,
          singleEvents: 'true', showDeleted: 'false', maxResults: '2500', timeZone: 'Asia/Seoul',
        })
        if (pageToken) q.set('pageToken', pageToken)
        const r = await call('GET', `${base}?${q}`)
        if (!r.ok) throw new Error(`구글 일정 조회 실패(${r.status}): ${r.json?.error?.message || ''}`)
        out.push(...(r.json.items || []).filter((x) => x.status !== 'cancelled'))
        pageToken = r.json.nextPageToken
        if (!pageToken) break
      }
      return out
    },
    async create(id, body) {
      let r = await call('POST', base, { id, ...body })
      if (r.status === 409) r = await call('PUT', `${base}/${id}`, { id, ...body }) // 예전에 지운 같은 id → 되살림
      return r
    },
    patch: (id, body) => call('PATCH', `${base}/${id}`, body),
    async remove(id) {
      const r = await call('DELETE', `${base}/${id}`)
      return r.status === 404 || r.status === 410 ? { ...r, ok: true } : r
    },
  }
}

async function pool(items, n, fn) {
  const res = []
  for (let i = 0; i < items.length; i += n) res.push(...(await Promise.all(items.slice(i, i + n).map(fn))))
  return res
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  const sa = loadKey()
  const calId = process.env.GOOGLE_CALENDAR_ID
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY
  const configured = !!(sa && calId && url && anon && svc)
  if (req.method === 'GET') return res.status(200).json({ configured })
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  if (!configured) return res.status(501).json({ error: 'not_configured' })

  try {
    // 로그인한 재직 직원만 실행 가능
    const auth = req.headers.authorization || ''
    if (!auth.toLowerCase().startsWith('bearer ')) return res.status(401).json({ error: '로그인이 필요합니다.' })
    const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
    const chk = await asUser.rpc('app_is_active_employee')
    if (chk.error || chk.data !== true) return res.status(403).json({ error: '권한이 없습니다.' })

    const db = createClient(url, svc, { auth: { persistSession: false } })
    const today = ymd(new Date(Date.now() + 9 * 3600_000)) // 한국 날짜
    const win = windowOf(today)

    const [evR, lvR, tkR, emR] = await Promise.all([
      db.from('events').select('id,date,area,title,employee_id,google_id,gsync,updated_at').gte('date', win.from).lte('date', win.to).limit(5000),
      db.from('leave_records').select('id,employee_id,leave_type,start_date,end_date').eq('status', '승인').lte('start_date', win.to).gte('end_date', win.from).limit(5000),
      db.from('work_tasks').select('id,area,title,dept,detail,start_date,due_date,status,src_project_id,gsync,updated_at').lte('start_date', win.to).gte('due_date', win.from).limit(5000),
      db.from('employees').select('id,name').limit(2000),
    ])
    for (const r of [evR, lvR, tkR, emR]) if (r.error) throw new Error(r.error.message)
    const empName = Object.fromEntries((emR.data || []).map((e) => [e.id, e.name]))
    const L = (evR.data || []).map((r) => ({ ...r, date: String(r.date).slice(0, 10) }))

    const g = gApi(await accessToken(sa), calId)
    const G = await g.list(win.from, win.to)
    const P = plan({ G, L, oneWay: desiredOneWay({ leaves: lvR.data || [], empName, win }), tasks: tkR.data || [], win })

    // ── 구글 쪽 반영 (최대 MAX_GOOGLE_OPS 건씩) ──
    const gops = [
      ...P.google.remove.map((id) => ({ t: 'remove', id })),
      ...P.google.create.map((op) => ({ t: 'create', op })),
      ...P.google.put.map((op) => ({ t: 'put', op })),
    ]
    const todo = gops.slice(0, MAX_GOOGLE_OPS)
    const more = gops.length > MAX_GOOGLE_OPS
    const failed = []
    const putDone = new Set()
    const created = []
    const taskSynced = []
    await pool(todo, 8, async (o) => {
      let r
      if (o.t === 'remove') r = await g.remove(o.id)
      else if (o.t === 'create') r = await g.create(o.op.id, gBody(o.op))
      else r = await g.patch(o.op.id, gBody(o.op))
      if (!r.ok) failed.push(`${o.t} ${r.status} ${r.json?.error?.message || ''}`.trim())
      else if (o.t === 'put') { putDone.add(o.op.id); if (o.op.isTask && o.op.rowId) taskSynced.push({ id: o.op.rowId, gsync: o.op.afterKey }) }
      else if (o.t === 'create' && o.op.isTask) taskSynced.push({ id: o.op.rowId, gsync: `${o.op.oneWay.start}|${o.op.oneWay.endIncl}|${o.op.oneWay.summary}` })
      else if (o.t === 'create' && o.op.rowId) created.push(o.op)
    })

    // ── 곳간 DB 반영 ──
    let ins = 0, upd = 0, del = 0
    if (P.local.insert.length) {
      const r = await db.from('events').insert(P.local.insert)
      if (r.error) failed.push(`insert ${r.error.message}`)
      else ins = P.local.insert.length
    }
    const updates = P.local.update.filter((u) => !u.afterPut || putDone.has(u.afterPut))
    await pool(updates, 8, async ({ id, afterPut, ...patch }) => {
      const r = await db.from('events').update(patch).eq('id', id)
      if (r.error) failed.push(`update ${r.error.message}`)
      else upd++
    })
    await pool(created, 8, async (o) => {
      await db.from('events').update({ gsync: `${o.date}|${o.summary}` }).eq('id', o.rowId)
    })
    const tupd = [...P.local.taskUpdate, ...taskSynced]
    await pool(tupd, 8, async ({ id, ...patch }) => {
      const r = await db.from('work_tasks').update(patch).eq('id', id)
      if (r.error) failed.push(`task ${r.error.message}`)
      else if (patch.title !== undefined) upd++
    })
    if (P.local.remove.length) {
      const r = await db.from('events').delete().in('id', P.local.remove)
      if (r.error) failed.push(`delete ${r.error.message}`)
      else del = P.local.remove.length
    }

    return res.status(200).json({
      ok: failed.length === 0,
      more,
      google: { created: created.length, sent: todo.length - failed.length },
      local: { inserted: ins, updated: upd, deleted: del },
      failed: failed.slice(0, 5),
    })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) })
  }
}
