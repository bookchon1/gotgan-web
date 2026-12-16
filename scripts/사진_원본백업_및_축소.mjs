// ============================================================
//  곳간 · 기존 사진 "원본 백업 → 축소" 스크립트  (대표님/관리자 PC 에서 실행)
//
//  하는 일
//   1) 곳간 저장소(documents)의 큰 사진(JPG·PNG·TIF)을 찾아
//   2) 먼저 바탕화면 '원본' 폴더에 원본 그대로 저장하고 (저장 확인 후에만 다음 단계로)
//   3) 긴 변 2400px · 고화질(JPEG 85%)로 줄여서 같은 경로에 다시 올립니다.
//      → 곳간 화면의 연결(문서·홍보 자료)은 그대로 유지됩니다.
//   · 기본은 "미리보기(dry-run)": 아무것도 바꾸지 않고 대상만 보여줍니다.
//   · 진짜 실행은 맨 끝에 --apply 를 붙입니다.
//   · 원본은 절대 지우지 않으며, 이미 백업된 파일은 덮어쓰지 않습니다. 여러 번 실행해도 안전합니다.
//
//  사용법 (Node 18 이상, Windows PowerShell 기준)
//    1) 이 파일이 있는 폴더에서:   npm i @supabase/supabase-js sharp
//    2) 미리보기:
//         $env:SUPABASE_URL="https://<프로젝트>.supabase.co"
//         $env:SUPABASE_SERVICE_ROLE="<service_role 키>"
//         node 사진_원본백업_및_축소.mjs
//    3) 목록이 맞으면 실행:   node 사진_원본백업_및_축소.mjs --apply
//
//  ※ service_role 키는 Supabase → Project Settings → API 에 있습니다. 이 PC 에서만 쓰고
//    채팅·메신저로 보내지 마세요. 끝나면 PowerShell 창을 닫으면 사라집니다.
//  ※ 실행 중 원본을 한 번 내려받으므로 Supabase 전송량(egress)이 약 0.5GB 쓰입니다(한 번뿐).
// ============================================================
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const URL = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_SERVICE_ROLE
const BUCKET = process.env.BUCKET || 'documents'
const MAX_SIDE = Number(process.env.MAX_SIDE || 2400) // 긴 변(px)
const QUALITY = Number(process.env.QUALITY || 85) // JPEG/TIFF 품질
const MIN_BYTES = Number(process.env.MIN_BYTES || 1_500_000) // 이보다 작은 파일은 건드리지 않음
const MIN_GAIN = 0.8 // 결과가 원본의 80% 이하일 때만 교체
const APPLY = process.argv.includes('--apply')
const CONCURRENCY = 3

if (!URL || !KEY) {
  console.error('환경변수 SUPABASE_URL, SUPABASE_SERVICE_ROLE 를 먼저 설정하세요. (파일 위쪽 사용법 참고)')
  process.exit(1)
}

// ── 바탕화면 '원본' 폴더 ─────────────────────────────────────
function desktopDir() {
  const home = os.homedir()
  const cands = ['Desktop', '바탕 화면', path.join('OneDrive', 'Desktop'), path.join('OneDrive', '바탕 화면')]
  for (const c of cands) {
    const p = path.join(home, c)
    if (fs.existsSync(p)) return p
  }
  return home
}
const OUT = process.env.OUT_DIR || path.join(desktopDir(), '원본')
const BK = path.join(OUT, BUCKET)
const DONE_FILE = path.join(OUT, '처리완료.json')
const LOG_FILE = path.join(OUT, '축소결과.csv')

const db = createClient(URL, KEY, { auth: { persistSession: false } })

// ── 저장소 전체 목록 (폴더를 따라 내려가며) ─────────────────
async function walk(prefix = '') {
  const out = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.storage.from(BUCKET).list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    if (error) throw error
    if (!data || data.length === 0) break
    for (const e of data) {
      const p = prefix ? `${prefix}/${e.name}` : e.name
      if (e.id === null || e.id === undefined) out.push(...(await walk(p))) // 폴더
      else out.push({ path: p, size: Number(e.metadata?.size || 0), mime: e.metadata?.mimetype || '' })
    }
    if (data.length < 1000) break
  }
  return out
}

const extOf = (p) => (p.match(/\.([A-Za-z0-9]+)$/)?.[1] || '').toLowerCase()
const isImg = (p) => ['jpg', 'jpeg', 'png', 'tif', 'tiff'].includes(extOf(p))
const mb = (n) => (n / 1048576).toFixed(1) + 'MB'
const safeName = (s) => s.replace(/[\\/:*?"<>|]/g, '_')

async function shrink(buf, ext) {
  let img = sharp(buf, { failOn: 'none' }).rotate() // 촬영 방향(EXIF) 반영
  img = img.resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
  if (ext === 'png') return await img.png({ compressionLevel: 9 }).toBuffer()
  if (ext === 'tif' || ext === 'tiff') return await img.tiff({ compression: 'jpeg', quality: QUALITY }).toBuffer()
  return await img.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer()
}

async function pool(items, n, fn) {
  let i = 0
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++
        await fn(items[k], k)
      }
    }),
  )
}

