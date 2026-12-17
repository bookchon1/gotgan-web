import { useLocation } from 'react-router-dom'
import { Icon } from './Icon'
import { useAuth } from '../lib/auth'
import { breadcrumbFor } from '../data/pages'

const WD = ['일', '월', '화', '수', '목', '금', '토']

function todayLabel(): string {
  const d = new Date()
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`
}

export default function Topbar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { me } = useAuth()
  const loc = useLocation()
  const avatar = me?.name?.slice(0, 1) ?? '곳'
  const crumb = breadcrumbFor(loc.pathname)

  return (
    <header className="topbar">
      <button className="hamb" onClick={onToggleSidebar}>
        <Icon name="menu" size={20} />
      </button>
      {/* 상단 위치 표시(브레드크럼): 섹션 › 현재 화면 */}
      <div className="bc">
        {loc.pathname === '/' ? (
          <strong>{me?.name ?? '구성원'}님, 안녕하세요.</strong>
        ) : (<>
        <strong>{crumb.main}</strong>
        {crumb.extra && (
          <>
            {' '}
            <span className="sep">›</span>{' '}
            <strong style={{ color: 'var(--gold, #A9781F)' }}>{crumb.extra}</strong>
          </>
        )}
        </>)}
      </div>
      <div className="tr">
        <span className="pl">
          <Icon name="lock" size={12} /> 비공개
        </span>
        <span className="dt">{todayLabel()}</span>
        <span className="av">{avatar}</span>
      </div>
    </header>
  )
}
