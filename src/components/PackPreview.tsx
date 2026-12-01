import { useEffect, useMemo, useRef, useState } from 'react'
import { signed, type PackItem } from '../lib/promo'
import { buildPrintHtml, DEFAULT_OPTS, FONTS, signImages, suggestTemplate, TEMPLATES, unprintable, type PrintOpts } from '../lib/packPrint'

/** 꾸러미 미리보기·인쇄: 왼쪽에서 양식·옵션을 고르면 오른쪽에 A4 결과가 바로 보인다 */
export function PackPreview({ items, title, onClose }: { items: PackItem[]; title: string; onClose: () => void }) {
  const [opts, setOpts] = useState<PrintOpts>(() => ({ ...DEFAULT_OPTS, template: suggestTemplate(items) }))
  const [docTitle, setDocTitle] = useState(title)
  const [urls, setUrls] = useState<Record<string, string> | null>(null)
  const [links, setLinks] = useState<{ name: string; url: string }[]>([])
  const frame = useRef<HTMLIFrameElement>(null)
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

  const html = useMemo(() => (urls ? buildPrintHtml(items, docTitle || title, opts, urls) : ''), [items, docTitle, title, opts, urls])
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
          <div className="pv-tp">
            {TEMPLATES.map((t) => (
              <button key={t.k} className={opts.template === t.k ? 'on' : ''} onClick={() => set('template', t.k)}>
                <b>{t.t}</b><small>{t.d}</small>
              </button>
            ))}
          </div>
          <div className="pv-l">제목</div>
          <input className="pv-in" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
          <div className="pv-l">부제(선택)</div>
          <input className="pv-in" value={opts.subtitle} placeholder="예: 2026 ○○ 사업 제출용" onChange={(e) => set('subtitle', e.target.value)} />
          <div className="pv-l">용지</div>
          {seg(opts.landscape, [{ v: false, t: '세로' }, { v: true, t: '가로' }], (v) => set('landscape', v))}
          <div className="pv-l">글꼴</div>
          <select className="pv-in" value={opts.font} onChange={(e) => set('font', e.target.value as PrintOpts['font'])}>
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
          <small className="pv-hint">화면의 빨간 점선은 쪽이 나뉘는 대략의 위치입니다(인쇄에는 나오지 않음). 인쇄하면 쪽마다 위·아래·좌우 여백이 들어갑니다.</small>
          <div className="pv-ft"><button className="pk-b g" onClick={onClose}>닫기</button><button className="pk-b p" onClick={print} disabled={!urls}>인쇄</button></div>
        </div>
        <div className="pv-main">
          {urls ? <iframe ref={frame} title="미리보기" srcDoc={html} className={`pv-page${opts.landscape ? ' ls' : ''}`} /> : <div className="pv-load">불러오는 중…</div>}
        </div>
      </div>
    </div>
  )
}
