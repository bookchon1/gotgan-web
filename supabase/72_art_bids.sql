-- =====================================================================
-- 72. 미술 · 입찰관리 — 입찰 공고 검토부터 결과(낙찰·탈락)까지 한 곳에서 관리
--   · 읽기·쓰기: 미술실 직원, 경영지원(입찰 서류 준비) 직원, 관리자
--   · 몇 번을 실행해도 안전합니다(멱등).
-- =====================================================================
create table if not exists public.art_bids (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,                 -- 공고명(사업명)
  client      text,                          -- 발주처
  notice_url  text,                          -- 공고 링크
  notice_date date,                          -- 공고일
  due_date    date,                          -- 입찰 마감일
  due_time    text,                          -- 마감 시각(예: 17:00)
  est_amount  bigint not null default 0,     -- 추정금액
  bid_amount  bigint not null default 0,     -- 투찰금액
  method      text,                          -- 낙찰방법(적격심사·최저가·제한경쟁 등)
  status      text not null default '검토'
              check (status in ('검토','서류준비','제출완료','낙찰','탈락','포기')),
  owner_id    uuid references public.employees(id) on delete set null,   -- 담당
  docs        text,                          -- 제출서류 체크리스트(한 줄에 하나, [x] 완료)
  result_date date,                          -- 결과 발표일
  memo        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists art_bids_due_idx on public.art_bids (due_date);

alter table public.art_bids enable row level security;
drop policy if exists art_bids_all on public.art_bids;
create policy art_bids_all on public.art_bids for all to authenticated
  using (public.app_is_admin() or public.app_my_dept() in ('art', 'management'))
  with check (public.app_is_admin() or public.app_my_dept() in ('art', 'management'));

notify pgrst, 'reload schema';
