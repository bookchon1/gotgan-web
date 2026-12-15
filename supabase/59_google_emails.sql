-- 59. 구글 이메일 일괄 등록 (인사관리 > 구글 이메일 칸과 같은 값: employees.login_email)
--  · 이름이 같은 '재직' 직원에게만 넣습니다. 여러 번 실행해도 안전합니다.
--  · 등록 후 해당 직원은 [이름 + 0000] 으로 로그인할 수 있습니다(최초 로그인 시 새 비밀번호 설정).
update public.employees e
set login_email = v.email
from (values
  ('김다래', 'ekfo1027@gmail.com'),
  ('김도래', 'dorae71052@gmail.com'),
  ('김민겸', 'gmingyeom53@gmail.com'),
  ('김성헌', 'sferty710@gmail.com'),
  ('김유미', 'ymjj258@gmail.com'),
  ('박주희', 'joohee3394@gmail.com'),
  ('이윤정', 'jung2357@gmail.com'),
  ('이규리', 'assam522@gmail.com'),
  ('손문양', 'shonzaka@gmail.com')
) as v(name, email)
where e.name = v.name and e.status = '재직';

-- 확인: 위 7명이 모두 '재직'으로 매칭되어 이메일이 들어갔는지, 로그인 계정이 이미 연결됐는지
select name as 직원, login_email as 구글이메일,
       (auth_user_id is not null) as 로그인계정있음
from public.employees
where name in ('김다래','김도래','김민겸','김성헌','김유미','박주희','이윤정','이규리','손문양')
order by sort;
