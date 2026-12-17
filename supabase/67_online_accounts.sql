-- =====================================================================
-- 67. 계정관리 (노션 [실별 온라인 관리 정보] 29건) — 경영 > 업체정보 아래 메뉴
-- 조회: 재직 직원 누구나(로그인용 공용 계정) / 등록·수정·삭제: 관리자만.
-- 비밀번호는 68번 파일(별도 전달)로 넣습니다. 몇 번 실행해도 안전.
-- =====================================================================
create table if not exists public.online_accounts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  dept        text,                         -- 실별(홍보실·체험실·상품실 …)
  kinds       text[] not null default '{}', -- 유형(업무활용·커머스·홍보마케팅 …)
  status      text not null default '사용중' check (status in ('사용중','미사용','삭제예정')),
  login_id    text,                         -- 아이디
  password    text,                         -- 비밀번호(공용 계정)
  url         text,
  admin_url   text,                         -- URL (관리자 모드)
  cost        numeric,                      -- 유지비
  note        text,
  modified_on date,                         -- 수정 날짜
  notion_url  text unique,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.online_accounts enable row level security;
alter table public.online_accounts add column if not exists password text;
drop policy if exists oa_all on public.online_accounts;
drop policy if exists oa_read on public.online_accounts;
drop policy if exists oa_write on public.online_accounts;
create policy oa_read on public.online_accounts for select to authenticated
  using (public.app_is_active_employee());
create policy oa_write on public.online_accounts for all to authenticated
  using (public.app_is_admin()) with check (public.app_is_admin());

