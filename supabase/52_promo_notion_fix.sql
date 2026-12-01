-- 홍보 부서자료: 노션 '대외 홍보자료' 재대조 후 바로잡기 (여러 번 실행해도 안전)
-- 1) 저서 제목을 노션 원문으로 (기존: '천상의 비단, 보배로운 금문' → 순서·제목이 달랐음)
update public.promo_records
   set title = '한국의 디자인 단청 : 보배로운 천상의 비단, 금문'
 where profile_key = 'kdr' and section = 'book'
   and title in ('천상의 비단, 보배로운 금문', '보배로운 천상의 비단, 금문');

-- 2) 주요 약력 두 건에 노션의 기간(2026-04-27) 반영
update public.promo_records set year = '2026.04.27'
 where profile_key = 'kdr' and section = 'career' and year is null
   and title in ('도래헌 대표', '북촌불교미술보존연구소 대표');

-- 확인
select section, year, title from public.promo_records
 where profile_key = 'kdr' and (section = 'book' or (section = 'career' and title like '%대표'))
 order by section, sort;
