-- 미술 자료의 '미술' 폴더를 없애고, 안의 폴더·파일을 한 단계 위로 올립니다.
-- (한 번만 실행하세요. 폴더 이름이 정확히 '미술'인 것만 대상입니다.)

-- 1) 안의 폴더를 위로
update public.document_folders c
set parent_id = p.parent_id
from public.document_folders p
where p.dept_key = 'art' and p.name = '미술' and c.parent_id = p.id;

-- 2) 안의 파일을 위로 (최상위면 폴더 없음 = 미술 자료 바로 아래)
update public.documents d
set folder_id = p.parent_id
from public.document_folders p
where p.dept_key = 'art' and p.name = '미술' and d.folder_id = p.id;

-- 3) 빈 '미술' 폴더 삭제
delete from public.document_folders where dept_key = 'art' and name = '미술';

-- 확인: 미술 자료 최상위 폴더와 파일 수
select f.name as 폴더, (select count(*) from public.documents d where d.folder_id = f.id) as 직속파일
from public.document_folders f where f.dept_key = 'art' and f.parent_id is null order by f.sort, f.name;
