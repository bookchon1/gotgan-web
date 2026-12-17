-- =====================================================================
-- 65. 정책관리 (경영 › 정책관리) — 노션 [정책 자금&지원 사업] 구조 그대로
--
-- 노션 연결고리
--   [정책 자금&지원 사업 DB]  ←(관련 사업)←  [정책 자금&지원 사업_회의록]
--     · 사업 페이지 안의 '회의록'·'세부 일정표'는 모두 같은 회의록 DB를 사업별로 필터한 것
--   곳간: policy_programs(사업) ←(program_id)← policy_meetings(회의록·세부 일정)
--   notion_url 이 노션 페이지 주소 → 이 값으로 같은 건을 찾아 갱신(중복 방지·재동기화)
-- 관리자만 보고 쓸 수 있습니다. 여러 번 실행해도 안전합니다.
-- =====================================================================
create table if not exists public.policy_programs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,                      -- 사업명
  agency        text,                               -- 공고 기관명
  kind          text,                               -- 지원사업 유형
  status        text not null default '사전/정보 수집'
                check (status in ('사전/정보 수집','접수/진행중','결과/선정','결과/미선정','결과/중단')),
  apply_start   date, apply_end date,               -- 접수일(기간)
  announce_date date,                               -- 발표일
  info_date     date,                               -- 정보 작성일
  amount        numeric,                            -- 지원 규모(원)
  manager       text, manager_email text,           -- 담당자
  info_url      text, file_url text,                -- 사업 정보 URL, 파일 링크
  summary       text,                               -- 지원사업 주요 내용
  note          text,                               -- 비고
  notion_url    text unique,                        -- 노션 원본 페이지
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table if not exists public.policy_meetings (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid not null references public.policy_programs(id) on delete cascade,  -- 관련 사업
  title       text,                                 -- 주제
  meet_date   date,                                 -- 회의 일시
  author      text,                                 -- 작성자
  body        text,                                 -- 내용
  notion_url  text unique,
  created_at  timestamptz not null default now()
);
create index if not exists policy_meetings_prog on public.policy_meetings(program_id);

alter table public.policy_programs enable row level security;
alter table public.policy_meetings enable row level security;
drop policy if exists pp_all on public.policy_programs;
create policy pp_all on public.policy_programs for all to authenticated using (public.app_is_admin()) with check (public.app_is_admin());
drop policy if exists pm_all on public.policy_meetings;
create policy pm_all on public.policy_meetings for all to authenticated using (public.app_is_admin()) with check (public.app_is_admin());

-- 노션 현재 내용(사업 9건 · 회의록 2건) 반영 — notion_url 기준으로 있으면 갱신, 없으면 등록
insert into public.policy_programs
  (notion_url, name, agency, kind, status, apply_start, apply_end, announce_date, info_date, amount, manager, manager_email, info_url, summary, note)
select v.notion_url, v.name, v.agency, v.kind, v.status, v.apply_start::date, v.apply_end::date, v.announce_date::date, v.info_date::date,
       v.amount::numeric, v.manager, v.manager_email, v.info_url, v.summary, v.note
