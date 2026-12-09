// 곳간 일정표 ↔ 구글 캘린더 동기화 핵심 로직 (순수 함수 — 외부 호출 없음, 테스트 가능)
// 파일명이 _ 로 시작하면 Vercel 이 별도 함수로 만들지 않는다.

export const WINDOW_BACK = 60 // 오늘 기준 과거 일수
export const WINDOW_FWD = 400 // 오늘 기준 미래 일수

const hex = (uuid) => uuid.replace(/-/g, '')
const unhex = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
/** 구글 일정 id: 곳간 일정 ev / 휴가 lv / 업무 tk + uuid(하이픈 제거). 구글 id 규칙(a-v, 0-9) 에 맞는다. */
export const gid = (kind, uuid) => kind + hex(uuid)
export function parseOurId(id) {
  const m = /^(ev|lv|tk)([0-9a-f]{32})$/.exec(id || '')
  return m ? { kind: m[1], uuid: unhex(m[2]) } : null
}

export const ymd = (d) => d.toISOString().slice(0, 10)
export function addDays(s, n) {
  const d = new Date(`${s}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return ymd(d)
}
export const diffDays = (a, b) => Math.round((+new Date(`${b}T00:00:00Z`) - +new Date(`${a}T00:00:00Z`)) / 86_400_000)
export function windowOf(todayStr) {
  return { from: addDays(todayStr, -WINDOW_BACK), to: addDays(todayStr, WINDOW_FWD) }
}

const MAX_SPAN = 62 // 여러 날 일정 하루씩 펼치는 최대 일수

/** 구글 일정 1건 → 곳간 일정 항목들 (여러 날이면 하루씩) */
export function gToItems(g, our) {
  const title0 = (g.summary || '').trim() || '(제목 없음)'
  const s = g.start || {}
  const e = g.end || {}
  let first, last, time = null
  if (s.date) {
    first = s.date
    last = e.date ? addDays(e.date, -1) : s.date // 종료일은 포함하지 않음
  } else if (s.dateTime) {
    first = s.dateTime.slice(0, 10)
    last = e.dateTime ? e.dateTime.slice(0, 10) : first
    time = s.dateTime.slice(11, 16)
  } else return []
  if (last < first) last = first
  // 곳간에서 만든 일정(ev)은 하루짜리 — 날짜는 시작일, 제목은 그대로
  if (our && our.kind === 'ev') return [{ key: g.id, date: first, title: title0 }]
  const n = Math.min(diffDays(first, last) + 1, MAX_SPAN)
  const title = time ? `${time} ${title0}` : title0
  const items = []
  for (let i = 0; i < n; i++) items.push({ key: n === 1 ? g.id : `${g.id}@${addDays(first, i)}`, date: addDays(first, i), title })
  return items
}

const AREA_LABEL = { art: '미술', management: '경영', product: '상품', promotion: '홍보', experience: '체험', education: '교육' }
const AREA_COLOR = { art: '9', management: '3', product: '5', promotion: '4', experience: '6', education: '10' }
const TASK_ST = { plan: '예정', prog: '진행', hold: '보류', done: '완료' }

/** 곳간 휴가·업무 → 구글로 단방향 보낼 일정 (id → 내용) */
export function desiredOneWay({ leaves, empName, win }) {
  const D = new Map()
  for (const lv of leaves) {
    const s = (lv.start_date || '').slice(0, 10)
    const e = (lv.end_date || '').slice(0, 10) || s
    if (!s || s > win.to || e < win.from) continue
    const nm = lv.employee_id ? empName[lv.employee_id] || '' : ''
    D.set(gid('lv', lv.id), {
      summary: `${nm ? nm + ' ' : ''}${lv.leave_type || '휴가'}`,
      start: s,
      endIncl: e < s ? s : e,
      description: '곳간 · 승인된 휴가 (곳간에서 관리 — 구글에서 고쳐도 되돌려집니다)',
      colorId: '8',
    })
  }
  return D
}

const newerLocal = (row, g) => {
  const lt = Date.parse(row.updated_at || '')
  const gt = Date.parse(g.updated || '')
  return Number.isFinite(lt) && Number.isFinite(gt) && lt > gt
}

/** 곳간 업무일정 → 구글 일정 내용 */
export function taskDesired(tk) {
  const s = (tk.start_date || '').slice(0, 10)
  const e = (tk.due_date || '').slice(0, 10) || s
  return {
    summary: tk.title,
    start: s,
    endIncl: e < s ? s : e,
    description: `곳간 · 업무일정 · ${AREA_LABEL[tk.area] || tk.dept || ''} · ${TASK_ST[tk.status] || tk.status}${tk.detail ? '\n' + tk.detail : ''}\n(구글에서 제목·기간을 고치면 곳간 업무현황에도 반영됩니다)`,
    colorId: AREA_COLOR[tk.area] || '7',
  }
}
const tkKey = (start, due, title) => `${start}|${due}|${title}`
/** 구글 일정의 기간(포함) */
function gSpan(g) {
  const s = g.start || {}
  const e = g.end || {}
  let first, last
  if (s.date) { first = s.date; last = e.date ? addDays(e.date, -1) : s.date }
  else if (s.dateTime) { first = s.dateTime.slice(0, 10); last = e.dateTime ? e.dateTime.slice(0, 10) : first }
  else return null
  if (last < first) last = first
  return { first, last }
}

const gStart = (g) => (g.start && (g.start.date || (g.start.dateTime || '').slice(0, 10))) || ''
const gEndExcl = (g) => (g.end && g.end.date) || ''

/**
 * 동기화 계획 — 무엇을 곳간 DB 에, 무엇을 구글에 쓸지 계산만 한다.
 *  G: 구글 일정 목록, L: 곳간 events 행들, oneWay: desiredOneWay() 결과
 *  규칙(곳간 일정 ev): 마지막 동기화 값(gsync)과 비교해 바뀐 쪽을 따른다. 양쪽 다 바뀌면 구글 우선.
 *  구글에서만 만든 일정은 곳간에 읽기 전용으로 가져온다(google_id). 곳간에서 지우면 구글에서도 지워진다.
 *  휴가·업무는 곳간 → 구글 단방향.
 */
export function plan({ G, L, oneWay, tasks = [], win }) {
  const local = { insert: [], update: [], remove: [], taskUpdate: [] }
  const google = { create: [], put: [], remove: new Set() }
  const inWin = (d) => d >= win.from && d <= win.to

  const gItems = new Map()
  const oneWayInG = new Map()
  const tkInG = new Map()
  for (const g of G) {
    const our = parseOurId(g.id)
    if (our && our.kind === 'lv') {
      oneWayInG.set(g.id, g)
      continue
    }
    if (our && our.kind === 'tk') {
      tkInG.set(g.id, g)
      continue
    }
    for (const it of gToItems(g, our)) if (inWin(it.date) || our) gItems.set(it.key, { ...it, g, our })
  }

  const keyOf = (r) => r.google_id || gid('ev', r.id)
  const localByKey = new Map(L.map((r) => [keyOf(r), r]))

  for (const [key, gi] of gItems) {
    const row = localByKey.get(key)
    if (!row) {
      if (gi.our) google.remove.add(gi.g.id) // 곳간에서 삭제된 일정 → 구글에서도 삭제
      else local.insert.push({ date: gi.date, title: gi.title, area: 'personal', employee_id: null, google_id: key, gsync: `${gi.date}|${gi.title}` })
      continue
    }
    const curL = `${(row.date || '').slice(0, 10)}|${row.title}`
    const curG = `${gi.date}|${gi.title}`
    if (curL === curG) {
      if (row.gsync !== curG) local.update.push({ id: row.id, gsync: curG })
    } else if (row.gsync === curG && !row.google_id) {
      // 곳간에서 바뀜 → 구글에 반영 (구글에서 만든 읽기 전용 일정은 해당 없음)
      google.put.push({ id: gi.g.id, rowId: row.id, summary: row.title, date: (row.date || '').slice(0, 10), existing: gi.g, description: gi.g.description })
      local.update.push({ id: row.id, gsync: curL, afterPut: gi.g.id })
    } else if (row.gsync !== curL && !row.google_id && newerLocal(row, gi.g)) {
      // 양쪽 모두 바뀜 → 나중에 수정한 쪽이 우선 (곳간이 더 늦음)
      google.put.push({ id: gi.g.id, rowId: row.id, summary: row.title, date: (row.date || '').slice(0, 10), existing: gi.g, description: gi.g.description })
      local.update.push({ id: row.id, gsync: curL, afterPut: gi.g.id })
    } else {
      local.update.push({ id: row.id, date: gi.date, title: gi.title, gsync: curG }) // 구글에서 바뀜(또는 양쪽 중 구글이 더 늦음)
    }
  }

  for (const row of L) {
    if (gItems.has(keyOf(row))) continue
    const d = (row.date || '').slice(0, 10)
    if (row.google_id) local.remove.push(row.id) // 구글에서 삭제됨
    else if (row.gsync) local.remove.push(row.id) // 한 번 동기화된 뒤 구글에서 삭제됨
    else google.create.push({ id: gid('ev', row.id), summary: row.title, date: d, rowId: row.id })
  }


  // 업무일정: 곳간 업무현황 ↔ 구글 양방향 (사업 연동 업무는 곳간→구글 단방향)
  const taskIds = new Set()
  for (const tk of tasks) {
    const s0 = (tk.start_date || '').slice(0, 10)
    const e0 = (tk.due_date || '').slice(0, 10) || s0
    if (!s0 || s0 > win.to || e0 < win.from) continue
    const id = gid('tk', tk.id)
    taskIds.add(id)
    const d = taskDesired(tk)
    const g = tkInG.get(id)
    if (!g) { google.create.push({ id, oneWay: d, rowId: tk.id, isTask: true }); continue }
    const sp = gSpan(g)
    if (!sp) continue
    const curL = tkKey(d.start, d.endIncl, tk.title)
    const curG = tkKey(sp.first, sp.last, (g.summary || '').trim() || '(제목 없음)')
    const locked = !!tk.src_project_id
    const descDiff = (g.description || '') !== d.description
    const pushLocal = () => {
      google.put.push({ id, oneWay: d, rowId: tk.id, isTask: true, afterKey: curL })
    }
    if (curL === curG) {
      if (tk.gsync !== curL) local.taskUpdate.push({ id: tk.id, gsync: curL })
      if (descDiff) google.put.push({ id, oneWay: d })
    } else if (locked || !tk.gsync || tk.gsync === curG) {
      pushLocal() // 곳간에서 바뀜(또는 첫 동기화·사업연동) → 구글에 반영
    } else if (tk.gsync === curL) {
      local.taskUpdate.push({ id: tk.id, title: (g.summary || '').trim() || tk.title, start_date: sp.first, due_date: sp.last, gsync: curG }) // 구글에서 바뀜
    } else if (newerLocal({ updated_at: tk.updated_at }, g)) {
      pushLocal() // 양쪽 모두 바뀜 → 나중에 수정한 쪽 우선
    } else {
      local.taskUpdate.push({ id: tk.id, title: (g.summary || '').trim() || tk.title, start_date: sp.first, due_date: sp.last, gsync: curG })
    }
  }
  for (const id of tkInG.keys()) if (!taskIds.has(id)) google.remove.add(id) // 곳간에서 삭제·기간 밖 → 구글에서 제거

  // 휴가: 곳간 → 구글 (구글 쪽이 다르면 곳간 기준으로 덮어씀)
  for (const [id, d] of oneWay) {
    const g = oneWayInG.get(id)
    const endExcl = addDays(d.endIncl, 1)
    if (!g) google.create.push({ id, oneWay: d })
    else if (gStart(g) !== d.start || gEndExcl(g) !== endExcl || (g.summary || '') !== d.summary || (g.description || '') !== d.description) {
      google.put.push({ id, oneWay: d })
    }
  }
  for (const id of oneWayInG.keys()) if (!oneWay.has(id)) google.remove.add(id)

  return { local, google: { create: google.create, put: google.put, remove: [...google.remove] } }
}

/** 구글 일정 본문 (all-day) */
export function gBody(op) {
  if (op.oneWay) {
    const d = op.oneWay
    return {
      summary: d.summary,
      description: d.description,
      colorId: d.colorId,
      start: { date: d.start },
      end: { date: addDays(d.endIncl, 1) },
      status: 'confirmed',
      transparency: 'transparent',
    }
  }
  // 곳간 일정(ev): 구글에서 시간 지정 일정으로 바뀐 것은 시간을 유지하고 제목만 맞춘다
  const ex = op.existing
  if (ex && ex.start && ex.start.dateTime && ex.start.dateTime.slice(0, 10) === op.date) {
    return { summary: op.summary, status: 'confirmed' }
  }
  return {
    summary: op.summary,
    description: op.description || '곳간 · 개인일정',
    start: { date: op.date },
    end: { date: addDays(op.date, 1) },
    status: 'confirmed',
    transparency: 'transparent',
  }
}
