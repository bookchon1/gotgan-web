import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { shrinkImage, MAX_SIDE } from '../../lib/imageShrink'

/** 저장소 사진 정리 (관리자) — 기존 큰 사진을 ①내 컴퓨터 폴더에 원본 그대로 저장한 뒤 ②화면·인쇄용 크기로 줄여 같은 자리에 다시 올린다.
 *  - 컴퓨터에 설치하거나 키를 넣을 필요 없이 이 화면에서 바로 실행(Chrome·Edge).
 *  - 원본이 컴퓨터에 저장된 것을 확인한 파일만 줄인다. 곳간의 문서·홍보 자료 연결은 그대로 유지된다. */
const MIN_BYTES = 1_500_000
const BUCKET = 'documents'

interface Doc {
  id: string
  title: string | null
  file_name: string | null
  file_path: string
  file_size: number | null
}
type DirHandle = {
  name: string
  getFileHandle: (n: string, o?: { create?: boolean }) => Promise<{
    createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>
    getFile: () => Promise<File>
  }>
}

const mb = (n: number) => (n / 1048576).toFixed(1) + 'MB'
const extOf = (s: string) => (s.match(/\.([A-Za-z0-9]+)$/)?.[1] ?? '').toLowerCase()
const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, '_')

export function PhotoShrinkPanel() {
  const [list, setList] = useState<Doc[] | null>(null)
  const [tifs, setTifs] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [log, setLog] = useState<string[]>([])
  const [prog, setProg] = useState<{ i: number; n: number; saved: number; ok: number; keep: number; fail: number } | null>(null)
  const stop = useRef(false)

  const canPick = typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'

  async function scan() {
    setMsg('목록 조회 중…')
    setList(null)
    const { data, error } = await supabase
      .from('documents')
      .select('id,title,file_name,file_path,file_size')
      .not('file_path', 'is', null)
      .gte('file_size', MIN_BYTES)
      .order('file_size', { ascending: false })
      .limit(5000)
    if (error) {
      setMsg('조회 실패: ' + error.message)
      return
    }
    const rows = (data ?? []) as Doc[]
    const imgs = rows.filter((d) => ['jpg', 'jpeg', 'png'].includes(extOf(d.file_path)))
    setList(imgs)
    setTifs(rows.filter((d) => ['tif', 'tiff'].includes(extOf(d.file_path))).length)
    setMsg('')
  }

  async function run() {
    if (!list || !list.length || busy) return
    const w = window as unknown as { showDirectoryPicker?: (o?: { mode?: string }) => Promise<DirHandle> }
    if (!w.showDirectoryPicker) {
      setMsg('이 브라우저에서는 폴더 저장을 쓸 수 없습니다. Chrome 또는 Edge 로 열어 주세요.')
      return
    }
    let dir: DirHandle
    try {
      dir = await w.showDirectoryPicker({ mode: 'readwrite' })
    } catch {
      return // 폴더 선택 취소
    }
    const total = list.reduce((a, d) => a + (d.file_size ?? 0), 0)
    if (!confirm(`사진 ${list.length}장(${mb(total)})의 원본을 "${dir.name}" 폴더에 저장한 뒤, 줄여서 곳간에 다시 올립니다.\n계속할까요?`)) return
    stop.current = false
    setBusy(true)
    setLog([])
    let saved = 0, ok = 0, keep = 0, fail = 0
    const lines: string[] = []
    const note = (t: string) => { lines.push(t); setLog(lines.slice(-12)) }
    for (let i = 0; i < list.length; i++) {
      if (stop.current) { note('— 중지했습니다. 다시 누르면 이어서 진행합니다 —'); break }
      const d = list[i]
      setProg({ i: i + 1, n: list.length, saved, ok, keep, fail })
      const label = d.file_name || d.title || d.file_path
      try {
        const { data: blob, error } = await supabase.storage.from(BUCKET).download(d.file_path)
        if (error || !blob) throw error ?? new Error('내려받기 실패')
        // 1) 원본을 내 컴퓨터 폴더에 저장 (이미 같은 크기로 저장돼 있으면 그대로 사용)
        const ext = extOf(d.file_path)
        const base = safe((d.file_name || d.title || 'photo').replace(/\.[^.]+$/, ''))
        const bkName = `${base}__${d.id.slice(0, 8)}.${ext}`
        let exists = false
        try {
          const fh0 = await dir.getFileHandle(bkName)
          const f0 = await fh0.getFile()
          if (f0.size !== blob.size) { keep++; note(`건너뜀(이미 처리됨): ${label}`); continue }
          exists = true
        } catch { /* 없음 → 새로 저장 */ }
        if (!exists) {
          const fh = await dir.getFileHandle(bkName, { create: true })
          const wr = await fh.createWritable()
          await wr.write(blob)
          await wr.close()
          const chk = await (await dir.getFileHandle(bkName)).getFile()
          if (chk.size !== blob.size) throw new Error('원본 저장 확인 실패 — 줄이지 않음')
        }
        // 2) 줄이기 (이미 2400px 이하이고 4MB 미만이면 그대로 둠)
        const type = ext === 'png' ? 'image/png' : 'image/jpeg'
        const small = await shrinkImage(new File([blob], bkName, { type }), 4_000_000)
        if (small.size > blob.size * 0.8) { keep++; note(`유지(이득 작음): ${label}`); continue }
        // 3) 같은 경로에 다시 올리기 + 문서 용량 갱신
        const up = await supabase.storage.from(BUCKET).upload(d.file_path, small, { upsert: true, contentType: type })
        if (up.error) throw up.error
        await supabase.from('documents').update({ file_size: small.size }).eq('id', d.id)
        ok++
        saved += blob.size - small.size
        note(`${mb(blob.size)} → ${mb(small.size)}  ${label}`)
      } catch (e) {
        fail++
        note(`실패: ${label} (${e instanceof Error ? e.message : '오류'})`)
      }
    }
    setProg({ i: list.length, n: list.length, saved, ok, keep, fail })
    setBusy(false)
    setMsg(`끝났습니다 — 줄임 ${ok}장 · 유지 ${keep}장 · 실패 ${fail}장 · 줄어든 용량 ${mb(saved)}. 원본은 "${dir.name}" 폴더에 있습니다.`)
    void scan()
  }

  const total = (list ?? []).reduce((a, d) => a + (d.file_size ?? 0), 0)
  return (
    <section className="panel" style={{ marginTop: 14 }}>
      <div className="panel-h">
        <div>
          <h2>저장소 사진 정리 (용량 절감)</h2>
          <p>큰 사진을 먼저 내 컴퓨터 폴더에 원본으로 저장한 뒤, 긴 변 {MAX_SIDE}px 이하·고화질로 줄여 곳간에 다시 올립니다. 문서·홍보 자료의 연결은 그대로입니다.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn sec" onClick={scan} disabled={busy}>대상 확인</button>
          <button className="btn pri" onClick={run} disabled={busy || !list || list.length === 0}>원본 저장 후 줄이기</button>
          {busy && <button className="btn sec" onClick={() => { stop.current = true }}>중지</button>}
        </div>
      </div>
      <div style={{ padding: '4px 4px 10px', fontSize: 13, lineHeight: 1.7 }}>
        {!canPick && <div className="login-alert warn">이 브라우저에서는 폴더 저장 기능을 쓸 수 없습니다. Chrome 또는 Edge 로 열어 주세요.</div>}
        <ol style={{ margin: '0 0 8px 18px', padding: 0 }}>
          <li>바탕화면에 <b>원본</b> 폴더를 새로 만들어 둡니다.</li>
          <li>[대상 확인]으로 줄일 사진을 확인합니다.</li>
          <li>[원본 저장 후 줄이기]를 누르고, 방금 만든 <b>원본</b> 폴더를 선택한 뒤 "파일 보기·수정 허용"을 누릅니다.</li>
        </ol>
        {list && (
          <div>
            줄일 사진 <b>{list.length}장</b> · 합계 <b>{mb(total)}</b> (1.5MB 이상인 JPG·PNG)
            {tifs > 0 && <span className="t-sub"> · TIF {tifs}장은 브라우저에서 줄일 수 없어 제외</span>}
          </div>
        )}
        {prog && (
          <div style={{ marginTop: 6 }}>
            진행 {prog.i} / {prog.n} · 줄임 {prog.ok} · 유지 {prog.keep} · 실패 {prog.fail} · 줄어든 용량 {mb(prog.saved)}
          </div>
        )}
        {msg && <div style={{ marginTop: 6, fontWeight: 700 }}>{msg}</div>}
        {log.length > 0 && (
          <pre style={{ marginTop: 8, padding: 10, background: 'var(--surface-2)', borderRadius: 8, fontSize: 11.5, whiteSpace: 'pre-wrap', maxHeight: 220, overflow: 'auto' }}>{log.join('\n')}</pre>
        )}
      </div>
    </section>
  )
}
