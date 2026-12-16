/** 큰 사진을 올리기 전에 화면·인쇄용 크기로 줄인다 (용량·전송량 절감).
 *  - 긴 변 2400px 이하, JPEG 품질 88% → 화면은 물론 A4 인쇄까지 육안 차이 거의 없음
 *  - JPEG·PNG 만 처리. 이미 작거나, 줄여도 이득이 없거나, 어떤 이유로든 실패하면 원본을 그대로 쓴다.
 *  - 원본은 각자 따로 보관(바탕화면 '원본' 폴더 등)하세요. 곳간에는 줄인 사진이 저장됩니다. */
export const MAX_SIDE = 2400
const MIN_BYTES = 1_200_000 // 이보다 작고 크기도 작으면 손대지 않음
const JPEG_QUALITY = 0.88

function kindOf(f: File): 'jpeg' | 'png' | null {
  const t = (f.type || '').toLowerCase()
  const n = f.name.toLowerCase()
  if (t === 'image/jpeg' || /\.jpe?g$/.test(n)) return 'jpeg'
  if (t === 'image/png' || /\.png$/.test(n)) return 'png'
  return null
}

async function decode(f: File): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' })
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() }
    } catch {
      /* 아래 방식으로 재시도 */
    }
  }
  const url = URL.createObjectURL(f)
  const img = new Image()
  await new Promise<void>((ok, no) => {
    img.onload = () => ok()
    img.onerror = () => no(new Error('이미지를 읽을 수 없습니다'))
    img.src = url
  })
  return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
}

export async function shrinkImage(file: File, minBytes: number = MIN_BYTES): Promise<File> {
  try {
    const kind = kindOf(file)
    if (!kind) return file
    const d = await decode(file)
    try {
      const big = Math.max(d.w, d.h)
      if (big <= MAX_SIDE && file.size < minBytes) return file
      const scale = Math.min(1, MAX_SIDE / big)
      const w = Math.max(1, Math.round(d.w * scale))
      const h = Math.max(1, Math.round(d.h * scale))
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const ctx = cv.getContext('2d')
      if (!ctx) return file
      if (kind === 'jpeg') {
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, w, h)
      }
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(d.src, 0, 0, w, h)
      const type = kind === 'jpeg' ? 'image/jpeg' : 'image/png'
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, type, JPEG_QUALITY))
      if (!blob || blob.size >= file.size * 0.9) return file // 이득이 작으면 원본 유지
      return new File([blob], file.name, { type, lastModified: file.lastModified })
    } finally {
      d.close()
    }
  } catch {
    return file
  }
}