from (values
  ('https://app.notion.com/p/3a4cd4f9c81980c29b6afeb48b5e4b4c', '[kcdf] 2026 공예 해외진출 컨설팅', 'kcdf', '마케팅 지원', '결과/중단', null, null, null, '2026-04-10', null, null, 'kcdf2026.trade@gmail.com', 'https://www.kcdf.or.kr/brd/board/337/L/menu/284?brdType=R&thisPage=1&bbIdx=8833&brdCodeValue=', '1. 컨설팅 주제 및 방향 논의
임박 과제 또는 수출 목표에 관한 준비 사항 전반 점검
- 점검에 따른 2차 컨설팅 일정 및 목표 수립', '8/6: 김도래 대표님 컨설팅 중단 의사 표현, 전달'),
  ('https://app.notion.com/p/3a4cd4f9c819804b82d2c68b0eda1e34', '2026오늘전통 크라우드 펀딩 지원 사업', 'kcdf', '마케팅 지원', '결과/미선정', '2026-07-01', '2026-07-31', '2026-07-31', '2026-04-27', null, null, null, 'https://www.kcdf.or.kr/brd/board/337/L/menu/284?brdType=R&thisPage=1&bbIdx=8767&brdCodeValue=&searchField=titlecontent&searchText=오늘전통', null, '당년도 내 펀딩 실행, 목표액 성공 달성 사례만 지원 가능'),
  ('https://app.notion.com/p/318cd4f9c81980fdb3e4fce6836649b1', '화성시 사회적경제기금 융자지원사업', '화성시', '융자 지원', '사전/정보 수집', '2026-03-03', '2026-03-06', null, '2026-02-27', 50000000, '이길성', null, null, null, '사업계획서 작성 및 제출 서류 준비중'),
  ('https://app.notion.com/p/314cd4f9c819804cadd0f119ed024937', '화성시 특례보증', '화성시 신용보증', '융자 지원', '사전/정보 수집', null, null, null, '2026-02-23', null, null, null, null, null, '중소기업 조건 미충족으로 신청불가 (※ 노션 지원 규모 값 "10" — 단위 불명이라 비워 둠)'),
  ('https://app.notion.com/p/314cd4f9c81980c3b504e6e65b555523', 'R&D 첫걸음 기업연구소 지원사업', '경기도경제과학진흥원', '실비 지원', '사전/정보 수집', '2026-02-25', '2026-03-09', null, '2026-02-23', null, null, null, null, null, null),
  ('https://app.notion.com/p/30ecd4f9c81980918fd2e5d9a8f5b335', '바코드 리더기 검토', null, '자체검토', '결과/중단', null, null, null, '2026-02-23', null, null, null, null, null, '매출 실적 대비 고정지출 부적합 판단, 중단'),
  ('https://app.notion.com/p/30ecd4f9c819805ba58bc9ea3898becf', '화성시 운전자금 지원사업', '화성시 신용보증', '융자 지원', '결과/선정', '2026-02-20', null, '2026-03-03', '2026-02-20', null, null, null, null, null, '대출은행 변경후 대출 신청예정'),
  ('https://app.notion.com/p/303cd4f9c819806cab52ef4b6d4b13f2', '공방 인턴쉽지원사업', '한국공방', '인력 지원', '결과/선정', null, null, '2026-02-03', null, null, null, null, null, null, null),
  ('https://app.notion.com/p/2f0cd4f9c81981c9802be5a784082700', '콘텐츠 지원 사업', '화성시', '디자인 개발', '사전/정보 수집', '2026-01-20', '2026-05-01', '2026-05-01', '2026-01-21', null, null, null, null, null, null)
) as v(notion_url, name, agency, kind, status, apply_start, apply_end, announce_date, info_date, amount, manager, manager_email, info_url, summary, note)
on conflict (notion_url) do update set
  name = excluded.name, agency = excluded.agency, kind = excluded.kind, status = excluded.status,
  apply_start = excluded.apply_start, apply_end = excluded.apply_end, announce_date = excluded.announce_date,
  info_date = excluded.info_date, amount = excluded.amount, manager = excluded.manager,
  manager_email = excluded.manager_email, info_url = excluded.info_url, summary = excluded.summary,
  note = excluded.note, updated_at = now();

insert into public.policy_meetings (notion_url, program_id, title, meet_date, body)
select v.notion_url, p.id, v.title, v.meet_date::date, v.body
from (values
  ('https://app.notion.com/p/3adcd4f9c819806da8a4f8e963c27bda', 'https://app.notion.com/p/3a4cd4f9c81980c29b6afeb48b5e4b4c', '[Kcdf 2026 공예 해외진출 컨설팅] 1차 미팅', '2026-07-30', $m$[액션 아이템]
· 북촌 → 컨설팅 담당자: 최근 정리한 상품 가격 리스트를 이메일로 전달
· 컨설팅 담당자 → 북촌: 해외용 가격 리스트 양식(템플릿) 참조용 공유
· 북촌: 영문 상품 소개 콘텐츠·브로셔 작성 착수 (기본 12~20개 상품)
· 쇼피(Shopee) 입점 검토·추진
· 인스타그램 등 SNS에 해외 바이어가 연락할 수 있는 창구 상시 열어두기
· 이후 궁금한 점은 이메일·전화·줌으로 수시 소통

[컨설팅 수행사] 노태그코리아 — 국내 브랜드의 해외 진출을 돕는 IT 기반 크로스보더 이커머스·유통 물류 스타트업

[연구소 현황]
· 3대에 걸친 불화·단청 헤리티지 보유 (차별성의 핵심, 일반 시판 연결은 별도 과제)
· 수강생은 내국인 위주(전문가반), 체험반은 외국인 비율 약 80%
· 마케팅은 인스타그램(약 1.8만 팔로워), 블로그 체험단 대행사 연계 수준 / 네이버 스마트스토어 운영 중
· 해외용 자료(가격 리스트, 영문 브로셔 등)는 거의 미비

[해외 진출 전략 방향]
· 국내 포지셔닝을 먼저 정리한 뒤 해외로 확장
· B2B 중심 접근 권장 — 박람회 참가, 바이어 발굴, 소량 거래 반복으로 실적 쌓기
· 타겟: 현장 경험상 유럽 관광객 반응이 가장 높음 / 온라인 입점몰로 시장 반응 확인 후 오프라인 확대
· 트렌디 굿즈보다 정통 콘텐츠(오리지널리티)의 해외 반응 검증이 1차 목표
· 현장 방문 외국인에게 피드백을 수집해 선호 국가·성향 파악

[추천 플랫폼]
· 쇼피: 한국어 지원센터, 난이도 낮음, 한 번 업로드로 동남아 7개국 동시 노출, 국내 배송만 하면 해외 발송 대행
· 핑콩: 디자인 감성·중고가~고가 가능, 국내 지원센터 없음
· 아마존: 현지 재고 필요, 초기 테스트엔 부담 → 후순위
· B2C 반응을 빨리 보려면 쇼피 우선, B2B 여부는 대표님과 협의

[가격 전략]
· 해외 가격은 국내와 1:1로 같게 두지 말고 부가가치·물류를 반영해 높게
· 소비자 직판(B2C)과 바이어 도매(B2B) 가격 구분 / 가격 리스트는 완결성 있게 작성
· 저가 경쟁보다 프리미엄·정통성 포지셔닝 검토

[기간·기대치] 입점 준비 1~2개월, 이후 최소 6개월 꾸준히 운영해야 의미 있는 데이터 확인. 박람회 첫 해는 학습, 2~3년차부터 성과. 사업은 12월까지 운영, 이후에도 전년도 업체들과 소통. 박람회 체크리스트·바이어 레퍼런스 체크 등 지원 가능.$m$),
  ('https://app.notion.com/p/311cd4f9c81980c5b500e1dbab58f447', 'https://app.notion.com/p/30ecd4f9c81980918fd2e5d9a8f5b335', '260224 회의', '2026-02-24', $m$1. 바코드 프린터기 및 프로그램 검토
· 목적: 재고 관리 및 수량 파악 (추적성은 필요 없음)
· 재고 관리·추적성 등 다양한 기능은 별도 프로그램 추가 필요
· 적절한 제품 선택을 위한 비교 장표 작성 (첨부: 바코드프린터_사양_비교.pptx — 노션에 있음)

2. 상품실 업무 매뉴얼이 없으므로 업무 R&R·진행률 정리 필요
· 완제품·출하 제품: 김규리 / 미술실을 참조해 상품실 업무 프로세스 초안 작성(차주)

3. 레이저 각인기(레이저 패커) 구매 필요
· 장비구매 관련 정부 지원 사업이 아직 없어 자체 선구매 후, 지원사업이 있으면 신청 예정

4. 문화재연구소와 북촌불교미술보존연구소가 명유 개발 R&D 진행 예정
· 국내 명유 기준안 참여(가일, KIST), 단청협회(9월) 명유 관련 발표 예정
· K규격: 건조기준에 따른 실험방법·방충기준·고분자 기준 국내 기준 검토 필요
· 문화재 R&D 과제 공고 시 동건으로 신청 예정(사업계획서 또는 특허출원)

5. 서울/경기권 한계를 벗어난 지역의 R&D 과제 수행 필요
· 본사·지점을 지방에 설립해도 문제없고 지원사업 신청도 가능 → 전주·경주·부여 지역 유사 지원 사업 지속 모니터링$m$)
) as v(notion_url, prog_url, title, meet_date, body)
join public.policy_programs p on p.notion_url = v.prog_url
on conflict (notion_url) do update set
  program_id = excluded.program_id, title = excluded.title, meet_date = excluded.meet_date, body = excluded.body;

notify pgrst, 'reload schema';

select p.name as 사업, p.status as 현황, count(m.id) as 회의록
from public.policy_programs p left join public.policy_meetings m on m.program_id = p.id
group by p.id order by p.apply_end desc nulls last;
