import { useEffect, useMemo, useRef, useState } from 'react'
import { copyPack, mailPack, signed, zipPack, type PackItem } from '../lib/promo'
import { buildPrintHtml, DEFAULT_OPTS, FONTS, signImages, suggestTemplate, TEMPLATES, unprintable, type PrintOpts } from '../lib/packPrint'

/** 선택한 자료 미리보기·인쇄: 왼쪽에서 양식·옵션을 고르면 오른쪽에 A4 결과가 바로 보인다 */
export function PackPreview({ items, title, onClose }: { items: PackItem[]; title: string; onClose: () => void }) {
  const [opts, setOpts] = useState<PrintOpts>(() => ({ ...DEFAULT_OPTS, template: suggestTemplate(items) }))
  const [docTitle, setDocTitle] = useState(title)
  const [urls, setUrls] = useState<Record<string, string> | null>(null)
  const [links, setLinks] = useState<{ name: string; url: string }[]>([])
  const frame = useRef<HTMLIFrameElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  async function run(fn: () => Promise<void>) {
    setBusy('처리 중…')
    try { await fn() } catch (e) { alert(e instanceof Error ? e.message : '실패했습니다.') } finally { setBusy(null) }
  }
  const fontTouched = useRef(false)
  // 제출용 표·약력서는 명조가 어울려서 처음 한 번만 자동으로 바꿔 준다 (직접 글꼴을 고른 뒤에는 건드리지 않음)
  const setTpl = (k: PrintOpts['template']) => setOpts((o) => ({ ...o, template: k, font: fontTouched.current ? o.font : k === 'table' || k === 'bio' ? 'myeongjo' : 'gothic' }))
  const set = <K extends keyof PrintOpts>(k: K, v: PrintOpts[K]) => setOpts((o) => ({ ...o, [k]: v }))

  useEffect(() => {
    let live = true
    void signImages(items).then((u) => { if (live) setUrls(u) })
    void Promise.all(unprintable(items).map(async (d) => {
      const u = d.kind === 'doc' && d.file_path ? await signed(d.file_path, 3600) : null
      return u ? { name: d.title, url: u } : null
    })).then((l) => { if (live) setLinks(l.filter((x): x is { name: string; url: string } => !!x)) })
    return () => { live = false }
  }, [items])

  const built = useMemo(() => (urls ? buildPrintHtml(items, docTitle || title, opts, urls) : ''), [items, docTitle, title, opts, urls])
  const [html, setHtml] = useState('')
  // 미리보기 화면에서 글을 직접 고치면 dirty. 이때 옵션을 바꿔도 곧바로 덮어쓰지 않고 안내만 띄운다.
  const [dirty, setDirty] = useState(false)
  const dirtyRef = useRef(false)
  useEffect(() => {
    const t = window.setTimeout(() => { if (!dirtyRef.current) setHtml(built) }, 350)
    return () => window.clearTimeout(t)
  }, [built])
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return
      if ((e.data as { pv?: string } | null)?.pv === 'dirty') { dirtyRef.current = true; setDirty(true) }
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])
  const stale = dirty && html !== '' && html !== built
  function applyAgain() { dirtyRef.current = false; setDirty(false); setHtml(built) }
  function print() {
    const w = frame.current?.contentWindow
    if (!w) return
    w.focus()
    w.print()
  }
  const seg = <T extends string | number | boolean>(cur: T, list: { v: T; t: string }[], on: (v: T) => void) => (
    <div className="pv-seg">{list.map((x) => <button key={String(x.v)} className={cur === x.v ? 'on' : ''} onClick={() => on(x.v)}>{x.t}</button>)}</div>
  )
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="pv" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="미리보기·인쇄">
        <div className="pv-side">
          <div className="pv-hd"><b>미리보기·인쇄</b><button className="pv-x" onClick={onClose} aria-label="닫기">✕</button></div>
          <div className="pv-l">양식</div>
          <select className="pv-sel" value={opts.template} onChange={(e) => setTpl(e.target.value as PrintOpts['template'])}>
            {Array.from(new Set(TEMPLATES.map((t) => t.g))).map((g) => (
              <optgroup key={g} label={g}>{TEMPLATES.filter((t) => t.g === g).map((t) => <option key={t.k} value={t.k}>{t.t}</option>)}</optgroup>
            ))}
          </select>
          <div className="pv-td">{TEMPLATES.find((t) => t.k === opts.template)?.d}</div>
          <div className="pv-l">제목</div>
          <input className="pv-in" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
          <div className="pv-l">부제(선택)</div>
          <input className="pv-in" value={opts.subtitle} placeholder="예: 2026 ○○ 사업 제출용" onChange={(e) => set('subtitle', e.target.value)} />
          <div className="pv-l">용지</div>
          {seg(opts.landscape, [{ v: false, t: '세로' }, { v: true, t: '가로' }], (v) => set('landscape', v))}
          <div className="pv-l">글꼴</div>
          <select className="pv-in" value={opts.font} onChange={(e) => { fontTouched.current = true; set('font', e.target.value as PrintOpts['font']) }}>
            {FONTS.map((f) => <option key={f.k} value={f.k}>{f.t}</option>)}
          </select>
          <div className="pv-l">글자 크기 <b>{opts.fs}</b></div>
          <div className="pv-fs">
            <button onClick={() => set('fs', Math.max(9, +(opts.fs - 0.5).toFixed(1)))} aria-label="작게">A−</button>
            <input type="range" min={9} max={20} step={0.5} value={opts.fs} onChange={(e) => set('fs', Number(e.target.value))} />
            <button onClick={() => set('fs', Math.min(20, +(opts.fs + 0.5).toFixed(1)))} aria-label="크게">A+</button>
          </div>
          <div className="pv-l">색상</div>
          {seg(opts.color, [{ v: true, t: '컬러' }, { v: false, t: '흑백' }], (v) => set('color', v))}
          <div className="pv-l">사진 열 수</div>
          {seg(opts.cols, [{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }], (v) => set('cols', v))}
          <label className="pv-ck"><input type="checkbox" checked={opts.showDate} onChange={(e) => set('showDate', e.target.checked)} /> 날짜 표시</label>
          {links.length > 0 && (
            <div className="pv-nt">
              <b>화면에서 인쇄되지 않는 파일</b>
              {links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}
              <small>내려받아 각 프로그램(한글·PDF)으로 인쇄하세요.</small>
            </div>
          )}
          {dirty && (
            <div className="pv-nt">
              <b>직접 수정한 내용이 있습니다</b>
              {stale ? <small>위에서 양식·옵션을 바꾸면 수정 내용이 사라집니다. 지금 옵션을 적용할까요?</small> : <small>양식·옵션을 바꾸면 수정 내용이 사라집니다.</small>}
              <button className="pk-b" onClick={() => { if (window.confirm('직접 수정한 내용이 사라지고 선택한 양식·옵션으로 다시 만듭니다. 계속할까요?')) applyAgain() }}>{stale ? '옵션 적용(수정 내용 초기화)' : '수정 내용 되돌리기'}</button>
            </div>
          )}
          <div className="pv-l">다른 방법으로 내보내기</div>
          <div className="pv-ex">
            <button className="pk-b" disabled={!!busy} onClick={() => run(() => mailPack(items, docTitle || title))}>메일</button>
            <button className="pk-b" disabled={!!busy} onClick={() => run(() => zipPack(items, docTitle || title, (m) => setBusy(m)))}>zip 받기</button>
            <button className="pk-b" disabled={!!busy} onClick={() => run(async () => { alert((await copyPack(items)) ? '글 내용이 복사되었습니다.' : '복사하지 못했습니다.') })}>글 복사</button>
          </div>
          {busy && <small className="pv-hint">{busy}</small>}
          <small className="pv-hint">실제 A4 쪽(210×297mm) 단위로 보이며 인쇄 결과와 같습니다. 왼쪽 종이의 글을 눌러 바로 고칠 수 있습니다(고친 글은 인쇄에 그대로 반영, 글을 많이 늘리면 쪽 경계를 넘을 수 있음). 옵션을 바꾸면 잠시 뒤 다시 그려집니다.</small>
          <div className="pv-ft"><button className="pk-b g" onClick={onClose}>닫기</button><button className="pk-b p" onClick={print} disabled={!urls}>인쇄·PDF 저장</button></div>
        </div>
        <div className="pv-main">
          {urls && html ? <iframe ref={frame} title="미리보기" srcDoc={html} className="pv-page" /> : <div className="pv-load">불러오는 중…</div>}
        </div>
      </div>
    </div>
  )
}
