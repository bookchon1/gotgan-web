-- 58. 곳간 일정표 ↔ 구글 캘린더 양방향 동기화용 컬럼
--  google_id : 구글 캘린더에서 가져온(구글에서 만든) 일정의 구글 일정 id  (곳간에서는 읽기 전용)
--  gsync     : 마지막으로 양쪽이 일치했던 값 ('날짜|제목') — 어느 쪽이 바뀌었는지 판단용
alter table public.events add column if not exists google_id text;
alter table public.events add column if not exists gsync text;
create unique index if not exists events_google_id_uq on public.events (google_id) where google_id is not null;
-- 구글에서 가져온 일정은 작성자가 없다
alter table public.events alter column employee_id drop not null;
