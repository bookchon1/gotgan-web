import { useMemo, useState } from 'react'
import { PageHead } from '../components/PageHead'
import { ErrorBanner } from '../components/States'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { won } from '../lib/format'
import type { OnlineAccount } from '../types/db'

/** 업체정보 아래 · 계정관리 — 노션 [실별 온라인 관리 정보]. 관리자 전용.
 *  보안상 비밀번호는 저장·표시하지 않습니다(아이디·주소·담당 부서만 관리). */
const KINDS = ['업무활용', '북촌웹사이트', '커머스', '홍보마케팅', '도래헌', '북촌단청공방', '업무메일', '조사기기', '기타']
const DEPTS = ['경영지원실', '교육실', '대표자', '미술실', '상품실', '체험실', '홍보실']
const STATUSES = ['사용중', '미사용', '삭제예정'] as const
const ST_CLS: Record<string, string> = { 사용중: 'c-prog', 미사용: 'c-wait', 삭제예정: 'c-late' }
const href = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

export default function Accounts() {
  const q = useQuery<OnlineAccount[]>(
    async () => await supabase.from('online_accounts').select('*').order('name'),
    [],
  )
  const [kind, setKind] = useState('')
  const [dept, setDept] = useState('')
  const [st, setSt] = useState('')
  const [kw, setKw] = useState('')
  const [edit, setEdit] = useState<OnlineAccount | 'new' | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const all = q.data ?? []

  const list = useMemo(
    () =>
      all
        .filter((a) => !kind || a.kinds.includes(kind))
        .filter((a) => !dept || a.dept === dept)
        .filter((a) => !st || a.status === st)
        .filter((a) => !kw || `${a.name} ${a.login_id ?? ''} ${a.url ?? ''} ${a.note ?? ''}`.toLowerCase().includes(kw.toLowerCase()))
        // 사용중 → 삭제예정 → 미사용, 같은 상태는 부서·이름순
        .sort(
          (a, b) =>
            STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) ||
            (a.dept ?? '힣').localeCompare(b.dept ?? '힣') ||
            a.name.localeCompare(b.name),
        ),
    [all, kind, dept, st, kw],
  )

  function copy(text: string) {
    void navigator.clipboard?.writeText(text)
    setCopied(text)
    setTimeout(() => setCopied((c) => (c === text ? null : c)), 1200)
  }

  return (
    <div className="page on">
      <PageHead
        title="계정관리"
        actions={
          <button className="btn pri" onClick={() => setEdit('new')}>
            + 계정 등록
          </button>
        }
      />
      <ErrorBanner error={q.error} table="online_accounts" />
      {q.error && /online_accounts|schema cache/i.test(q.error) && (
        <div className="login-alert warn" style={{ margin: '0 0 12px' }}>SQL 67번을 먼저 실행해 주세요.</div>
      )}
      <div className="login-alert warn" style={{ margin: '0 0 12px' }}>
        🔒 보안을 위해 <b>비밀번호는 저장하지 않습니다.</b> 비밀번호는 노션 또는 비밀번호 관리자에서 따로 관리해 주세요.
      </div>

      <section className="panel">
        <div className="toolbar" style={{ flexWrap: 'wrap', gap: 8 }}>
          <select className="ctl" style={{ width: 'auto' }} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">유형 전체</option>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className="ctl" style={{ width: 'auto' }} value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">부서 전체</option>
            {DEPTS.map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className="ctl" style={{ width: 'auto' }} value={st} onChange={(e) => setSt(e.target.value)}>
            <option value="">현황 전체</option>
            {STATUSES.map((k) => <option key={k}>{k}</option>)}
          </select>
          <span className="t-sub tnum">{list.length} / {all.length}건</span>
          <label className="search" style={{ marginLeft: 'auto' }}>
            <svg className="icon" width="16" height="16" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
            <input placeholder="명칭·아이디·주소 검색" value={kw} onChange={(e) => setKw(e.target.value)} />
          </label>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr><th>명칭</th><th>유형</th><th>부서</th><th>아이디</th><th>주소</th><th>현황</th><th></th></tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className="t-title">{a.name}</div>
                    {a.note && <div className="t-sub">{a.note}</div>}
                    {a.cost ? <div className="t-sub">유지비 {won(a.cost)}</div> : null}
                  </td>
                  <td>{a.kinds.length ? a.kinds.map((k) => <span className="badge" key={k} style={{ marginRight: 4 }}>{k}</span>) : '—'}</td>
                  <td>{a.dept ?? '—'}</td>
                  <td>
                    {a.login_id ? (
                      <button className="btn txt" style={{ padding: 0 }} title="클릭하면 복사" onClick={() => copy(a.login_id!)}>
                        {copied === a.login_id ? '복사됨 ✓' : a.login_id}
                      </button>
                    ) : '—'}
                  </td>
                  <td>
                    {a.url && <a href={href(a.url)} target="_blank" rel="noreferrer noopener">바로가기 ↗</a>}
                    {a.url && a.admin_url && ' · '}
                    {a.admin_url && <a href={href(a.admin_url)} target="_blank" rel="noreferrer noopener">관리자 ↗</a>}
                    {!a.url && !a.admin_url && '—'}
                  </td>
                  <td><span className={`chip ${ST_CLS[a.status] ?? 'c-plan'}`}><i />{a.status}</span></td>
                  <td><button className="btn txt" onClick={() => setEdit(a)}>수정</button></td>
                </tr>
              ))}
              {!q.loading && list.length === 0 && (
                <tr><td colSpan={7} className="t-sub" style={{ textAlign: 'center', padding: 24 }}>표시할 계정이 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {edit && (
        <AccountEdit
          a={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            q.reload()
          }}
        />
      )}
    </div>
  )
}

