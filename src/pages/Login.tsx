import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { useAuth } from '../lib/auth'
import { isConfigured } from '../lib/supabase'

export default function Login() {
  const { session, signInByName, loading } = useAuth()
  const navigate = useNavigate()
  const loc = useLocation()
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [forgot, setForgot] = useState(false)

  // 이미 로그인 상태면 홈으로
  if (!loading && session) {
    const from = (loc.state as { from?: Location } | null)?.from
    return <Navigate to={(from as unknown as { pathname?: string })?.pathname ?? '/'} replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!isConfigured) {
      setErr('Supabase 연결이 아직 설정되지 않았습니다. (.env 파일에 URL·anon key 입력 필요)')
      return
    }
    setBusy(true)
    const { error } = await signInByName(name, pw)
    setBusy(false)
    if (error) {
      setErr(loginErrorKo(error))
      if (error.toLowerCase().includes('invalid login')) setForgot(true)
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <main className="login-page">
      <div className="login-demo">
        {/* 좌측 아트 패널 */}
        <div className="login-art">
          <div className="la-center">
            <span className="la-name">곳간</span>
            <span className="la-en">GOTGAN</span>
            <i className="la-line" />
            <span className="la-tag">일과 살림을 쌓다</span>
          </div>
          <div className="la-foot">
            <img src="/logo-h-white.png" alt="북촌불교미술보존연구소 BOOKCHON" />
          </div>
        </div>

        {/* 우측 폼 */}
        <form className="login-form" onSubmit={onSubmit}>
          <span className="fbadge">
            <Icon name="lock" size={12} /> 비공개 업무 공간
          </span>
          <h3>다시 오신 것을 환영합니다.</h3>
          <p className="sub">이름과 비밀번호로 로그인해 주세요.</p>

          {!isConfigured && (
            <div className="login-alert warn">
              아직 Supabase 프로젝트가 연결되지 않았습니다. 관리자가 <code>.env</code> 에
              프로젝트 URL·키를 설정하면 로그인할 수 있습니다.
            </div>
          )}

          <div className="login-field">
            <label>이름</label>
            <div className={`box${name ? ' focus' : ''}`}>
              <Icon name="users" size={16} />
              <input
                type="text"
                autoComplete="username"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="login-field">
            <label>비밀번호</label>
            <div className="box">
              <Icon name="lock" size={16} />
              <input
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                required
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPw((v) => !v)}
                title={showPw ? '숨기기' : '보기'}
              >
                <Icon name="eye" size={16} className="icon eye" />
              </button>
            </div>
          </div>

          <div className="login-row">
            <label className="rem">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                style={{ display: 'none' }}
              />
              <i className={remember ? 'on' : ''}>
                {remember && <Icon name="check" size={10} style={{ color: '#fff' }} />}
              </i>{' '}
              로그인 상태 유지
            </label>
            <button type="button" className="forgot-link" onClick={() => setForgot((v) => !v)}>
              비밀번호를 잊으셨나요?
            </button>
          </div>

          {forgot && (
            <div className="login-alert warn forgot-box">
              <b>비밀번호 재설정</b>
              <br />
              관리자에게 <b>비밀번호 초기화</b>를 요청해 주세요. 초기화하면 비밀번호가 <b>0000</b>으로 바뀌고, 로그인 후 새 비밀번호를 직접 정하게 됩니다.
            </div>
          )}

          {err && <div className="login-alert err">{err}</div>}

          <button className="login-btn" type="submit" disabled={busy}>
            {busy ? '로그인 중…' : '로그인'}
            {!busy && (
              <svg className="icon" width="17" height="17" viewBox="0 0 24 24">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            )}
          </button>

        </form>
      </div>
    </main>
  )
}

function loginErrorKo(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return '이름 또는 비밀번호가 올바르지 않습니다.'
  if (m.includes('email not confirmed')) return '이메일 인증이 완료되지 않았습니다.'
  if (m.includes('network')) return '네트워크 오류입니다. 잠시 후 다시 시도해 주세요.'
  return msg
}
