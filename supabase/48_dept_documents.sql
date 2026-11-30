-- 부서자료: 문서·폴더를 부서별로 나눕니다. 여러 번 실행해도 안전합니다.
-- (파일 저장소 준비(45번)도 포함되어 있어 이 파일 하나만 실행하면 됩니다)

-- 1) 부서 칸 추가
alter table public.document_folders add column if not exists parent_id uuid references public.document_folders(id) on delete cascade;
alter table public.document_folders add column if not exists dept_key text;
alter table public.documents        add column if not exists dept_key text;
create index if not exists document_folders_parent_idx on public.document_folders(parent_id);
create index if not exists document_folders_dept_idx   on public.document_folders(dept_key);
create index if not exists documents_dept_idx          on public.documents(dept_key);

-- 2) 내 부서 확인 함수
create or replace function public.app_my_dept()
returns text language sql stable security definer set search_path = public as $$
  select dept_key from public.employees where id = public.app_me()
$$;
grant execute on function public.app_my_dept() to authenticated;

-- 3) 기존 폴더 배정: 최상위 폴더 이름에 부서명이 들어 있으면 그 부서, 아니면 미술
with recursive tree as (
  select id, id as root_id from public.document_folders where parent_id is null
  union all
  select c.id, t.root_id from public.document_folders c join tree t on c.parent_id = t.id
), root_map as (
  select r.id as root_id,
         coalesce((select v.k from (values ('management','경영'),('art','미술'),('product','상품'),
                   ('promotion','홍보'),('experience','체험'),('education','교육')) v(k,l)
                   where r.name like '%' || v.l || '%' limit 1), 'art') as dk
  from public.document_folders r where r.parent_id is null
)
update public.document_folders f set dept_key = m.dk
from tree t join root_map m on m.root_id = t.root_id
where f.id = t.id and f.dept_key is null;

-- 4) 기존 문서 배정: 폴더가 있으면 그 폴더의 부서, 없으면 올린 사람의 부서(없으면 경영)
update public.documents d set dept_key = f.dept_key
from public.document_folders f where d.folder_id = f.id and d.dept_key is null;
update public.documents d set dept_key = coalesce((select e.dept_key from public.employees e where e.id = d.owner_id), 'management')
where d.dept_key is null;

-- 5) 권한: 같은 부서 직원은 그 부서 자료를 올리고·옮기고·지울 수 있음 (열람은 기존 공유 범위 규칙)
drop policy if exists doc_write_dept on public.documents;
create policy doc_write_dept on public.documents for all to authenticated
  using (dept_key is not null and dept_key = public.app_my_dept())
  with check (dept_key is not null and dept_key = public.app_my_dept());

drop policy if exists dfold_read_all on public.document_folders;
create policy dfold_read_all on public.document_folders for select to authenticated using (true);
drop policy if exists dfold_write_dept on public.document_folders;
create policy dfold_write_dept on public.document_folders for all to authenticated
  using (public.app_is_admin() or (dept_key is not null and dept_key = public.app_my_dept()))
  with check (public.app_is_admin() or (dept_key is not null and dept_key = public.app_my_dept()));

-- 6) 파일 저장소
insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict (id) do nothing;
drop policy if exists doc_obj_ins on storage.objects;
create policy doc_obj_ins on storage.objects for insert to authenticated with check (bucket_id = 'documents');
drop policy if exists doc_obj_read on storage.objects;
create policy doc_obj_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.documents d where d.file_path = name));
drop policy if exists doc_obj_upd on storage.objects;
create policy doc_obj_upd on storage.objects for update to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.documents d where d.file_path = name
         and (d.owner_id = public.app_me() or public.app_is_admin() or d.dept_key = public.app_my_dept())));
drop policy if exists doc_obj_del on storage.objects;
create policy doc_obj_del on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and exists (select 1 from public.documents d where d.file_path = name
         and (d.owner_id = public.app_me() or public.app_is_admin() or d.dept_key = public.app_my_dept())));

notify pgrst, 'reload schema';

-- 결과 확인: 부서별 폴더·문서 수
select coalesce(f.dept_key, d.dept_key) as 부서, f.폴더수, d.문서수
from (select dept_key, count(*) 폴더수 from public.document_folders group by 1) f
full join (select dept_key, count(*) 문서수 from public.documents group by 1) d on d.dept_key = f.dept_key
order by 1;
