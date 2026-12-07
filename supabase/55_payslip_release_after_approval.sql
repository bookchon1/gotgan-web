-- =====================================================================
-- 곳간 — 급여명세서는 '배포(지급일 기록)된 뒤에만' 직원 본인에게 보이게
--
-- 배경: 지출결의서 결재가 최종 승인된 뒤 급여대장에서 「직원에게 명세서 배포」를 눌러야
--   직원이 수신문서함에서 본인 명세서를 볼 수 있어야 함.
--   기존 정책(ps_read)은 본인 행이면 작성중에도 읽을 수 있어서 pay_date 조건을 추가.
-- 급여담당(app_is_payroll_mgr)은 그대로 전체 조회. 멱등.
-- =====================================================================

do $$ begin
  drop policy if exists ps_read on public.payslips;
  create policy ps_read on public.payslips for select to authenticated
    using ((employee_id = public.app_me() and pay_date is not null) or public.app_is_payroll_mgr());
end $$;

-- 확인: 정책 목록
select policyname, cmd, qual from pg_policies
 where schemaname = 'public' and tablename = 'payslips' order by policyname;
