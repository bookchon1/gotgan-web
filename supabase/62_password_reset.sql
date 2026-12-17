-- =====================================================================
-- 62. 로그인 문제 점검 + 비밀번호 초기화 기능
--  ① 점검표(맨 아래 select 2개)로 계정 상태 확인
--  ② 로그인 이메일(구글 이메일)을 바꿨는데 로그인 계정 이메일이 그대로인 사람을 맞춤
--     (SQL 59로 구글 이메일을 넣은 뒤 "비밀번호가 틀리다"고 나오는 가장 흔한 원인)
--  ③ 사용자관리 > '비밀번호 초기화' 버튼용 함수(admin_reset_password) 생성
--  ④ 지금 로그인이 안 되는 사람의 비밀번호를 0000으로 초기화 (아래 이름 목록 수정 가능)
-- 몇 번 실행해도 안전합니다.
-- =====================================================================

-- ② 로그인 계정 이메일을 인사관리의 구글 이메일(login_email)에 맞춤
--    (이미 다른 계정이 그 이메일을 쓰고 있으면 건너뜀 → 아래 점검표에 '이메일 충돌'로 표시)
update auth.users u
   set email = lower(trim(e.login_email)), email_confirmed_at = coalesce(u.email_confirmed_at, now()), updated_at = now()
  from public.employees e
 where e.auth_user_id = u.id
   and e.login_email is not null
   and lower(coalesce(u.email, '')) <> lower(trim(e.login_email))
   and not exists (select 1 from auth.users x where lower(x.email) = lower(trim(e.login_email)) and x.id <> u.id);

update auth.identities i
   set identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(lower(u.email))), updated_at = now()
  from auth.users u
 where i.user_id = u.id and i.provider = 'email'
   and coalesce(i.identity_data ->> 'email', '') <> lower(u.email);

-- ③ 관리자용 비밀번호 초기화 함수 (앱의 '비밀번호 초기화' 버튼이 호출)
create or replace function public.admin_reset_password(p_employee_id uuid)
returns text language plpgsql security definer
set search_path = public, auth, extensions as $$
declare v_uid uuid;
begin
  if not public.app_is_admin() then
    raise exception '관리자만 사용할 수 있습니다.';
  end if;
  select auth_user_id into v_uid from public.employees where id = p_employee_id;
  if v_uid is null then return 'no_account'; end if;
  update auth.users
     set encrypted_password = crypt('0000', gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at = now()
   where id = v_uid;
  update public.employees set must_change_pw = true where id = p_employee_id;
  return 'ok';
end $$;
revoke all on function public.admin_reset_password(uuid) from public, anon;
grant execute on function public.admin_reset_password(uuid) to authenticated;

-- ④ 지금 로그인이 안 되는 사람 → 비밀번호 0000 으로 초기화 (필요하면 이름을 추가/수정)
update auth.users
   set encrypted_password = crypt('0000', gen_salt('bf')),
       email_confirmed_at = coalesce(email_confirmed_at, now()),
       updated_at = now()
 where id in (select auth_user_id from public.employees
               where name in ('김다래') and status = '재직' and auth_user_id is not null);
update public.employees set must_change_pw = true
 where name in ('김다래') and status = '재직' and auth_user_id is not null;

notify pgrst, 'reload schema';

-- 점검표: 재직자별 로그인 상태
select e.name as 직원,
       e.login_email as 구글이메일,
       u.email as 로그인계정이메일,
       case when e.login_email is null then '이메일 미등록'
            when e.auth_user_id is null then '계정 없음(이름+0000 첫 로그인 시 자동 생성)'
            when lower(coalesce(u.email,'')) <> lower(trim(e.login_email)) then '이메일 충돌(다른 계정이 사용 중)'
            else '정상' end as 상태,
       e.must_change_pw as 비번변경필요
from public.employees e
left join auth.users u on u.id = e.auth_user_id
where e.status = '재직'
order by e.sort nulls last, e.name;
