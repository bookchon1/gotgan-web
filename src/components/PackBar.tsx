import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { PackPreview } from './PackPreview'
import { resolveRefs, toRef, type PackItem, type PackRef } from '../lib/promo'

interface SavedPack { id: string; name: string; items: PackRef[]; created_at: string }

const KIND_LABEL: Record<PackItem['kind'], string> = { doc: '파일', text: '글', sec: '목록', intro: '소개' }

/** 화면 아래에 떠 있는 선택 막대: 고른 항목을 인쇄·메일·zip·저장 */
export function PackBar({ deptKey, items, setItems, canSave }: {
  deptKey: string; items: PackItem[]; setItems: (v: PackItem[]) => void; canSave: boolean
}) {
  const { me } = useAuth()
  const isAdmin = me?.role === 'admin'
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedPack[]>([])
  const [loaded, setLoaded] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)

  async function loadSaved() {
    const { data } = await supabase.from('doc_packs').select('*').eq('dept_key', deptKey).order('created_at', { ascending: false })
    setSaved((data ?? []) as SavedPack[])
  }
  useEffect(() => { void loadSaved() }, [deptKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const title = loaded ?? '홍보자료'
  const hasFile = items.some((i) => i.kind === 'doc' && i.file_path)

  async function run(name: string, fn: () => Promise<void>) {
    setBusy(name)
    try { await fn() } catch (e) { alert(e instanceof Error ? e.message : '실패했습니다.') } finally { setBusy(null) }
  }
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  function drop(to: number) {
    if (drag === null || drag === to) return
    const next = items.slice()
    const [m] = next.splice(drag, 1)
    next.splice(to, 0, m)
    setItems(next)
  }
  async function save() {
    const name = window.prompt('구성 이름 (예: 교육 강사 소개용)', loaded ?? '')?.trim()
    if (!name) return
    const { error } = await supabase.from('doc_packs').insert({ dept_key: deptKey, name, items: items.map(toRef), created_by: me?.id ?? null })
    if (error) { alert(error.message); return }
    setLoaded(name)
    await loadSaved()
  }
  async function loadPack(p: SavedPack) {
    await run('load', async () => {
      const its = await resolveRefs(p.items, isAdmin)
      setItems(its)
      setLoaded(p.name)
      if (its.length < p.items.length) alert('일부 항목은 지워졌거나 볼 수 없어 빠졌습니다.')
    })
  }
  async function delPack(p: SavedPack) {
    if (!window.confirm(`'${p.name}' 구성을 삭제하시겠습니까?`)) return
    const { error } = await supabase.from('doc_packs').delete().eq('id', p.id)
    if (error) { alert(error.message); return }
    await loadSaved()
  }

  if (!items.length && !saved.length) return null
  return (
    <div className={`pk-bar${open ? ' open' : ''}`} role="region" aria-label="선택한 자료">
      {open && (
        <div className="pk-panel">
          <div className="pk-cols">
            <div className="pk-list">
              <div className="pk-h">
                선택한 항목 {items.length}개 <span>끌어서 순서를 바꿀 수 있어요</span>
                <span className="pk-hb">
                  {canSave && <button disabled={!items.length || !!busy} onClick={save}>구성으로 저장</button>}
                  <button disabled={!items.length || !!busy} onClick={() => { setItems([]); setLoaded(null) }}>모두 해제</button>
                </span>
              </div>
              {items.length === 0 && <div className="pk-empty">체크한 항목이 여기에 표시됩니다.</div>}
              {items.map((it, i) => (
                <div
                  className={`pk-row dg${drag === i ? ' drag' : ''}${over === i && drag !== null && drag !== i ? (drag < i ? ' ov-b' : ' ov-t') : ''}`}
                  key={it.key}
                  draggable
                  onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)) }}
                  onDragOver={(e) => { e.preventDefault(); if (over !== i) setOver(i) }}
                  onDrop={(e) => { e.preventDefault(); drop(i); setDrag(null); setOver(null) }}
                  onDragEnd={() => { setDrag(null); setOver(null) }}
                >
                  <span className="pk-grip" title="끌어서 순서 변경">⠿</span>
                  <span className="pk-no">{i + 1}</span>
                  <span className={`pk-tag ${it.kind}`}>{KIND_LABEL[it.kind]}</span>
                  <span className="pk-nm">{it.title}{it.kind === 'sec' ? ` (${it.rowIds.length})` : ''}</span>
                  <button title="빼기" onClick={() => setItems(items.filter((x) => x.key !== it.key))}>✕</button>
                </div>
              ))}
              {hasFile && <div className="pk-warn">한글(HWP)·PDF 파일은 화면에서 바로 인쇄되지 않습니다. 미리보기·인쇄 창에서 내려받아 각 프로그램으로 인쇄하세요.</div>}
            </div>
            <div className="pk-saved">
              <div className="pk-h">저장해 둔 구성</div>
              {saved.length === 0 && <div className="pk-empty">아직 없습니다.</div>}
              {saved.map((p) => (
                <div className="pk-sv" key={p.id}>
                  <button className="pk-svn" onClick={() => loadPack(p)} disabled={!!busy}>{p.name}<small> · {p.items.length}개</small></button>
                  {canSave && <button className="pk-x" title="삭제" onClick={() => delPack(p)}>✕</button>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="pk-main">
        <button className="pk-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          <b>선택 {items.length}개</b>{loaded ? <small>{loaded}</small> : null}<span>{open ? '▾ 목록 닫기' : '▴ 목록 보기'}</span>
        </button>
        <div className="pk-acts">
          <button className="pk-b p" disabled={!items.length || !!busy} onClick={() => setPreview(true)}>미리보기·인쇄</button>
        </div>
        {busy && busy.length > 6 && <span className="pk-busy">{busy}</span>}
      </div>
      {preview && <PackPreview items={items} title={title} onClose={() => setPreview(false)} />}
    </div>
  )
}
