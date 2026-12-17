// DB 테이블 타입 (schema.sql 과 1:1). Supabase 응답 타이핑용.

export interface Business {
  code: string
  name: string
  kind: string
  sort: number
}

export interface Department {
  key: string
  label: string
  admin_only: boolean
  locked: boolean
  sort: number
}

export interface Employee {
  id: string
  auth_user_id: string | null
  name: string
  dept_key: string | null
  title: string | null
  join_ym: string | null
  role: 'admin' | 'user'
  is_mgmt: boolean
  is_root: boolean
  status: '재직' | '휴직' | '퇴직'
  email: string | null
  login_email?: string | null // 구글 이메일 — 로그인·일정표 공유용
  phone: string | null
  sort: number
  // --- 상세 인사카드(대기업형) 확장 필드 ---
  emp_no: string | null           // 사번
  birth_md: string | null         // 생일(월-일, 예 '03-15') — 생년(연도)은 저장하지 않음
  gender: string | null           // 성별
  employment_type: string | null  // 고용형태(정규직/계약직/일용직/파견)
  position: string | null         // 직책(팀장/실장 등)
  extra_depts: string[]           // 겸소속(주소속 외 추가 부서 키 목록)
  join_date: string | null        // 입사일(YYYY-MM-DD)
  leave_date: string | null       // 퇴사일
  address: string | null          // 주소
  emergency_name: string | null   // 비상연락처(이름/관계)
  emergency_phone: string | null  // 비상연락처(번호)
  education: string | null        // 최종학력
  career: string | null           // 경력 요약
  certifications: string | null   // 자격증
  memo: string | null             // 인사 메모
}

/** 인사발령 이력 (hr_assignments) */
export interface HrAssignment {
  id: string
  employee_id: string
  eff_date: string                // 발령일
  kind: string                    // 입사/승진/부서이동/보직변경/휴직/복직/퇴직 등
  detail: string | null
  note: string | null
  created_at: string
}

export interface WorkTask {
  id: string
  area: string
  title: string
  dept: string | null
  detail: string | null
  owner_id: string | null
  reg_date: string | null
  start_date: string | null
  due_date: string | null
  status: 'plan' | 'prog' | 'hold' | 'done'
  src: string | null
  src_project_id: string | null
  sort_order: number | null
}

export type ArtStatus = '공고/입찰' | '예정' | '진행' | '완료' | '탈락/보류'

export interface ArtProject {
  id: string
  name: string
  short_name?: string | null // 약칭 (업무일정 등 좁은 곳 표시용)
  client: string | null
  biz_code: string | null
  proj_type: string | null
  kind: '입찰' | '발주' | null
  status: ArtStatus
  progress: number
  now_text: string | null
  est_amount: number
  owner_id: string | null
  contract_base: number
  due_date: string | null
  done_date: string | null
  year: number | null
  // 시안 '입찰·계약' 상세 필드
  bid_method: string | null    // 낙찰 방법
  bid_date: string | null      // 입찰 일정
  contract_date: string | null // 계약일
  start_date: string | null    // 착공일
}

export interface ArtBudget {
  id: string
  project_id: string
  item: string
  alloc: number
  sort: number
}

export interface BudgetChange {
  id: string
  project_id: string
  date: string
  type: '증액' | '감액'
  memo: string | null
  after_amount: number
}

export interface BudgetReceipt {
  id: string
  project_id: string
  kind: '선금' | '기성' | '준공'
  date: string
  amount: number
}

export type StepStatus = 'before' | 'prog' | 'done' | 'na'

export interface ProjectStep {
  id: string
  project_id: string
  seq: number
  title: string
  status: StepStatus
  from_date: string | null
  to_date: string | null
}

export interface StepComment {
  id: string
  step_id: string
  by_id: string | null
  date: string
  text: string
  created_at?: string
  updated_at?: string | null // 수정한 시각 (SQL 22)
}

export interface Advisor {
  id: string
  project_id: string
  name: string
  org: string | null
  phone: string | null
  email: string | null
  default_fee: number
  sort: number
}

export interface ArtStakeholder {
  id: string
  project_id: string
  kind: string
  name: string
  org: string | null
  phone: string | null
  email: string | null
  sort: number
}

export type TxType = '수입' | '지출'

export interface AcctTx {
  id: string
  date: string
  biz_code: string | null
  dept_key: string | null
  tx_type: TxType
  account: string | null
  amount: number
  partner: string | null
  memo: string | null
  project_id: string | null
  budget_item: string | null
  src: '결의서' | '카드' | '대금수령' | '직접' | null
  year: number | null
}

