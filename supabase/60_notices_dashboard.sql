-- 60. 공지사항 게시판 + 대시보드의 '오늘 휴가자' 조회
--  · notices : 공지사항 (조회=재직자 전체, 등록·수정·삭제=관리자)
--  · dash_leaves(from,to) : 기간에 걸친 '승인된 휴가' 목록(이름·종류·기간만) — 재직자 누구나 조회
--    (leave_records 는 본인·급여담당만 읽을 수 있어서, 필요한 최소 정보만 돌려주는 함수로 제공)

create table if not exists public.notices (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text,
  pinned     boolean not null default false,
  author_id  uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_notices_created on public.notices (pinned desc, created_at desc);

alter table public.notices enable row level security;
drop policy if exists nt_read on public.notices;
create policy nt_read on public.notices for select to authenticated
  using (public.app_is_active_employee());
drop policy if exists nt_write on public.notices;
create policy nt_write on public.notices for all to authenticated
  using (public.app_is_admin()) with check (public.app_is_admin());

create or replace function public.dash_leaves(p_from date, p_to date)
returns table (employee_id uuid, employee_name text, leave_type text, start_date date, end_date date)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, lr.leave_type, lr.start_date::date, lr.end_date::date
  from public.leave_records lr
  join public.employees e on e.id = lr.employee_id
  where public.app_is_active_employee()
    and lr.status = '승인'
    and coalesce(lr.leave_type, '') <> '이월'
    and lr.start_date is not null
    and lr.start_date::date <= p_to
    and coalesce(lr.end_date, lr.start_date)::date >= p_from
    and e.status = '재직'
  order by lr.start_date, e.name
$$;
grant execute on function public.dash_leaves(date, date) to authenticated;

notify pgrst, 'reload schema';
