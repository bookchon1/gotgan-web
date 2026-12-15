import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isConfigured } from './supabase'

/** 현재 로그인한 직원 (employees 테이블의 내 레코드) */
export interface CurrentEmployee {
  id: string
  name: string
  dept_key: string | null
  dept_label?: string | null
  title: string | null
  role: 'admin' | 'user'
  is_mgmt: boolean
  is_root: boolean
  status: string
  must_change_pw: boolean
}

interface AuthState {
  loading: boolean
  session: Session | null
  me: CurrentEmployee | null
  isAdmin: boolean
  isMgmt: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signInByName: (name: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  reloadMe: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

/** auth.users 와 연결된 내 직원 레코드를 읽어온다. 스키마 미배포 시 null. */
async function fetchMe(userId: string): Promise<CurrentEmployee | null> {
  try {
    const { data, error } = await supabase
      .from('employees')
      .select('id,name,dept_key,title,role,is_mgmt,is_root,status, departments(label)')
      .eq('auth_user_id', userId)
      .maybeSingle()
    if (error || !data) return null
    // departments 조인은 객체 또는 배열로 올 수 있어 안전하게 처리
    const dep = (data as Record<string, unknown>).departments as
      | { label?: string }
      | { label?: string }[]
      | null
    const dept_label = Array.isArray(dep) ? dep[0]?.label : dep?.label

    // must_change_pw 는 마이그레이션 이후에만 존재 → 별도 조회(없으면 false 로 간주해 로그인 막지 않음)
    let mustChange = false
    try {
      const { data: m } = await supabase
        .from('employees')
        .select('must_change_pw')
        .eq('auth_user_id', userId)
        .maybeSingle()
      mustChange = Boolean((m as { must_change_pw?: boolean } | null)?.must_change_pw)
    } catch {
      mustChange = false
    }

    return {
      id: data.id,
      name: data.name,
      dept_key: data.dept_key,
      dept_label: dept_label ?? null,
      title: data.title,
      role: (data.role as 'admin' | 'user') ?? 'user',
      is_mgmt: Boolean(data.is_mgmt),
      is_root: Boolean(data.is_root),
      status: data.status ?? '재직',
      must_change_pw: mustChange,
    }
  } catch {
    return null
  }
}

/** 로그인 시도 시점을 마지막 활동으로 기록 (이전 세션의 오래된 시각이 새 로그인을 끊지 않게) */
function markActive() {
  try { localStorage.setItem('gotgan_last_active', String(Date.now())) } catch { /* 무시 */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<CurrentEmployee | null>(null)

  async function loadFor(sess: Session | null) {
    setSession(sess)
    if (sess?.user) {
      setMe(await fetchMe(sess.user.id))
    } else {
      setMe(null)
    }
  }

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false)
      return
    }
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      await loadFor(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      loadFor(sess)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  // 비활동 자동 로그아웃: 1시간간 조작이 없으면 로그아웃 (탭 간 마지막 활동 시각 공유)
  useEffect(() => {
    if (!isConfigured) return
    const IDLE_MS = 60 * 60 * 1000 // 1시간
    const KEY = 'gotgan_last_active'
    // 로그아웃 상태에서는 마지막 활동 시각을 지운다 — 남아 있으면 다음 로그인 직후 곧바로 로그아웃되는 문제가 생김
    if (!session) {
      try { localStorage.removeItem(KEY) } catch { /* 무시 */ }
      return
    }
    let timer: ReturnType<typeof setTimeout>

    const logout = () => {
      try { localStorage.removeItem(KEY) } catch { /* 무시 */ }
      supabase.auth.signOut()
    }
    const schedule = () => {
      clearTimeout(timer)
      const last = Number(localStorage.getItem(KEY) || Date.now())
      const remain = Math.max(0, IDLE_MS - (Date.now() - last))
      timer = setTimeout(() => {
        // 다른 탭에서 활동했으면 연장, 아니면 로그아웃
        const lastNow = Number(localStorage.getItem(KEY) || 0)
        if (Date.now() - lastNow >= IDLE_MS) logout()
        else schedule()
      }, remain || IDLE_MS)
    }
    const bump = () => {
      // 마지막 활동 이후 제한 시간이 이미 지났다면(PC 재부팅·절전 후 복귀 등) 시각을 갱신하기 전에 로그아웃
      const last = Number(localStorage.getItem(KEY) || 0)
      if (last && Date.now() - last >= IDLE_MS) {
        logout()
        return
      }
      try { localStorage.setItem(KEY, String(Date.now())) } catch { /* 무시 */ }
      schedule()
    }

    // 최초 기준 시각 확인(오래 비웠다면 로그아웃) + 타이머 시작
    bump()
    const events: (keyof WindowEventMap)[] = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click']
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    // 다른 탭의 활동/로그아웃 감지
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) schedule() }
    window.addEventListener('storage', onStorage)
    // 절전·백그라운드에서 돌아왔을 때도 즉시 확인
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      const last = Number(localStorage.getItem(KEY) || 0)
      if (last && Date.now() - last >= IDLE_MS) logout()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, bump))
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [session])

  const value: AuthState = {
    loading,
    session,
    me,
    isAdmin: me?.role === 'admin',
    isMgmt: Boolean(me?.is_mgmt),
    async signIn(email, password) {
      markActive()
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error: error ? error.message : null }
    },
    async signInByName(name, password) {
      markActive()
      // 초기 비밀번호(0000)로 처음 로그인하는 직원은 계정을 자동으로 만들어 연결 (서버 함수)
      if (password === '0000') {
        try {
          await fetch('/api/account', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'ensure', name: name.trim(), password }),
          })
        } catch {
          /* 서버 함수가 없으면(로컬 개발 등) 기존 방식으로 진행 */
        }
      }
      // 이름 → 로그인 이메일 (RPC). 미등록이면 안내.
      const { data: email, error: rpcErr } = await supabase.rpc('login_email_for_name', {
        p_name: name.trim(),
      })
      if (rpcErr) return { error: rpcErr.message }
      if (!email) return { error: '등록되지 않은 이름이거나 구글 이메일이 등록되지 않았습니다. 인사관리에서 구글 이메일을 등록해 주세요.' }
      const { error } = await supabase.auth.signInWithPassword({
        email: email as string,
        password,
      })
      return { error: error ? error.message : null }
    },
    async signOut() {
      await supabase.auth.signOut()
    },
    async reloadMe() {
      if (session?.user) setMe(await fetchMe(session.user.id))
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