export interface AcctCard {
  id: string
  date: string
  card: string
  bank: string | null
  shop: string | null
  amount: number
  account: string | null
  memo: string | null
  matched: boolean
}

export interface Partner {
  id: string
  name: string
  biz_no: string | null
  kind: string | null
  dept_key: string | null    // 부서 (art·promotion … 기존 등록분은 모두 art)
  memo: string | null
  person: string | null      // 담당자
  title: string | null       // 직책
  phone1: string | null      // 연락처1(대표)
  phone2: string | null      // 연락처2
  email: string | null       // 이메일
  address: string | null     // 주소
}

/** F'cast 계획(예산) — 계정과목별 월별 계획금액 (acct_budget_plan) */
export interface BudgetPlan {
  id: string
  biz_code: string | null
  dept_key: string | null
  tx_type: '수입' | '지출'
  account: string
  year: number
  month: number           // 1~12
  plan_amount: number
}

export interface PayrollRun {
  id: string
  ym: string
  status: '작성중' | '상신완료' | '지급완료' | '반려'
  created_by: string | null
  submitted_at: string | null
  paid_at: string | null
}

export interface Payslip {
  id: string
  run_id: string
  employee_id: string
  base_pay: number
  allowances: number
  d_pension: number
  d_health: number
  d_ltc: number
  d_employment: number
  d_income_tax: number
  d_local_tax: number
  d_other: number
  deductions: number
  net_pay: number
  pay_date: string | null
}

export interface LeaveRecord {
  id: string
  employee_id: string
  leave_type: string
  status: '신청' | '승인' | '반려'
  start_date: string | null
  end_date: string | null
  days: number
  carry_over: number
  granted: number
  reason: string | null
  approver: string | null
  approved_at: string | null
}

export interface Attendance {
  id: string
  employee_id: string
  work_date: string
  check_in: string | null
  check_out: string | null
  status: '근무중' | '완료'
}

export type ApprovalStatus = '기안' | '진행' | '승인' | '반려' | '회수' | '회계접수'

export interface Approval {
  id: string
  doc_no: string | null
  kind: '지출결의서' | '품의' | '휴가' | '일반'
  drafter_id: string | null
  biz_code: string | null
  dept_key: string | null
  title: string | null
  amount: number | null
  account: string | null
  memo: string | null
  project_id: string | null
  budget_item: string | null
  req_date: string | null
  status: ApprovalStatus
  urgent?: boolean
  confidential?: boolean
}

export interface ApprovalLine {
  id: string
  approval_id: string
  seq: number
  approver_id: string | null
  role: '기안' | '검토' | '합의' | '승인' | '회계접수' | '참조'
  decided: '대기' | '승인' | '반려'
  decided_at: string | null
  comment?: string | null
  acted_by?: string | null
}

export interface GotganDocument {
  id: string
  title: string
  body: string | null           // 본문(내용)
  file_path: string | null      // Storage 경로
  file_name: string | null      // 원본 파일명
  file_size: number | null      // 바이트
  category: string | null
  owner_id: string | null
  share_scope: '개인' | '선택' | '전사'
  folder_id: string | null      // 소속 폴더(없으면 미분류)
  dept_key?: string | null      // 소속 부서
  from_approval_id: string | null
  created_at: string
  updated_at: string | null
}

/** 문서보관함 폴더(섹션) */
export interface DocumentFolder {
  id: string
  name: string
  parent_id?: string | null
  dept_key?: string | null
  sort: number
  created_by: string | null
  created_at: string
}

export interface Notice {
  id: string
  title: string
  body: string | null
  pinned: boolean
  author_id: string | null
  created_at: string
  updated_at: string
}

export interface GotganEvent {
  id: string
  date: string
  area: string | null
  title: string
  employee_id: string | null
  google_id?: string | null // 구글 캘린더에서 가져온 일정 (읽기 전용)
  gsync?: string | null
}

export interface Meeting {
  id: string
  date: string
  dept: string | null
  title: string
  attendees: string | null
  body: string | null
}

export interface Inventory {
  id: string
  code: string | null
  category: '완제품' | '부자재' | null
  name: string
  stock: number
  min_qty: number
  unit_price: number
  incoming: number
  location: string | null
  memo: string | null
  updated_at: string
}

export interface PurchaseHistory {
  id: string
  inventory_id: string | null
  code: string | null
  date: string
  qty: number
  unit_price: number
  partner: string | null
  doc_no: string | null
}

