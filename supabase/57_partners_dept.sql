-- =====================================================================
-- 곳간 — 업체정보(partners)에 '부서' 구분 추가
--   기존에 등록된 업체는 모두 미술(art) 로 지정. 새 업체는 화면에서 부서를 고르며,
--   미술 사업(관계자·자문위원)에서 자동 등록되는 업체는 기본값 art 로 들어감. 멱등.
-- =====================================================================
alter table public.partners add column if not exists dept_key text default 'art';
update public.partners set dept_key = 'art' where dept_key is null;
create index if not exists idx_partners_dept on public.partners(dept_key);
notify pgrst, 'reload schema';

-- 확인
select dept_key, count(*) as n from public.partners group by 1 order by 1;