async function main() {
  console.log(`\n저장소: ${BUCKET}   ${APPLY ? '【실행 모드】' : '【미리보기 — 아무것도 바꾸지 않습니다】'}`)
  console.log(`원본 보관 폴더: ${BK}`)
  console.log('저장소 목록을 읽는 중…')
  const all = await walk()
  const done = new Set(fs.existsSync(DONE_FILE) ? JSON.parse(fs.readFileSync(DONE_FILE, 'utf8')) : [])
  const cand = all.filter((o) => isImg(o.path) && o.size >= MIN_BYTES && !done.has(o.path))
  const total = all.reduce((a, o) => a + o.size, 0)
  const candSize = cand.reduce((a, o) => a + o.size, 0)
  console.log(`전체 파일 ${all.length}개 / ${mb(total)}`)
  console.log(`대상(사진 ${mb(MIN_BYTES)} 이상, 아직 처리 안 됨) ${cand.length}개 / ${mb(candSize)}`)
  if (!cand.length) return console.log('줄일 사진이 없습니다.')
  if (!APPLY) {
    cand.slice(0, 30).forEach((o) => console.log(`  ${mb(o.size).padStart(8)}  ${o.path}`))
    if (cand.length > 30) console.log(`  … 외 ${cand.length - 30}개`)
    console.log('\n목록이 맞으면 같은 명령 끝에 --apply 를 붙여 다시 실행하세요.')
    return
  }

  // 백업 파일명을 알아보기 쉽게: 문서 제목/파일명 매핑
  const nameByPath = new Map()
  const { data: docs } = await db.from('documents').select('id,title,file_name,file_path').not('file_path', 'is', null).limit(20000)
  for (const d of docs || []) nameByPath.set(d.file_path, d.file_name || d.title || '')

  fs.mkdirSync(BK, { recursive: true })
  if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '﻿저장소경로,백업파일,원본용량,축소후용량,결과\n')
  const log = (...c) => fs.appendFileSync(LOG_FILE, c.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',') + '\n')

  let ok = 0, skip = 0, fail = 0, saved = 0
  await pool(cand, CONCURRENCY, async (o, k) => {
    const tag = `[${k + 1}/${cand.length}] ${o.path}`
    try {
      const ext = extOf(o.path)
      const { data: blob, error } = await db.storage.from(BUCKET).download(o.path)
      if (error) throw error
      const orig = Buffer.from(await blob.arrayBuffer())

      // 1) 원본을 먼저 안전하게 보관 (이미 있으면 덮어쓰지 않음)
      const id8 = o.path.split('/')[0].slice(0, 8)
      const base = safeName((nameByPath.get(o.path) || path.basename(o.path)).replace(/\.[^.]+$/, ''))
      const bkName = `${base}__${id8}_${path.basename(o.path)}`
      const bkPath = path.join(BK, bkName)
      if (!fs.existsSync(bkPath)) fs.writeFileSync(bkPath, orig)
      if (fs.statSync(bkPath).size !== orig.length) {
        // 기존 백업 크기가 다르면(다른 파일과 이름 충돌) 안전을 위해 건너뜀
        throw new Error('백업 파일 확인 실패 — 건너뜀')
      }

      // 2) 줄이기
      const small = await shrink(orig, ext)
      if (small.length > orig.length * MIN_GAIN) {
        skip++
        log(o.path, bkName, orig.length, small.length, '이득이 작아 유지')
        done.add(o.path)
        console.log(`${tag}  유지(이득 작음)`)
        return
      }

      // 3) 같은 경로에 다시 올리기
      const ct = o.mime || (ext === 'png' ? 'image/png' : ext.startsWith('tif') ? 'image/tiff' : 'image/jpeg')
      const up = await db.storage.from(BUCKET).upload(o.path, small, { upsert: true, contentType: ct, cacheControl: '3600' })
      if (up.error) throw up.error
      ok++
      saved += orig.length - small.length
      done.add(o.path)
      log(o.path, bkName, orig.length, small.length, '축소 완료')
      console.log(`${tag}  ${mb(orig.length)} → ${mb(small.length)}`)
    } catch (e) {
      fail++
      log(o.path, '', o.size, '', '실패: ' + (e?.message || e))
      console.error(`${tag}  실패: ${e?.message || e}`)
    }
    fs.writeFileSync(DONE_FILE, JSON.stringify([...done]))
  })
  fs.writeFileSync(DONE_FILE, JSON.stringify([...done]))
  console.log(`\n완료 — 축소 ${ok}개 · 유지 ${skip}개 · 실패 ${fail}개 · 줄어든 용량 ${mb(saved)}`)
  console.log(`원본 보관: ${BK}\n결과 기록: ${LOG_FILE}`)
  if (fail) console.log('실패한 파일은 같은 명령을 다시 실행하면 이어서 처리됩니다.')
}

main().catch((e) => {
  console.error('실패:', e?.message || e)
  process.exit(1)
})