// 현장관리 (묶음4a) — 작업자 명부 + 일일기록
export interface SiteWorker {
  id: string
  name: string
  daily_wage: number
  active: boolean
  memo: string | null
}
/** 일일기록 crew 배열 원소 — 그날 투입된 작업자 스냅샷(일당 포함) */
export interface SiteCrewMember {
  worker_id: string | null
  name: string
  wage: number
}
export interface SiteLog {
  id: string
  project_id: string | null
  project_name: string | null
  log_date: string
  work_text: string
  crew: SiteCrewMember[]
  meal_cost: number
  labor_cost: number
  settle_status: '미정산' | '회계처리대기' | '정산완료'
  locked: boolean
  approval_id: string | null
  created_by: string | null
  created_at: string
}

// =====================================================================
// 묶음4b — 부서 전용 화면 (홍보 / 체험 / 교육 진도·자료·납부)
//   supabase/묶음4b_부서화면_스키마.sql 과 1:1
// =====================================================================

/** 홍보 활동 (promo_activities) */
export interface PromoActivity {
  id: string
  title: string
  channel: string | null
  owner_id: string | null
  start_date: string | null
  end_date: string | null
  status: 'plan' | 'prog' | 'done'
  link: string | null
  memo: string | null
}

/** 체험 종류 (experience_types) */
export interface ExperienceType {
  id: string
  name: string
  category: string | null
  target: string | null
  duration: string | null
  capacity: number | null
  place: string | null
  active: boolean
  memo: string | null
}

/** 교육 학생 (edu_students) */
export interface EduStudent {
  id: string
  student_no: string | null
  name: string
  year: number | null
  class_main: string | null
  class_sub: string | null
  active: boolean
}

/** 교육 수업진도 — 학생별 과목 이수 체크 (edu_progress) */
export interface EduProgress {
  id: string
  student_id: string
  section: '이론' | '실기' | '시험'
  subject: string
  done: boolean
  sort: number
}

/** 교육 수업자료 — 이수과목별 자료 메타데이터 (edu_materials) */
export interface EduMaterial {
  id: string
  section: string | null
  subject: string | null
  title: string
  note: string | null
  file_path: string | null
  file_name: string | null
  file_size: number | null
  uploader_id: string | null
}

/** 교육 납부현황 — 월별 수강료 청구·납부 (edu_payments) */
export interface EduPayment {
  id: string
  student_id: string
  charge_ym: string
  charged: number
  paid: number
  method: string | null
  paid_date: string | null
  memo: string | null
}

// 일용직 근무기록 (현장 작업자)
export interface LaborWorker {
  id: string
  name: string
  day_rate: number
  phone: string | null
  active: boolean
}
export interface LaborAttendance {
  id: string
  worker_id: string
  work_date: string
  check_in: string | null // 'HH:MM:SS'
  check_out: string | null
  next_day: boolean
  break_min: number
  project_id: string | null
  dept_key: string | null // 근무 부서
  place: string | null // 업무 내용(무슨 일)
}

/** 정책 자금·지원 사업 (노션 [정책 자금&지원 사업 DB]) */
export interface PolicyProgram {
  id: string
  name: string
  agency: string | null
  kind: string | null
  status: string
  apply_start: string | null
  apply_end: string | null
  announce_date: string | null
  info_date: string | null
  amount: number | null
  manager: string | null
  manager_email: string | null
  info_url: string | null
  file_url: string | null
  summary: string | null
  note: string | null
  notion_url: string | null
  created_at: string
}
/** 정책 사업 회의록·세부 일정 (노션 [정책 자금&지원 사업_회의록], 관련 사업으로 연결) */
export interface PolicyMeeting {
  id: string
  program_id: string
  title: string | null
  meet_date: string | null
  author: string | null
  body: string | null
  notion_url: string | null
  created_at: string
}

/** 계정관리 — 노션 [실별 온라인 관리 정보] (공용 계정, 재직 직원 조회 / 관리자 수정) */
export interface OnlineAccount {
  id: string
  name: string
  dept: string | null
  kinds: string[]
  status: '사용중' | '미사용' | '삭제예정'
  login_id: string | null
  password: string | null
  url: string | null
  admin_url: string | null
  cost: number | null
  note: string | null
  modified_on: string | null
  notion_url: string | null
  created_at: string
}

/** 업무지침 — 실(부서)별 업무 매뉴얼 (노션 [○○실_업무 매뉴얼]) */
export interface DeptGuide {
  id: string
  dept_key: string
  team: string | null
  title: string
  summary: string | null
  owner: string | null
  cycle: string | null
  steps: string | null
  materials: string | null
  cautions: string | null
  body: string | null
  sort: number
  source_url: string | null
  created_at: string
  updated_at: string
}
