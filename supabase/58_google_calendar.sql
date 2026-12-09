-- 58. 곳간 일정표 ↔ 구글 캘린더 양방향 동기화용 컬럼
--  google_id : 구글 캘린더에서 가져온(구글에서 만든) 일정의 구글 일정 id  (곳간에서는 읽기 전용)
--  gsync     : 마지막으로 양쪽이 일치했던 값 ('날짜|제목') — 어느 쪽이 바뀌었는지 판단용
alter table public.events add column if not exists google_id text;
alter table public.events add column if not exists gsync text;
create unique index if not exists events_google_id_uq on public.events (google_id) where google_id is not null;
-- 구글에서 가져온 일정은 작성자가 없다
alter table public.events alter column employee_id drop not null;

-- 양쪽을 동시에 고쳤을 때 '나중에 수정한 쪽'을 가리기 위한 수정 시각
alter table public.events add column if not exists updated_at timestamptz not null default now();
create or replace function public.events_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_events_touch on public.events;
create trigger trg_events_touch before update on public.events for each row execute function public.events_touch();

-- 업무일정(work_tasks)도 구글과 양방향 동기화
alter table public.work_tasks add column if not exists gsync text;
alter table public.work_tasks add column if not exists updated_at timestamptz not null default now();
create or replace function public.work_tasks_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_work_tasks_touch on public.work_tasks;
create trigger trg_work_tasks_touch before update on public.work_tasks for each row execute function public.work_tasks_touch();
