-- =====================================================================
-- 71. 대시보드 휴가 — '신청(결재 전)' 휴가도 함께 보여주고 상태를 내려줍니다
--   · 오늘 휴가 / 이번 주 예정에 승인·신청 휴가가 나오고, 신청 건은 '신청'으로 표시됩니다.
--   · 몇 번을 실행해도 안전합니다.
-- =====================================================================
drop function if exists public.dash_leaves(date, date);
create function public.dash_leaves(p_from date, p_to date)
returns table (employee_id uuid, employee_name text, leave_type text, start_date date, end_date date, status text)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, lr.leave_type, lr.start_date::date, lr.end_date::date, lr.status
  from public.leave_records lr
  join public.employees e on e.id = lr.employee_id
  where public.app_is_active_employee()
    and lr.status in ('승인', '신청')
    and coalesce(lr.leave_type, '') <> '이월'
    and lr.start_date is not null
    and lr.start_date::date <= p_to
    and coalesce(lr.end_date, lr.start_date)::date >= p_from
    and e.status = '재직'
  order by lr.start_date, e.name
$$;
grant execute on function public.dash_leaves(date, date) to authenticated;
notify pgrst, 'reload schema';