insert into public.online_accounts (notion_url, name, dept, kinds, status, login_id, url, admin_url, modified_on) values
  ('https://app.notion.com/p/42acd4f9c81980eaa01ce24c36c33d55', '채널톡', null, '{}'::text[], '사용중', 'bookchonlab@naver.com', 'https://channel.io/kr', null, null::date),
  ('https://app.notion.com/p/429cd4f9c8198022b474c4dc363f31de', '잡코리아', null, '{}'::text[], '사용중', 'bookchon2025', null, null, null::date),
  ('https://app.notion.com/p/429cd4f9c819808f9ed1f32684db6716', '사람인', null, '{}'::text[], '사용중', 'bookchonlab', 'https://www.saramin.co.kr/zf_user/', null, null::date),
  ('https://app.notion.com/p/428cd4f9c8198086802ffd4abc60f8a4', '경기청년포털 (네이버 로그인)', null, array['홍보마케팅']::text[], '사용중', 'bookchonlab', 'https://youth.gg.go.kr/gg/index.do', null, null::date),
  ('https://app.notion.com/p/428cd4f9c81980e4b5bdd587cd6f6ca7', '종로문화플랫폼 (네이버 로그인)', null, array['홍보마케팅']::text[], '사용중', 'bookchonlab', 'https://culture.jongno.go.kr/media/ko/index.do', null, null::date),
  ('https://app.notion.com/p/428cd4f9c81980a9b199f43fb714c1ad', '서울문화포털', null, array['홍보마케팅']::text[], '사용중', 'bookchonlab', 'https://culture.seoul.go.kr/culture/main/main.do', null, null::date),
  ('https://app.notion.com/p/428cd4f9c8198042aeccdc3039e14eca', '온오프믹스 (네이버 로그인)', '홍보실', array['홍보마케팅']::text[], '사용중', 'bookchonlab', 'https://www.onoffmix.com/', null, null::date),
  ('https://app.notion.com/p/406cd4f9c819800783c8c383937bc52d', '플라우드 노트 프로 (구글 로그인)', '대표자', array['기타']::text[], '사용중', '710dr@bookchon.pro', 'https://web.plaud.ai/file-list?categoryId=allFiles', null, null::date),
  ('https://app.notion.com/p/3f7cd4f9c81980e0be88d520c7e0f6c3', '마이스터net', null, array['기타']::text[], '사용중', 'bookchonlab', 'https://meister.hrdkorea.or.kr/main/main.do', null, null::date),
  ('https://app.notion.com/p/39ecd4f9c819808ea6c2fd3edac166f0', '비즈하우스 (네이버로 로그인)', null, array['기타']::text[], '사용중', 'bookchonlab', 'https://www.bizhows.com/', null, null::date),
  ('https://app.notion.com/p/368cd4f9c819807d9f0ac8145296e5d6', '네이버 스마트플레이스', '체험실', array['북촌단청공방']::text[], '사용중', 'bookchonpr', null, null, null::date),
  ('https://app.notion.com/p/358cd4f9c8198007b2fac71873956a3a', '펜탁스 카메라', '미술실', array['조사기기']::text[], '사용중', 'bookchonlab', 'https://www.saeki.co.kr/main', null, '2026-05-06'::date),
  ('https://app.notion.com/p/341cd4f9c8198036912ad52bcbd0cfdb', '네이버 북촌불교미술보존연구소', '경영지원실', array['업무메일']::text[], '사용중', 'bookchonlab', 'https://www.naver.com', null, null::date),
  ('https://app.notion.com/p/33bcd4f9c819806290c9d745c5c72837', '와디즈 (네이버로 로그인)', '상품실', array['커머스']::text[], '사용중', 'doraeheon', 'https://www.wadiz.kr/web/main', null, null::date),
  ('https://app.notion.com/p/33bcd4f9c819804496fdf97b3377e54c', '국립중앙도서관 ISBN', null, array['업무활용']::text[], '사용중', 'DORAEHEON1', 'https://www.nl.go.kr/seoji/', null, null::date),
  ('https://app.notion.com/p/336cd4f9c81980e9be63f724a49f83f2', '북촌단청공방', null, array['커머스']::text[], '삭제예정', 'ncp_1o2mev_01', null, 'https://sell.smartstore.naver.com/', null::date),
  ('https://app.notion.com/p/336cd4f9c819809d87eefa3619c87e1d', '쿠팡', '상품실', array['커머스']::text[], '사용중', 'bookchon_contact', null, 'https://wing.coupang.com', null::date),
  ('https://app.notion.com/p/336cd4f9c8198061acf9ffc5e03b7763', '화방넷', '상품실', array['커머스']::text[], '사용중', 'dr7102', null, 'https://hwabang.net/member/login.html', null::date),
  ('https://app.notion.com/p/328cd4f9c819809aa324f6c6db01ffa8', 'klook', '체험실', array['홍보마케팅']::text[], '사용중', 'bookcon_contact@naver.com', 'https://merchant.klook.com', null, null::date),
  ('https://app.notion.com/p/327cd4f9c819804b896fe6b5993b6cad', 'ChatGPT (구글로 계속하기)', '홍보실', array['업무활용']::text[], '사용중', 'contact@bookchon.pro', 'https://chatgpt.com/', null, null::date),
  ('https://app.notion.com/p/327cd4f9c81980af8e90c2108c4b2f31', '구글', '홍보실', array['업무활용']::text[], '사용중', 'contact@bookchon.pro', 'https://www.google.com/', null, null::date),
  ('https://app.notion.com/p/327cd4f9c81980b7ac2fe874417e3414', '미리캔버스 (네이버로 로그인)', '홍보실', array['업무활용']::text[], '사용중', 'bookchonlab', 'https://www.miricanvas.com/ko', null, null::date),
  ('https://app.notion.com/p/321cd4f9c819809689dfc628bc500227', '도래헌 페이스북', '홍보실', array['도래헌']::text[], '사용중', 'contact@bookchon.pro', null, null, null::date),
  ('https://app.notion.com/p/319cd4f9c819804ea111d097cf6e8140', '동탄사무실 와이파이(Wifi)', '경영지원실', array['기타']::text[], '사용중', 'bookchon', null, null, null::date),
  ('https://app.notion.com/p/304cd4f9c8198056a58ff9d1bffcbe1e', '도래헌', '상품실', array['커머스']::text[], '사용중', 'doraeheon', 'https://smartstore.naver.com/doraeheon', 'https://sell.smartstore.naver.com', null::date),
  ('https://app.notion.com/p/304cd4f9c8198010a7f5cc8cdba22e7c', '북촌단청몰', '상품실', array['커머스']::text[], '삭제예정', 'bookchonlab', 'https://smartstore.naver.com/bookchonmall', 'https://sell.smartstore.naver.com/#/home/about', '2026-02-23'::date),
  ('https://app.notion.com/p/2f0cd4f9c81981b0a756e036b8151b51', '네이버 블로그', '홍보실', array['북촌단청공방']::text[], '삭제예정', 'bookchon_contact', 'https://blog.naver.com/bookchon_contact', null, null::date),
  ('https://app.notion.com/p/2f0cd4f9c819817eb53bf39fce591782', '북촌불교미술보존연구소 페이스북', '홍보실', array['홍보마케팅']::text[], '사용중', '01089640850', 'https://www.facebook.com/', null, null::date),
  ('https://app.notion.com/p/2f0cd4f9c819819dbb66e2552a6980df', '인스타그램', '홍보실', array['북촌단청공방']::text[], '사용중', 'bookchon_dancheong_workshop', 'https://www.instagram.com/bookchon_dancheong_workshop', null, null::date)
on conflict (notion_url) do update set
  name = excluded.name, dept = excluded.dept, kinds = excluded.kinds, status = excluded.status,
  login_id = excluded.login_id, url = excluded.url, admin_url = excluded.admin_url,
  modified_on = excluded.modified_on, updated_at = now();

select count(*) as 계정수 from public.online_accounts;
