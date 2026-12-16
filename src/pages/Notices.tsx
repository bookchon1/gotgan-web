import { useState } from 'react'
import { PageHead } from '../components/PageHead'
import { ErrorBanner } from '../components/States'
import { Icon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { useQuery } from '../lib/useQuery'
import { useAuth } from '../lib/auth'
import { dateOnly } from '../lib/format'
import type { Notice } from '../types/db'

/** 공지 본문 보기 (대시보드·게시판 공용) */
export function NoticeViewModal({ n, onClose }: { n: Notice; onClose: () => void }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <div>
            <div className="eyebrow">
              {n.pinned ? '📌 고정 공지 · ' : '공지사항 · '}
              {dateOnly(n.created_at)}
            </div>
            <h3>{n.title}</h3>
          </div>
          <button className="x" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="mb">
          <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.75, minHeight: 60 }}>
            {n.body?.trim() ? n.body : <span className="t-sub">본문이 없습니다.</span>}
          </div>
        </div>
        <div className="mf">
          <button className="btn pri" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}

function NoticeEditModal({
  n,
  authorId,
  onClose,
  onSaved,
}: {
  n: Notice | null
  authorId: string | null
  onClose: () => void
  onSaved: () => void
}) {
  const [title, setTitle] = useState(n?.title ?? '')
  const [body, setBody] = useState(n?.body ?? '')
  const [pinned, setPinned] = useState(n?.pinned ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function save() {
    if (!title.trim()) {
      setErr('제목을 입력하세요.')
      return
    }
    setBusy(true)
    setErr(null)
    const row = { title: title.trim(), body: body.trim() || null, pinned, updated_at: new Date().toISOString() }
    const { error } = n
      ? await supabase.from('notices').update(row).eq('id', n.id)
      : await supabase.from('notices').insert({ ...row, author_id: authorId })
    setBusy(false)
    if (error) {
      setErr(/notices/.test(error.message) && /does not exist|schema cache/i.test(error.message) ? 'SQL 60번을 먼저 실행해 주세요.' : error.message)
      return
    }
    onSaved()
  }

  async function remove() {
    if (!n || !window.confirm(`공지 "${n.title}" 을(를) 삭제할까요?`)) return
    setBusy(true)
    const { error } = await supabase.from('notices').delete().eq('id', n.id)
    setBusy(false)
    if (error) {
      setErr(error.message)
      return
    }
    onSaved()
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="mh">
          <div>
            <div className="eyebrow">공지사항 {n ? '수정' : '등록'}</div>
            <h3>{n ? '공지 수정' : '새 공지'}</h3>
          </div>
          <button className="x" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="mb">
          <div className="mfield">
            <label>제목</label>
            <input className="ctl" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </div>
          <div className="mfield">
            <label>내용</label>
            <textarea className="ctl" rows={8} value={body} onChange={(e) => setBody(e.target.value)} style={{ resize: 'vertical' }} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            📌 맨 위에 고정
          </label>
          {err && (
            <div className="login-alert err" style={{ margin: 0 }}>
              {err}
            </div>
          )}
        </div>
        <div className="mf" style={{ display: 'flex', alignItems: 'center' }}>
          {n && (
            <button className="btn txt" style={{ color: 'var(--danger)', fontWeight: 700, marginRight: 'auto' }} onClick={remove} disabled={busy}>
              삭제
            </button>
          )}
          <button className="btn sec" onClick={onClose} disabled={busy}>
            취소
          </button>
          <button className="btn pri" onClick={save} disabled={busy} style={{ marginLeft: 8 }}>
            {busy ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Notices() {
  const { me, isAdmin } = useAuth()
  const q = useQuery<Notice[]>(
    async () => await supabase.from('notices').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200),
    [],
  )
  const [view, setView] = useState<Notice | null>(null)
  const [edit, setEdit] = useState<Notice | 'new' | null>(null)
  const list = q.data ?? []

  return (
    <div className="page on">
      <PageHead
        title="공지사항"
        actions={
          isAdmin ? (
            <button className="btn pri" onClick={() => setEdit('new')}>
              + 공지 등록
            </button>
          ) : undefined
        }
      />
      <section className="panel">
        <ErrorBanner error={q.error} table="notices" />
        <div className="panel-h">
          <div>
            <h2>
              공지사항 <span className="count">{q.loading ? '…' : list.length}</span>
            </h2>
            <p>구성원 모두가 볼 수 있는 안내입니다. 등록·수정은 관리자만 할 수 있습니다.</p>
          </div>
        </div>
        <div className="tbl-wrap">
          <table>
            <tbody>
              {list.map((n) => (
                <tr key={n.id} style={{ cursor: 'pointer' }} onClick={() => setView(n)}>
                  <td style={{ width: 28 }}>{n.pinned ? '📌' : ''}</td>
                  <td>
                    <div className="t-title">{n.title}</div>
                    {n.body && <div className="t-sub" style={{ maxWidth: 640, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.body}</div>}
                  </td>
                  <td className="tnum" style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                    {dateOnly(n.created_at)}
                  </td>
                  {isAdmin && (
                    <td style={{ width: 60 }}>
                      <button
                        className="btn txt"
                        style={{ fontWeight: 700 }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setEdit(n)
                        }}
                      >
                        수정
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {!q.loading && list.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--muted)', padding: '28px 0' }}>
                    <Icon name="bell" size={18} /> 등록된 공지가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {view && <NoticeViewModal n={view} onClose={() => setView(null)} />}
      {edit && (
        <NoticeEditModal
          n={edit === 'new' ? null : edit}
          authorId={me?.id ?? null}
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
