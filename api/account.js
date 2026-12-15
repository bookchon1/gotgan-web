// 직원 로그인 계정 자동 생성·동기화 (Vercel 서버리스 함수)
//  POST {action:'ensure', name, password}  — 로그인 화면에서 호출(비로그인).
//       초기 비밀번호(0000)로 처음 로그인하는 재직 직원의 계정이 아직 없으면 만들어 연결한다.
//  POST {action:'sync', employee_id}       — 관리자만. 인사관리에서 구글 이메일을 바꾸면 로그인 이메일도 맞춘다.
// 필요 환경변수: SUPABASE_SERVICE_ROLE_KEY (+ VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
import { createClient } from '@supabase/supabase-js'

const INIT_PW = '0000'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function findUserByEmail(admin, email) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 })
    if (error) throw error
    const hit = data.users.find((u) => (u.email || '').toLowerCase() === email.toLowerCase())
    if (hit) return hit
    if (data.users.length < 100) break
  }
  return null
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  const svc = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  if (!url || !anon || !svc) return res.status(501).json({ error: 'not_configured' })
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const admin = createClient(url, svc, { auth: { persistSession: false } })

  try {
    if (body.action === 'ensure') {
      const name = String(body.name || '').trim()
      if (!name || body.password !== INIT_PW) return res.status(200).json({ ok: false, reason: 'skip' })
      const { data: emps, error } = await admin
        .from('employees')
        .select('id,name,login_email,auth_user_id')
        .eq('name', name)
        .eq('status', '재직')
      if (error) throw error
      const emp = (emps || []).find((e) => e.login_email) || (emps || [])[0]
      if (!emp) return res.status(200).json({ ok: false, reason: 'no_employee' })
      if (!emp.login_email || !EMAIL_RE.test(emp.login_email.trim())) return res.status(200).json({ ok: false, reason: 'no_email' })
      if (emp.auth_user_id) return res.status(200).json({ ok: true, created: false }) // 이미 계정 있음
      const email = emp.login_email.trim().toLowerCase()
      let user = await findUserByEmail(admin, email)
      if (user) {
        // 같은 이메일의 계정이 이미 있으면 그 계정을 이 직원에 연결하고 초기 비밀번호로 맞춘다
        const u = await admin.auth.admin.updateUserById(user.id, { password: INIT_PW, email_confirm: true })
        if (u.error) throw u.error
      } else {
        const c = await admin.auth.admin.createUser({ email, password: INIT_PW, email_confirm: true })
        if (c.error) throw c.error
        user = c.data.user
      }
      const l = await admin.from('employees').update({ auth_user_id: user.id, must_change_pw: true }).eq('id', emp.id)
      if (l.error) throw l.error
      return res.status(200).json({ ok: true, created: true })
    }

    if (body.action === 'sync') {
      const auth = req.headers.authorization || ''
      if (!auth.toLowerCase().startsWith('bearer ')) return res.status(401).json({ error: '로그인이 필요합니다.' })
      const asUser = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
      const chk = await asUser.rpc('app_is_admin')
      if (chk.error || chk.data !== true) return res.status(403).json({ error: '관리자만 사용할 수 있습니다.' })
      const { data: emp, error } = await admin.from('employees').select('id,login_email,auth_user_id').eq('id', body.employee_id).maybeSingle()
      if (error) throw error
      if (!emp || !emp.auth_user_id || !emp.login_email) return res.status(200).json({ ok: true, changed: false })
      const email = emp.login_email.trim().toLowerCase()
      if (!EMAIL_RE.test(email)) return res.status(200).json({ ok: false, error: '이메일 형식이 올바르지 않습니다.' })
      const cur = await admin.auth.admin.getUserById(emp.auth_user_id)
      if (cur.error) throw cur.error
      if ((cur.data.user.email || '').toLowerCase() === email) return res.status(200).json({ ok: true, changed: false })
      const u = await admin.auth.admin.updateUserById(emp.auth_user_id, { email, email_confirm: true })
      if (u.error) return res.status(200).json({ ok: false, error: u.error.message })
      return res.status(200).json({ ok: true, changed: true })
    }
    return res.status(400).json({ error: 'action' })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) })
  }
}
