import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { PackBar } from '../components/PackBar'
import { PromoKit } from './PromoKit'
import type { PackItem } from '../lib/promo'

/** 홍보 › 대외홍보: 프로필·홍보글·이력을 골라 꾸러미로 담아 인쇄·메일·zip 으로 내보낸다 */
export default function Outreach() {
  const { me } = useAuth()
  const canManage = me?.role === 'admin' || me?.dept_key === 'promotion'
  const [pack, setPack] = useState<PackItem[]>([])
  return (
    <div className="page on">
      <PromoKit canManage={canManage} pack={pack} setPack={setPack} />
      <PackBar deptKey="promotion" items={pack} setItems={setPack} canSave={canManage} />
    </div>
  )
}
