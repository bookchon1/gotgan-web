-- =====================================================================
-- 69. 업무지침 (실별 업무 매뉴얼) — 노션 [○○실_업무 매뉴얼] 이관
-- 화면: 업무관리 > 각 실 > 업무지침.  읽기: 재직 직원 / 쓰기: 그 실 직원·관리자
-- 미술 16건 · 상품 7건 · 체험 7건 · 교육 18건 · 경영 4건(대표님 기재 메모)
-- ※ 홍보실은 노션에 내용이 없어(빈 항목 3개) 비워 두었습니다.
-- 모든 실이 같은 양식(요약·담당·주기·진행순서·준비물·유의사항·추가설명)을 씁니다.
-- 몇 번 실행해도 안전: 앱에서 고친 내용은 보존하고 새 것만 추가합니다. (이전 버전을 실행했어도 그대로 다시 실행)
-- =====================================================================
create table if not exists public.dept_guides (
  id         uuid primary key default gen_random_uuid(),
  dept_key   text not null,                 -- art·product·promotion·experience·education·management
  team       text,                          -- 팀(분류)
  title      text not null,
  summary    text,                          -- 한 줄 요약
  owner      text,                          -- 담당
  cycle      text,                          -- 주기·시기
  steps      text,                          -- 진행 순서·체크 항목 (한 줄에 한 단계)
  materials  text,                          -- 준비물·양식 (한 줄에 하나)
  cautions   text,                          -- 유의사항 (한 줄에 하나)
  body       text,                          -- 추가 설명(서식 가능)
  sort       int  not null default 0,
  source_url text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 이미 이전 버전으로 만들었다면 새 칸만 추가
alter table public.dept_guides add column if not exists summary   text;
alter table public.dept_guides add column if not exists owner     text;
alter table public.dept_guides add column if not exists cycle     text;
alter table public.dept_guides add column if not exists steps     text;
alter table public.dept_guides add column if not exists materials text;
alter table public.dept_guides add column if not exists cautions  text;
create index if not exists dept_guides_dept_idx on public.dept_guides(dept_key, sort);
alter table public.dept_guides enable row level security;
drop policy if exists dg_read  on public.dept_guides;
drop policy if exists dg_write on public.dept_guides;
-- 읽기: 재직 직원 (경영 실 지침은 관리자만)
create policy dg_read on public.dept_guides for select to authenticated
  using (public.app_is_admin() or (public.app_is_active_employee() and dept_key <> 'management'));
-- 쓰기: 관리자 또는 그 실 소속 직원
create policy dg_write on public.dept_guides for all to authenticated
  using (public.app_is_admin() or public.app_my_dept() = dept_key)
  with check (public.app_is_admin() or public.app_my_dept() = dept_key);

insert into public.dept_guides (dept_key, team, title, steps, sort, source_url) values
  ('art', '공무팀', '사업전', '· 견적서
· 내역서
· 예산신청서
· 제안서', 0, 'https://app.notion.com/p/2fecd4f9c81980629548d4d7b887a44a'),
  ('art', '공무팀', '사업후', '· 계약관련서류
· 착공관련서류
· 준공관련서류
· 사업금액관련
· 이운관련업무', 1, 'https://app.notion.com/p/2fecd4f9c81980c085fceec167269573'),
  ('art', '공무팀', '마무리', '· 실적증명서 e-수리올리기
· 보고서 인쇄( 책, usb)
· 보고서 소장처, 관리처 보내기
· 현장일지 정리', 2, 'https://app.notion.com/p/2fecd4f9c81980158fdcd988059bf0f0'),
  ('art', '공무팀', '자문회의', '· 다과,식사준비
· 자문회의 참석명단표 만들기
· 주차확인-사무팀 전달
· 자문비 지급서류- 회계팀전달', 3, 'https://app.notion.com/p/2fecd4f9c81980258573e794f6e9fcb6'),
  ('art', '설계팀', '설계', '· 이운방법-공무팀 전달
· 조사방법-조사팀 전달
· 작업자-작업팀 전달
· 보존처리 장소와 환경-작업팀 전달
· 보존처리 방법과 재료-작업팀 전달
· 보관장소
· 자문회의 - 조사팀, 작업팀전달
· 예정공정표 - 조사팀, 작업팀전달
· 보고서 양식
· 납품품목', 4, 'https://app.notion.com/p/2fecd4f9c8198016a193d7d5a2c43ee6'),
  ('art', '설계팀', '준비', '· 재료 준비', 5, 'https://app.notion.com/p/2fecd4f9c8198017a66aea6f485faaff'),
  ('art', '설계팀', '보고서', '· 납품 품목 확인
· 보고서 완료
· 보고서 확인 받기', 6, 'https://app.notion.com/p/2fecd4f9c81980dfa8c5d592d5819f62'),
  ('art', '설계팀', '자문회의', '· 준비- 설계-과정까지 정리
· 조사팀에서 받은 내용 내역서 까지 마무리 —공무팀 전달
· 스케쥴 관리
· 자문회의 발표', 7, 'https://app.notion.com/p/2fecd4f9c81980c4959ce1a7c5a5899d'),
  ('art', '조사팀', '조사', '· 조사 방법
· 인문학 조사-소장처, 장소, 유물, 유사유물
· 기초 조사-크기, 무게, 손상지도 (물리적, 화학적, 생물학적)
· 과학적 조사
· 환경 조사
· 테스트', 8, 'https://app.notion.com/p/2fecd4f9c8198041ae57c498263ef54b'),
  ('art', '조사팀', '논의', '· 논의사항 정리
· 자문이행사항 정리', 9, 'https://app.notion.com/p/2fecd4f9c81980e7b0f4d2e8f42093fa'),
  ('art', '조사팀', '자문회의', '· 표지-목차-개요-조사까지 정리
· 결과까지 정리해서 설계팀 전달
· 자문의견서정리
· 자문회의사진촬영
· e수리 보고서 관련', 10, 'https://app.notion.com/p/2fecd4f9c81980f28215f2e2b92564e2'),
  ('art', '조사팀', '결과', '· 기초조사 전후비교
· 과학적조사 전후비교
· 환경조사 전후비교
· 테스트 전후비교', 11, 'https://app.notion.com/p/2fecd4f9c819803a9af7c57351667048'),
  ('art', '작업팀', '과정', '· 서화
· 조형
· 건축', 12, 'https://app.notion.com/p/2fecd4f9c81980419751c33a9759eb8f'),
  ('art', '작업팀', '작업', '· 작업 사진 촬영
· 내용 정리', 13, 'https://app.notion.com/p/2fecd4f9c81980349ab3f6cf6dce7aed'),
  ('art', '작업팀', '현장일지', '· 1.작업날짜
· 2.작업인원
· 3.작업내용
· 4.재료비 경비 정리
· 5.특이사항', 14, 'https://app.notion.com/p/2fecd4f9c81980ceaafcf23b3d828cd2'),
  ('art', '작업팀', '자문회의', '· 자문회의 준비', 15, 'https://app.notion.com/p/2fecd4f9c8198000b04dd954041c45be'),
  ('product', '상품', '화구관리', null, 0, 'https://app.notion.com/p/2ffcd4f9c8198014a983fcdaecda67d2'),
  ('product', '상품', '체험키트관리', null, 1, 'https://app.notion.com/p/2ffcd4f9c8198060b4c6c2a349717216'),
  ('product', '상품', '공예품관리', null, 2, 'https://app.notion.com/p/2ffcd4f9c81980119e4df7873a664de8'),
  ('product', '작품', '김도래작품관리', null, 3, 'https://app.notion.com/p/2ffcd4f9c8198061b65ee4e2c0d885fb'),
  ('product', '작품', '수공예품관리', null, 4, 'https://app.notion.com/p/2ffcd4f9c81980129331cdd32d1483d0'),
  ('product', null, '스토어 관리', null, 5, 'https://app.notion.com/p/2f0cd4f9c819809ca9aed48bc8857b90'),
  ('product', '대표님 기재', '실별 업무 및 보고 사항', '· 재고 파악
· 포장·발송
· 운장관리
· 페이스북, 인스타, 블로그, 쓰레드
· 네이버쇼핑, 쿠팡, 화방넷, 학교, 회사 결제 확인', 6, 'seed:product:대표님기재'),
  ('experience', '체험', '체험 프로그램 만들기', null, 0, 'https://app.notion.com/p/2fecd4f9c8198084a670ff4f318644a5'),
  ('experience', '체험', '체험 이벤트', null, 1, 'https://app.notion.com/p/2fecd4f9c81980afb4a4ecd9a4e7f8ca'),
  ('experience', '체험', '체험 문의 답변', null, 2, 'https://app.notion.com/p/2fecd4f9c819800a9fa3e084f782fb22'),
  ('experience', '대관', '대관문의 답변', null, 3, 'https://app.notion.com/p/2ffcd4f9c819807c9844daa2aa39700f'),
  ('experience', '대관', '대관 설명', null, 4, 'https://app.notion.com/p/2ffcd4f9c819805da6b4e014124c8a5d'),
  ('experience', '한옥', '한옥 꾸미기', null, 5, 'https://app.notion.com/p/2fecd4f9c81980d1acb1f8734d978015'),
  ('experience', '한옥', '한옥 청소', null, 6, 'https://app.notion.com/p/2fecd4f9c819803e8e7ec569a2492b85'),
  ('education', '수업 관리', '오늘의 수업내용 정리', null, 0, 'https://app.notion.com/p/2ffcd4f9c81980f0b99ef862907fffac'),
  ('education', '수업 관리', '숙제, 시험, 준비물 공지', null, 1, 'https://app.notion.com/p/2ffcd4f9c81980ebbc61f68c274e1b43'),
  ('education', '수업 관리', '년간수업계획', null, 2, 'https://app.notion.com/p/2ffcd4f9c819806c827ec859e7587020'),
  ('education', '수업 관리', '수업자료', '· ppt
· 영상
· 책
· 프린트물', 3, 'https://app.notion.com/p/2ffcd4f9c819809e9d60f3d991c26c14'),
  ('education', '학생 관리', '개별학생 진도표 관리', null, 4, 'https://app.notion.com/p/2ffcd4f9c8198047bd91e8be7b3b8f9e'),
  ('education', '학생 관리', '학생 수강료 관리', null, 5, 'https://app.notion.com/p/2ffcd4f9c8198027802ffdcbab1418b3'),
  ('education', '학생 관리', '공지사항 보내기', null, 6, 'https://app.notion.com/p/2ffcd4f9c81980f5ac8ec84da92c7664'),
  ('education', '학생 관리', '학생 질문 응대', null, 7, 'https://app.notion.com/p/2ffcd4f9c81980ee9cb8ef692fe11f8f'),
  ('education', '강사 관리', '강의분배', null, 8, 'https://app.notion.com/p/2ffcd4f9c81980c7bc03d48d5f521377'),
  ('education', '강사 관리', '강의 자료 만들어주기', '· ppt', 9, 'https://app.notion.com/p/2ffcd4f9c81980c79fe3e5e1bd927ed8'),
  ('education', '강사 관리', '체험도구 도와주기', null, 10, 'https://app.notion.com/p/2ffcd4f9c81980d6b6a8c6b439cdf2c7'),
  ('education', '강사 관리', '강사료 지급하기', null, 11, 'https://app.notion.com/p/2ffcd4f9c81980bcaf0cc43eddbb0ea4'),
  ('education', '기타관리', '수료증 만들기', null, 12, 'https://app.notion.com/p/2ffcd4f9c819809983e9f0dd2fac5a66'),
  ('education', '기타관리', '기준표 만들기', '· 커리큘럼 (전문반/ 취미반)
· 수강료
· 질문답변지
· 강사료', 13, 'https://app.notion.com/p/2ffcd4f9c81980ab8341da780e70dc45'),
  ('education', '기타관리', '공지 서식', '· 수험료
· 휴강
· 보강
· 특강
· 세미나 답사
· 설명회', 14, 'https://app.notion.com/p/2ffcd4f9c819806ab2c6f57f3e62455d'),
  ('education', '기타관리', '설명회', '· 대관
· 공지
· 인원파악
· 다과준비
· 발표준비
· ppt', 15, 'https://app.notion.com/p/2ffcd4f9c8198023a86de9da1a5b84ef'),
  ('education', '기타관리', '답사', '· 인원파악
· 답사지
· 예매
· 다과준비
· 식당예약', 16, 'https://app.notion.com/p/2ffcd4f9c819803f8f4cf89f60cc8858'),
  ('education', '기타관리', '현장학습', '· 진행률 확인
· 현장보내기', 17, 'https://app.notion.com/p/2ffcd4f9c819800bb124fbd8be03ea52'),
  ('management', '사무', '사무 업무', '· 실별 업무 및 보고사항
· 비품 관리
· 청소, 정리
· 회의 준비
· 카드대금
· 임대료
· 관리비', 0, 'seed:management:사무'),
  ('management', '노무', '노무 업무', '· 급여대장
· 노무대장
· 근태관리
· 연차관리
· 자문비 관리 (인건비, 보험료 5일)', 1, 'seed:management:노무'),
  ('management', '세무', '세무 업무', '· 세금 납부
· 보고서
· 카드비용 (국세, 지방세 10)', 2, 'seed:management:세무'),
  ('management', '재무', '재무 업무', '· 월별 현황
· 대출 대장, 대출비용 확인
· 정책 자금 확인 (대출 15일)', 3, 'seed:management:재무')
on conflict (source_url) do update set
  steps = coalesce(dept_guides.steps, excluded.steps),
  body  = case when dept_guides.body = excluded.steps then null else dept_guides.body end;

select dept_key as 실, count(*) as 지침수 from public.dept_guides group by dept_key order by dept_key;