function AccountEdit({ a, onClose, onSaved }: { a: OnlineAccount | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: a?.name ?? '', dept: a?.dept ?? '', status: a?.status ?? '사용중', login_id: a?.login_id ?? '',
    url: a?.url ?? '', admin_url: a?.admin_url ?? '', cost: a?.cost ? String(a.cost) : '', note: a?.note ?? '',
  })
  const [kinds, setKinds] = useState<string[]>(a?.kinds ?? [])
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const t = (s: string) => s.trim() || null
  async function save() {
    if (!f.name.trim()) return setErr('명칭을 입력하세요.')
    const row = {
      name: f.name.trim(), dept: t(f.dept), kinds, status: f.status, login_id: t(f.login_id), url: t(f.url), admin_url: t(f.admin_url),
      cost: f.cost ? Number(f.cost.replace(/,/g, '')) : null, note: t(f.note), modified_on: new Date().toISOString().slice(0, 10),
      updated_at: new Date().toISOString(),
    }
    const { error } = a ? await supabase.from('online_accounts').update(row).eq('id', a.id) : await supabase.from('online_accounts').insert(row)
    if (error) return setErr(error.message)
    onSaved()
  }
  async function del() {
    if (!a || !window.confirm(`"${a.name}" 계정 정보를 삭제할까요?`)) return
    const { error } = await supabase.from('online_accounts').delete().eq('id', a.id)
    if (error) return setErr(error.message)
    onSaved()
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh"><div><div className="eyebrow">계정관리</div><h3>{a ? '계정 수정' : '새 계정 등록'}</h3></div><button className="x" onClick={onClose}>✕</button></div>
        <div className="mb" style={{ maxHeight: '68vh', overflow: 'auto' }}>
          <div className="mfield"><label>명칭</label><input className="ctl" value={f.name} onChange={set('name')} autoFocus /></div>
          <div className="field-grid">
            <div className="mfield"><label>부서</label>
              <select className="ctl" value={f.dept} onChange={set('dept')}><option value="">선택</option>{DEPTS.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="mfield"><label>현황</label>
              <select className="ctl" value={f.status} onChange={set('status')}>{STATUSES.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="mfield"><label>아이디</label><input className="ctl" value={f.login_id} onChange={set('login_id')} /></div>
            <div className="mfield"><label>유지비(원)</label><input className="ctl" inputMode="numeric" value={f.cost} onChange={set('cost')} /></div>
          </div>
          <div className="mfield">
            <label>유형</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {KINDS.map((k) => (
                <button key={k} type="button" className={`btn ${kinds.includes(k) ? 'pri' : 'sec'}`} style={{ padding: '4px 10px' }}
                  onClick={() => setKinds((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]))}>{k}</button>
              ))}
            </div>
          </div>
          <div className="mfield"><label>주소(URL)</label><input className="ctl" value={f.url} onChange={set('url')} /></div>
          <div className="mfield"><label>관리자 모드 주소</label><input className="ctl" value={f.admin_url} onChange={set('admin_url')} /></div>
          <div className="mfield"><label>비고</label><textarea className="ctl" rows={2} value={f.note} onChange={set('note')} style={{ resize: 'vertical' }} /></div>
          <div className="t-sub">🔒 비밀번호는 저장하지 않습니다.</div>
          {err && <div className="login-alert err" style={{ margin: '8px 0 0' }}>{/online_accounts/.test(err) && /schema cache|does not exist/i.test(err) ? 'SQL 67번을 먼저 실행해 주세요.' : err}</div>}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {a && <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={del}>삭제</button>}
          <button className="btn sec" onClick={onClose}>취소</button>
          <button className="btn pri" style={{ marginLeft: 8 }} onClick={save}>저장</button>
        </div>
      </div>
    </div>
  )
}
