import { supabase } from './supabase'

export type GcalState = 'off' | 'syncing' | 'ok' | 'error'
export interface GcalResult {
  state: GcalState
  changed: boolean // 곳간 일정이 바뀌었는지(다시 불러올지)
  message?: string
}

/** 구글 캘린더와 동기화. 설정이 안 된 경우 조용히 'off' 를 돌려준다. */
export async function syncGcal(): Promise<GcalResult> {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return { state: 'off', changed: false }
    let changed = false
    for (let i = 0; i < 6; i++) {
      const r = await fetch('/api/gcal', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      if (r.status === 501 || r.status === 404) return { state: 'off', changed }
      const j = await r.json().catch(() => null)
      if (!r.ok || !j) return { state: 'error', changed, message: j?.error || `오류(${r.status})` }
      const l = j.local || {}
      if (l.inserted || l.updated || l.deleted) changed = true
      if (j.failed && j.failed.length) return { state: 'error', changed, message: j.failed[0] }
      if (!j.more) return { state: 'ok', changed }
    }
    return { state: 'ok', changed }
  } catch (e) {
    return { state: 'error', changed: false, message: e instanceof Error ? e.message : String(e) }
  }
}
