-- 홍보 부서자료: 프로필·홍보글·이력(노션 '대외 홍보자료' 이관) + 꾸러미(골라서 인쇄·메일·zip)
-- 여러 번 실행해도 안전합니다. (노션에서 가져온 행만 지우고 다시 넣고, 직접 추가한 행은 유지)

create table if not exists public.promo_profiles (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  kind text not null default 'person',
  name text not null,
  role text,
  genre text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.promo_profile_private (
  profile_key text primary key references public.promo_profiles(key) on delete cascade,
  phone text, email text, birth text, gender text
);

create table if not exists public.promo_records (
  id uuid primary key default gen_random_uuid(),
  profile_key text not null references public.promo_profiles(key) on delete cascade,
  section text not null,
  year text,
  title text not null,
  org text,
  place text,
  detail text,
  link text,
  sort int not null default 0,
  seeded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists promo_records_sec_idx on public.promo_records(profile_key, section, sort);

create table if not exists public.promo_texts (
  id uuid primary key default gen_random_uuid(),
  profile_key text not null references public.promo_profiles(key) on delete cascade,
  title text not null,
  body text not null default '',
  starred boolean not null default false,
  sort int not null default 0,
  seeded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.doc_packs (
  id uuid primary key default gen_random_uuid(),
  dept_key text not null,
  name text not null,
  items jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now()
);

alter table public.promo_profiles enable row level security;
alter table public.promo_profile_private enable row level security;
alter table public.promo_records enable row level security;
alter table public.promo_texts enable row level security;
alter table public.doc_packs enable row level security;

-- 읽기: 전 직원 / 쓰기: 관리자 또는 홍보 부서원
do $$
declare t text;
begin
  foreach t in array array['promo_profiles','promo_records','promo_texts'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.app_is_admin() or public.app_my_dept() = ''promotion'') with check (public.app_is_admin() or public.app_my_dept() = ''promotion'')', t || '_write', t);
  end loop;
end $$;

-- 연락처·생년월일은 관리자만
drop policy if exists promo_private_admin on public.promo_profile_private;
create policy promo_private_admin on public.promo_profile_private for all to authenticated
  using (public.app_is_admin()) with check (public.app_is_admin());

-- 꾸러미: 전 직원 열람, 같은 부서원·관리자 저장/삭제
drop policy if exists doc_packs_read on public.doc_packs;
create policy doc_packs_read on public.doc_packs for select to authenticated using (true);
drop policy if exists doc_packs_write on public.doc_packs;
create policy doc_packs_write on public.doc_packs for all to authenticated
  using (public.app_is_admin() or dept_key = public.app_my_dept())
  with check (public.app_is_admin() or dept_key = public.app_my_dept());

-- 프로필
insert into public.promo_profiles(key, kind, name, role, genre, sort) values
  ('kdr', 'person', '김도래', '북촌불교미술보존연구소, 도래헌 대표', '단청', 1),
  ('ksh', 'person', '김성헌', '북촌불교미술보존연구소, 실장', null, 2),
  ('dorae', 'org', '도래헌', null, null, 3),
  ('lab', 'org', '북촌불교미술보존연구소', null, null, 4)
on conflict (key) do nothing;

insert into public.promo_profile_private(profile_key, phone, email, birth, gender) values
  ('kdr', '010-8954-0850', 'bookchonlab@naver.com', '1974.06.18', '여'),
  ('ksh', null, null, null, '남')
on conflict (profile_key) do nothing;

delete from public.promo_records where seeded;
delete from public.promo_texts where seeded;

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'edu', null, '한국전통문화대학교', '한국전통문화대학교', null, '전통미술공예 / 문화재보존과학 (부전공) 학사', null, 0, true),
  ('kdr', 'edu', '2000.02.24', '동방불교대학교 졸업증서', '동방불교대학교', null, '불교미술 (학사)', null, 1, true),
  ('kdr', 'edu', '2023.03.06', '석사학위수여증명서', '건국대학교', null, '일반대학원 석사, 회화학과 회화보존전공', null, 2, true),
  ('kdr', 'edu', '2026.04.15', '박사학위수료증명서', '건국대학교', null, '일반대학원 박사, 회화학과 회화보존전공', null, 3, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'cert', '2001.12.31', '국가유산수리기술자(단청)', '국가유산청', null, '제 0719호', null, 0, true),
  ('kdr', 'cert', '2002.12.31', '기능전승교육이수증', '한국산업인력공단', null, '제 02-03호', null, 1, true),
  ('kdr', 'cert', '2008.09.12', '회원증(대한민국전통기능전승자)', '(사)대한민국전통기능전승자회장', null, '1997', null, 2, true),
  ('kdr', 'cert', '2008.12.22', '수료증서(전통문화 전문인력양성)', '한국전통문화대학교', null, '수료-08-002', null, 3, true),
  ('kdr', 'cert', '2013.12.27', '국가유산수리기능자(칠공)', '국가유산청', null, '제 6994호', null, 4, true),
  ('kdr', 'cert', '2016.01.27', '국가유산수리기술자(보존과학)', '국가유산청', null, '제 1710호', null, 5, true),
  ('kdr', 'cert', '2018.01.26', '교육수료증(문화재 수리 종사자 보수교육 22기)', '한국전통문화대학교', null, '제 2018-5 호', null, 6, true),
  ('kdr', 'cert', '2018.05.30', '국가유산수리기능자(모사공)', '국가유산청', null, '제 8822호', null, 7, true),
  ('kdr', 'cert', '2023.07.08', '국가유산수리기능자(도금공)', '국가유산청', null, '제 1501호', null, 8, true),
  ('kdr', 'cert', '2024.11.28', '교육수료증(국가유산수리종사자 전문교육 49기)', '한국전통문화대학교', null, '제 2024-2146 호', null, 9, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('ksh', 'cert', '2013.10.30', '국가유산수리기능자(화공)', '국가유산청', null, '제 07065호', null, 0, true),
  ('ksh', 'cert', '2014.04.23', '국가유산수리기능자(칠공)', '국가유산청', null, '제 07353호', null, 1, true),
  ('ksh', 'cert', '2023.05.24', '국가유산수리기능자(보존처리공)', '국가유산청', null, '제 11949호', null, 2, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'paper', '2008', '한국 고대 도금기법의 재검토', null, null, null, null, 0, true),
  ('kdr', 'paper', '2014.08', '한국 목조건축보존을 위한 단청 기법 연구 : 하지층 중심으로', null, null, null, 'https://www.riss.kr/search/detail/DetailView.do?p_mat_type=be54d9b8bc7cdb09&control_no=9de4d7ebef87bae5ffe0bdc3ef48d419&keyword=', 1, true),
  ('kdr', 'paper', '2015.03', '목조문화재 보존을 위한 유지류 코팅제의 방수 성능평가', null, null, null, 'https://www.riss.kr/search/detail/DetailView.do?p_mat_type=1a0202e37d52c72d&control_no=10bbd8f51e2545537ecd42904f0c5d65&keyword=', 2, true),
  ('kdr', 'paper', '2016.06', '시판용 방염제 도포에 의한 단청안료의 물리화학적 변화 연구', null, null, null, 'https://www.riss.kr/search/detail/DetailView.do?p_mat_type=1a0202e37d52c72d&control_no=ed7a89b954e1c0824884a65323211ff0&keyword=', 3, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'book', '2026.02', '한국의 디자인 단청 : 보배로운 천상의 비단, 금문', null, null, null, null, 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'work', null, '연화장세계(蓮華藏世界)', '비단, 염료(쪽), 석채, 금분', '179*180', '불교에서 말하는 청정과 광명이 충만되어 있는 이상적인 불국토(佛國土), 곧  부처의 세상이며 극락의 세상을 연화장 세계라 한다.
불교미술작가 “김도래”는 불교미술의 대중화, 현대화를 위해 정진하고 있는 작가로써,
쪽을 이용해 바탕을 채색하고 금분과 석채를을 이용하여 채색함으로써 일체의 국토와 사물을 모두 간직한 연화장세계를 우아하고 기품있게 표현하였다.', null, 0, true),
  ('kdr', 'work', null, '창덕궁 인정전 어좌 배후 사령도 복원모사 作', '비단, 안료, 금박', '90*180', '창덕궁의 정전인 인정전은 공식적인 국가행사에 사용되는 건물로 정면5칸 측면4칸의 중층 팔작지붕의 다포구조 건물이다.
건물내부의 정면에는 임금의 용상이 있고 그 뒤에는 나무로 만든 곡병이 있으며 그 뒤에는 병풍인 일월오악도가 배치되어 있으며 그 하단에 사령도가 있다.
사령은 동,서,남,북의 수호신인 청룡,백호,주작,현무를 방위에 따라 배치하는 것이다. 본 작품은 금박바탕에 안료로 채색하였다.', null, 1, true),
  ('kdr', 'work', null, '천상의 세계Ⅰ', '목재, 안료', '90*170', null, null, 2, true),
  ('kdr', 'work', null, '아빠와 나', '비단, 안료', '90*130', '작가의 은사이자 아버지인 故김익홍 선생의 초상화이다. 故김익홍 선생이 직접 지으신 작가의 이름인 ‘도래’는 온 세상을 향기로 덮어 부처님의 뜻이 다시 도래하여 꽃비가 내려 화엄세계가 열리도록 정진하라는 뜻이 담겨있다.
본 작품은 황색 바탕에 정면향의 인물을 배치하였으며 그 주위로 도라지꽃이 흩날리며 세상을 덮는 모습으로 아름답게 표현하였다. 2011년 북촌선생 식솔展에 출품된 작품이다.', null, 3, true),
  ('kdr', 'work', null, '십이지신 시계 테이블', '목재, 안료, 금박', '1200*74', null, null, 4, true),
  ('kdr', 'work', null, '창덕궁 인정전 어좌 보개천장 복원모사 作', '목재, 안료, 금박', '90*180', '창덕궁의 정전인 인정전은 공식적인 국가행사에 사용되는 건물로 정면5칸 측면4칸의 중층 팔작지붕의 다포구조 건물이다. 건물 내부는 고주 사이로 운궁과 낙양초각을 설치하고 화려한 보개천장이 중앙에 설치되어있다.
본 작품은 이를 복원모사 한 것으로 꽃구름 사이로 황금빛의 쌍봉황이 여의주를 가운데로 두고 마주보고 있는 형상이다. 꽃구름, 봉황, 여의주를 나무로 조각하여 보는 위치에 따라 봉황이 구름위로 날아가는 듯 보인다.
노동부에서 주최하는 2008 대한민국 장인작품 박람회에 출품되었다.', null, 5, true),
  ('kdr', 'work', null, '천상의 세계Ⅱ', '목재, 안료', '90*170', null, null, 6, true),
  ('kdr', 'work', null, '쌍사자 테이블', '목재, 안료, 금박', '60*30', null, null, 7, true),
  ('kdr', 'work', null, '봉황_김도래 作', null, null, null, null, 8, true),
  ('kdr', 'work', null, '초충도(화접연(花蝶緣))', '면, 안료', '32*65 (2pcs)', null, null, 9, true),
  ('kdr', 'work', null, '연화초엽문', '비단, 안료', '13*60 (3pcs)', null, null, 10, true),
  ('kdr', 'work', null, '용_김도래 作', null, null, null, null, 11, true),
  ('kdr', 'work', null, '신중탱화(神衆幀畵)', '비단, 안료', '242*165', '불교를 수호하는 신중神衆을 그려 불전의 중단中壇에 걸어두는 탱화이다. 다른 말로 신장탱화라고도 한다.
감색바탕에 안료로 채색하였으며, 작품 구성을 살펴보면 화면 정중앙에 위태천이 서있고 그 좌우에 성중이 둘러싸고 있다. 배경은 보랏빛의 구름으로 처리하였는데, 이 ‘자하’가 부처님 몸에서 나오는 자줏빛 금색안개라는 뜻으로 부처님의 세계라는 상징이 담겨있다.', null, 12, true),
  ('kdr', 'work', null, '아미타 후불 탱화', '비단, 안료, 금', '185*160', null, null, 13, true),
  ('kdr', 'work', null, '수월관음도(水月觀音圖)', '비단, 석채, 금', '106*174', '고려후기 수월관음도 작품을 복원모사한 것이다. 기존 수월관음도 형식이 측면을 향해 앉아있는 것과 달리 관음보살이 결가부좌하고 정면을 응시하고 있는 형태로 구성되어있어 특징적이다. 오른손은 아랫배에 두고 하늘을 향해 연꽃가지를 받쳐 들고 오른손은 어깨까지 들어올려 엄지와 중지로 연꽃가지를 잡고 있다.
본 작품은 퇴색된 원본을 복원모사하여 고려불화의 원형을 추정해보고자 하였다. 석채 및 금분을 이용하여 채색하였다. 2012년 제1회 불교미술일섭문도회 ‘ 불모들의 향연’展에 출품되었던 작품이다.', null, 14, true),
  ('kdr', 'work', null, '아미타삼존도(阿彌陀三尊佛)', '비단, 안료', '175*200', '국보 제313호이며 무위사 극락전 후불벽 앞면에 그려진 조선초기(1476)의 벽화이다. 화면중앙의 높은 수미대좌 위에 아미타불이 결가부좌하고 있고 향우에는 관음보살 향좌측에는 지장보살에 정면을 향해 서있다. 그 위로 좌우 3인의 나한이 구름 속에서 상반신만 드러내고 있다. 화면 좌우의 상단부에는 작은 화불이 2구씩 배치되어 있다.
본 작품은 원본을 모티브로 하여 새롭게 표현하였으며, 주조색을 황색으로 하며 금분으로 강조하여 화려하게 표현하였다.', null, 15, true),
  ('kdr', 'work', null, '공필화(제목없음)', null, null, null, null, 16, true),
  ('kdr', 'work', null, '청곡사 감로탱', null, null, null, null, 17, true),
  ('kdr', 'work', null, '공필화 (모란)', null, null, null, null, 18, true),
  ('kdr', 'work', null, '일섭문도-북촌문도회원 작품 (극락가는 길)', null, null, null, null, 19, true),
  ('kdr', 'work', null, '창경궁 명정전 병풍', null, null, null, null, 20, true),
  ('kdr', 'work', null, '민간보문', null, null, null, null, 21, true),
  ('kdr', 'work', null, '조사상_청곡사 도선 국사 영정_김도래 作', null, null, null, null, 22, true),
  ('kdr', 'work', null, '산신탱화_김도래 作', null, null, null, null, 23, true),
  ('kdr', 'work', null, '관음보살 유화', null, null, null, null, 24, true),
  ('kdr', 'work', null, '계승사 탱화', null, '151*135', null, null, 25, true),
  ('kdr', 'work', null, '여의두화_용 여의주 사진_김도래 作', null, null, null, null, 26, true),
  ('kdr', 'work', null, '칠성탱화', null, null, null, null, 27, true),
  ('kdr', 'work', null, '아미타불_진주 청곡사 아미타대보살도_김도래 作', null, null, null, null, 28, true),
  ('kdr', 'work', null, '공필화(제목없음)', null, null, null, null, 29, true),
  ('kdr', 'work', null, '연화장 세계Ⅰ', '비단,염료,금', '335*110', null, null, 30, true),
  ('kdr', 'work', null, '관세음보살_김도래 作', null, null, null, null, 31, true),
  ('kdr', 'work', null, '치성광여래_칠성탱화_김도래 作', null, null, null, null, 32, true),
  ('kdr', 'work', null, '인휘_김도래作', null, null, null, null, 33, true),
  ('kdr', 'work', null, '나반존자_독서탱화_김도래 作', null, null, null, null, 34, true),
  ('kdr', 'work', null, '담징(曇徵)의 꿈', '나무, 안료 / 나무, 안료 / 면, 나무, 안료', '93*190 / 93*190 / 170*190', '일본 호류사의 금당벽화 중 사불정토도로 고구려 화가 담징이 그렸다고 알려져 있으니 이는 이견이 있는 상태이다. 당나라 화풍의 영향을 받았으며 대표적으로 부처 옆의 두 협시보살이 삼굴자세(삼곡자세)를 취하고 있다. 이는 당나라 시기 보살상의 특징이기도 하다.
본 작품은 원본인 사불정토도를 현상모사하여 고구려 화가 담징의 숨결과 정신을 되살려보고자 하였다. 2006년 대한민국불교미술대전 입선작이다.', null, 35, true),
  ('kdr', 'work', null, '꽃비내리는궁궐', '목재,옻칠,동,금,보석(진주,호박,루비,사파이어,에메랄드)', '지름 76 / 지름 43', null, null, 36, true),
  ('kdr', 'work', null, '단청문양 콘솔', null, null, null, null, 37, true),
  ('kdr', 'work', null, '수복강령희_궁궐반자', null, '31.5*31.5', '궁궐 반자그림이란?
우리나라의 궁궐과 사찰에서는 천장 부분에 우물천장을 짜고 그 가운데에 반자(반자청판)라는 부재에 그림으로 장식하였다. 특히 궁궐에서는 수복강령 등의 길상을 상징하는 글자를 도안화하거나 용, 봉황, 학 등을 쌍으로 구성해 반자를 장식하여 임금의 안녕과 다산을 기원했다. 주문양을 가운데에 시문하며, 사귀퉁이에는 박쥐문을 시문하였는데 박쥐 역시 수복을 상징한다.

1) 쌍용, 쌍봉
용: 모든 동물의 우두머리로써 모든 현실 속 동물과 상상 속 동물의 장점들을 모아서 합성된 만들어낸 동물이며 왕을 상징하기도 한다. 해신, 벽사, 호법신, 풍요와 안전을 의미한다.
봉황: 모든 새의 우두머리를 상징한다. 수컷을 봉이라고 하고 암컷을 황이라 하는데 봉황은 조왕, 풍, 조, 봉, 공작, 계라고 한다. 둥근 형태로 혼자 시문할 때 단봉이라고 하며, 암수 두 마리를 함께 시문하는 것을 쌍봉이라고 한다. 봉은 덕,의,인,신,정(상서로움)을 의미하며 황은 聖天子(사람이 모임)를 상징하며 난세를 다스릴 수 있으며 고상, 품위, 태평성대를 의미한다.

2) 연화
연화는 하화(荷花), 부용(芙蓉), 수화(水草), 부거(芙蕖)라고도 한다. 사찰, 불교의 상징적인 꽃으로 알려져 있지만, 예로부터 과거급제, 잉태, 득남, 군자의 청연함, 고고함, 청결함을 상징하는 문양으로 사용되어 왔다.

본 작품의 궁궐반자에서는 왕을 상징하는 쌍용, 쌍봉을 반자초롤 사용해왔다는 것에 착안하여 궁궐반자의 상징적인 문양을 화려하게 표현하고자 하였다.', null, 38, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'career', null, '사단법인 국제문화개발연구원 이사', null, null, null, null, 0, true),
  ('kdr', 'career', null, '문화재수리기술자협회 이사', null, null, null, null, 1, true),
  ('kdr', 'career', null, '사단법인 단청연구원 이사', null, null, null, null, 2, true),
  ('kdr', 'career', null, '사단법인 북촌열두공방 이사', null, null, null, null, 3, true),
  ('kdr', 'career', null, '단청수리기술자협회 이사', null, null, null, null, 4, true),
  ('kdr', 'career', null, '前 ㈜아정건설 현장소장 (단청, 불화)', null, null, null, null, 5, true),
  ('kdr', 'career', null, '한국미술협회 회원', null, null, null, null, 6, true),
  ('kdr', 'career', null, '벽연회(碧緣會) 총무', null, null, null, null, 7, true),
  ('kdr', 'career', null, '종로미술협회 회원', null, null, null, null, 8, true),
  ('kdr', 'career', null, '前 만다라 불교 미술실 실장', null, null, null, null, 9, true),
  ('kdr', 'career', null, '알파색채 단청물감 개발 고문', null, null, null, null, 10, true),
  ('kdr', 'career', null, '주식회사 동헌 현장소장 (단청)', null, null, null, null, 11, true),
  ('kdr', 'career', '2026.04.27', '도래헌 대표', null, null, null, null, 12, true),
  ('kdr', 'career', '2026.04.27', '북촌불교미술보존연구소 대표', null, null, null, null, 13, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'exhibit', '1998', '경주 문화 엑스포 전통문화공예부 전시', '만다라 미술실 (경북도청)', '경주', null, null, 0, true),
  ('kdr', 'exhibit', '2000', '일산호수공원 꽃박람회', '경기도 공예촌', '경기도 공예촌 공예관 전시', null, null, 1, true),
  ('kdr', 'exhibit', '2000', '졸업전시', '동방불교대학교', '공평아트센터', null, null, 2, true),
  ('kdr', 'exhibit', '2000', '관광상품전 전시', '서울 무역전시관', '서울 무역전시관', null, null, 3, true),
  ('kdr', 'exhibit', '2003', '창덕궁 명정전 덕수궁 중화전 문양모사 展 백상', '벽연회', '백상갤러리', null, null, 4, true),
  ('kdr', 'exhibit', '2003', '불화개금 전시', '불교방송국', '국제디자인 포장센터', null, null, 5, true),
  ('kdr', 'exhibit', '2003', '봉정사 대웅전 문양모사展', '단청연구원', '인사아트센터', null, null, 6, true),
  ('kdr', 'exhibit', '2004', '대학동문전', '동방불교대학교', '롯데월드 내 민속박물관', null, null, 7, true),
  ('kdr', 'exhibit', '2007', '경인 갤러리 쌍계사 대웅전 문양 모사展', '벽연회', '경인 갤러리', null, null, 8, true),
  ('kdr', 'exhibit', '2007', '종로문화 역사 형상展(종로 미협전)', '종로미술협회(후원: 종로구)', '경복궁역 서울 메트로 미술관', null, null, 9, true),
  ('kdr', 'exhibit', '2007.08.22', '김도래 개인전', '북촌가', null, null, null, 10, true),
  ('kdr', 'exhibit', '2007', 'New York World Art Festival', '미국 한국교민회', '신상 갤러리', null, null, 11, true),
  ('kdr', 'exhibit', '2007', '아 ~ 대한민국전', '신상 갤러리', '신상 갤러리', null, null, 12, true),
  ('kdr', 'exhibit', '2008.09.11', '대한민국 장인작품 박람회', '노동부,산업인력공단,(사)대한민국 전통기능전승자회', '코엑스 인도양홀', null, null, 13, true),
  ('kdr', 'exhibit', '2008', '전통금속 문화재복원(천마총금관)', '한국전통문화학교', '한국 전통문화학교 유현당', null, null, 14, true),
  ('kdr', 'exhibit', '2009', '대한민국 청년작가 초대전', '한국 미술 협회', '한전플라자 갤러리', null, null, 15, true),
  ('kdr', 'exhibit', '2009', '숭례문 단청문양모사 展', '벽연회(후원:문화재청)', '경복궁역 서울 메트로 미술관', null, null, 16, true),
  ('kdr', 'exhibit', '2012', '나래짓하여 도래한 불심', '북촌가', '가회동60', null, null, 17, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'lecture', '2024.01.28', '진로 세미나', null, '북촌단청공방', '학술·교류', null, 0, true),
  ('kdr', 'lecture', '2023', '단청체험', '서울관광재단', '서울관광플라자', '행사', null, 1, true),
  ('kdr', 'lecture', '2023.11.18', 'Korean traditional art - Dancheong', '미국 군 관련 비세출자금 운영기관(NAFI) : Non-appropriated Fund Instrumentality', 'Camp Humphreys', '행사', null, 2, true),
  ('kdr', 'lecture', '2023.11.18', '제72회 겨울지도자강습회', '불교레크리에이션협회', '대한불교조계종포교사단 교육관', '행사', null, 3, true),
  ('kdr', 'lecture', '2023.11.08', '2023 지역협력형 문화예술교육 지원사업', '(재)동작문화재단', '사육신역사관', '행사', null, 4, true),
  ('kdr', 'lecture', '2023.10.21', '2023 북촌공방축제 [장인의 작업실]', '종로구', '서울교육박물관 마당(북촌로5길 48, 정독도서관 앞)', '행사', null, 5, true),
  ('kdr', 'lecture', '2023.10.18', '종로구 청소년 진로직업박람회 [가치 있는 꿈, 같이 꾸는 꿈]', '종로구', '광화문광장 놀이마당', '박람회', null, 6, true),
  ('kdr', 'lecture', '2023.10.11', '재동유치원 단청채색체험', null, '북촌단청공방', '체험', null, 7, true),
  ('kdr', 'lecture', '2023.09.15', '단청체험', null, '양주고등학교', '체험', null, 8, true),
  ('kdr', 'lecture', '2023.09.05', '한국의 전통 디자인 ‘단청’', null, '김포아트빌리지 전통문화체험관', '행사', null, 9, true),
  ('kdr', 'lecture', '2023.07.30', '진로세미나 성인대상', null, '북촌단청공방', '학술·교류', null, 10, true),
  ('kdr', 'lecture', '2023.07.10', '대신중학교 단청체험', null, null, '체험', null, 11, true),
  ('kdr', 'lecture', '2023.06.18', '단청답사', null, null, '답사', null, 12, true),
  ('kdr', 'lecture', '2023.06.07', '2023 행복한 공예교육 운영', null, null, '행사', null, 13, true),
  ('kdr', 'lecture', '2023.06.01', '허스토리마실협동조합 단청체험', null, null, '체험', null, 14, true),
  ('kdr', 'lecture', '2023.05.28', '북촌공공한옥주간 [어사화(御賜花) 피는 북촌]', '서울특별시', '북촌단청공방', '행사', null, 15, true),
  ('kdr', 'lecture', '2023.05.26', '목운중학교 단청체험', null, '북촌단청공방', '체험', null, 16, true),
  ('kdr', 'lecture', '2023.05.25', '위례한빛고등학교 단청체험', null, null, '체험', null, 17, true),
  ('kdr', 'lecture', '2023.05.21', '진로 세미나', null, '북촌단청공방', '학술·교류', null, 18, true),
  ('kdr', 'lecture', '2023.05.17', '종로 장애인복지관 단청체험', null, '북촌단청공방', '체험', null, 19, true),
  ('kdr', 'lecture', '2023.04.28', '청운중학교 단청체험', null, '북촌단청공방', '체험', null, 20, true),
  ('kdr', 'lecture', '2023.04.25', '단청체험', null, '덕성여자중학교', '체험', null, 21, true),
  ('kdr', 'lecture', '2022.12.13', '청운중학교 단청체험', null, '북촌단청공방', '체험', null, 22, true),
  ('kdr', 'lecture', '2022.12.04', '단청체험', null, '경기미래교육 파주캠퍼스', '체험', null, 23, true),
  ('kdr', 'lecture', '2022.11.01', '단청체험', null, '서울사대부여자중학교', '체험', null, 24, true),
  ('kdr', 'lecture', '2022.10.23', '2022 북촌의 날 [북촌지음(北村知音)]', '서울특별시', '북촌문화센터 및 북촌일대', '행사', null, 25, true),
  ('kdr', 'lecture', '2022.10.18', '단청체험', null, '서울독립문초등학교', '체험', null, 26, true),
  ('kdr', 'lecture', '2022.10.13', '단청체험', null, '명신초등학교', '체험', null, 27, true),
  ('kdr', 'lecture', '2022.09.24', '2022 무계원 야간 향유 사업 <밤N부암>', '종로문화재단', '무계원', '행사', null, 28, true),
  ('kdr', 'lecture', '2022.09.22', '위례한빛고등학교 단청체험', null, '북촌단청공방', '체험', null, 29, true),
  ('kdr', 'lecture', '2022.08.11', '예향재 단청체험', null, null, '체험', null, 30, true),
  ('kdr', 'lecture', '2022.07.27', '나만의 단청부채만들기', null, '북촌단청공방', '이벤트', null, 31, true),
  ('kdr', 'lecture', '2022.07.11', '대신중학교 단청체험', null, null, '체험', null, 32, true),
  ('kdr', 'lecture', '2022.05.13', '단청답사', null, null, '답사', null, 33, true),
  ('kdr', 'lecture', '2022.03.09', '커플 이벤트', null, '북촌단청공방', '이벤트', null, 34, true),
  ('kdr', 'lecture', '2022.01.01', '사주보고 단청부적 만들기', null, '북촌단청공방', '이벤트', null, 35, true),
  ('kdr', 'lecture', '2021', '2021 북촌의 날 – 100년지기(百年知己) [어사화 피는 북촌 4 : 유산의 흔적을 소생시키는 단청]', null, '북촌 일대 및 창덕궁', '강의', null, 36, true),
  ('kdr', 'lecture', '2021.12.28', '단청체험', null, '대신고등학교', '체험', null, 37, true),
  ('kdr', 'lecture', '2021.12.15', '단청체험', null, '경신중학교', '체험', null, 38, true),
  ('kdr', 'lecture', '2021.12.09', '단청체험', null, '대신고등학교', '체험', null, 39, true),
  ('kdr', 'lecture', '2021.12.05', '크리스마스 한전 리스 만들기', null, '북촌단청공방', '이벤트', null, 40, true),
  ('kdr', 'lecture', '2021.11.23', '단청체험', null, '중앙중학교', '체험', null, 41, true),
  ('kdr', 'lecture', '2021.11.19', '선문대학교 세종학당 단청체험', null, null, '체험', null, 42, true),
  ('kdr', 'lecture', '2021.11.18', '단청체험', null, '참신나는학교 지역아동센터', '체험', null, 43, true),
  ('kdr', 'lecture', '2021.11.01', '단청체험', null, '효제초등학교', '체험', null, 44, true),
  ('kdr', 'lecture', '2021.10.01', '2021 공예주간(Korea Craft Week 2021) [공예로 떠나는 여행]', '문화체육관광부', null, '행사', null, 45, true),
  ('kdr', 'lecture', '2021.08.29', '외교부 서포터즈', '(주)엘비즈코리아', 'aT center studio', '행사', null, 46, true),
  ('kdr', 'lecture', '2021.04.14', '한옥에 담긴 지혜와 아름다움- 공예편1', '종로문화재단', '상촌재', '행사', null, 47, true),
  ('kdr', 'lecture', '2021.03.16', '2021년 우리궁궐지킴이 23기', '(사)한국의재발견', '시립서울청소년센터 3층 늘솔길', '행사', null, 48, true),
  ('kdr', 'lecture', '2020.10.13', '창덕궁 단청체험', null, null, '체험', null, 49, true),
  ('kdr', 'lecture', '2018.11.22', '2018 공예트렌드페어', '문화체육관광부', '서울 삼성동 코엑스 C홀', '박람회', null, 50, true),
  ('kdr', 'lecture', '2018.10.15', '전통 소 박람회', '종로구 진로직업체험지원센터', '명신초등학교', '체험', null, 51, true),
  ('kdr', 'lecture', '2018.10.13', '2018 북촌축제 [왕의 공방, 생활에 꽃피우다]', '종로구', '서울교육박물관 앞 야외마당 및 정독도서관 일대', '행사', null, 52, true),
  ('kdr', 'lecture', '2018.08.20', '2018 대한민국 목재산업박람회(2018 WOOD FAIR)', '산림청, 한국임업진흥원', '서울 삼성동 코엑스 3층 D홀', '박람회', null, 53, true),
  ('kdr', 'lecture', '2018.08.09', 'KIST ''중학생 사이언스 캠프’', '한국과학기술연구원(KIST)', '국제협력관 컨벤션홀', '행사', null, 54, true),
  ('kdr', 'lecture', '2018.07.12', '꿈길 (대신중학교 단청체험)', null, '북촌단청공방', '체험', null, 55, true),
  ('kdr', 'lecture', '2018.05.30', '2018 서울한옥박람회', '한옥박람회조직위원회', '서울무역전시컨벤션센터(SETEC)', '박람회', null, 56, true),
  ('kdr', 'lecture', '2018.04.27', '전통 소 박람회', '종로구 진로직업체험지원센터', '창신초등학교', '체험', null, 57, true),
  ('kdr', 'lecture', '2018.04.24', '강북구진로센터 신일중학교', null, null, '강의', null, 58, true),
  ('kdr', 'lecture', '2018.04.23', '전통 소 박람회', '종로구 진로직업체험지원센터', '사대부중학교', '체험', null, 59, true),
  ('kdr', 'lecture', '2018.04.12', '인천경찰청 교육강의', null, null, '강의', null, 60, true),
  ('kdr', 'lecture', '2018.03.28', '학부모 진로코치단', null, null, '체험', null, 61, true),
  ('kdr', 'lecture', '2017.11.22', '전통 小박람회 (3학년)', '종로구 진로직업체험지원센터', '배화여자중학교', '체험', null, 62, true),
  ('kdr', 'lecture', '2017.11.02', '2017 국제문화재보존기술전(INTERHECO 2017)', '경주시', '경주화백컨벤션센터(HICO)', '박람회', null, 63, true),
  ('kdr', 'lecture', '2017.10.25', '대한민국 궁을 말하다', null, null, '행사', null, 64, true),
  ('kdr', 'lecture', '2017.10.24', '종로구 청소년 진로직업박람회', '종로구 진로직업체험지원센터', '마로니에공원', '행사', null, 65, true),
  ('kdr', 'lecture', '2017.10.21', '2017 북촌축제 [왕의 공방, 생활에 꽃피우다]', '종로구', '서울교육박물관 야외마당', '행사', null, 66, true),
  ('kdr', 'lecture', '2017.07.17', '글로벌 숙련기술 봉사단', '(재)대한민국전통기능전승회', '필리핀 세부 CTU국립공과대학교', '봉사', null, 67, true),
  ('kdr', 'lecture', '2017.07.14', '붓다클래스 : 지구별 여행자들, 붓다를 만나다', null, '북촌단청공방', '이벤트', null, 68, true),
  ('kdr', 'lecture', '2017.06.29', '진로동아리', null, '동성중학교', '체험', null, 69, true),
  ('kdr', 'lecture', '2017.06.29', '전통 小박람회', '종로구 진로직업체험지원센터', '교동초등학교', '체험', null, 70, true),
  ('kdr', 'lecture', '2017.06.29', '진로동아리', null, '창신초등학교', '체험', null, 71, true),
  ('kdr', 'lecture', '2017.06.23', '태안문화원 단청체험', null, null, '체험', null, 72, true),
  ('kdr', 'lecture', '2017.04.28', '전통 小박람회', '종로구 진로직업체험지원센터', '동성중학교', '체험', null, 73, true),
  ('kdr', 'lecture', '2017.04.27', '아트&사이언스페스티벌', null, '서울재동초등학교', '행사', null, 74, true),
  ('kdr', 'lecture', '2017.04.27', '전통 小박람회', '종로구 진로직업체험지원센터', '배화여자중학교', '체험', null, 75, true),
  ('kdr', 'lecture', '2017.04.24', '진로체험센터', '종로구 진로직업체험지원센터', '서울사대부중학교', '체험', null, 76, true),
  ('kdr', 'lecture', '2017.02.24', '이태원글로벌빌리지센터 단청체험', null, '이태원글로벌빌리지센터', '체험', null, 77, true),
  ('kdr', 'lecture', '2017.02.21', '2017 붓다스터디 단청도자기체험', null, null, '체험', null, 78, true),
  ('kdr', 'lecture', '2016', '2016 국제세라믹신소재전 (KOCEM 2016)', '한국세라믹연합회', '서울 강남 코엑스 D홀', '박람회', null, 79, true),
  ('kdr', 'lecture', '2016', '2016 미래융합포럼 [융합의 시너지 : 과학기술과 인문사회의 만남]', '미래창조과학부,한국연구재단', '동대문디자인플라자 3층 디자인나눔관', '학술·교류', null, 80, true),
  ('kdr', 'lecture', '2016.12.01', '2016 창조경제박람회 [내일의 변화, 오늘에 담다]', '미래창조과학부, 중소기업청, 특허청, 교육부, 법무부, 국방부, 문화체육관광부, 농림축산식품부, 산업통상자원부, 국토교통부, 해양수산부, 방송통신위원회, 금융위원회, 민관합동창조경제추진단', '코엑스 A, B, C홀 및 그랜드볼룸', '박람회', null, 81, true),
  ('kdr', 'lecture', '2016.10.26', '2016 종로구 청소년 진로혁신박람회', '종로구', '마로니에공원', '박람회', null, 82, true),
  ('kdr', 'lecture', '2016.10.08', '일섭문도 세미나 [근대 대불모 일섭스님의 작품세계 재조명]', null, '서울 조계사 내 한국불교역사문화기념관 국제회의장', '학술·교류', null, 83, true),
  ('kdr', 'lecture', '2016.10.01', '2017 북촌축제 [북촌에서 왕의 공방을 만나다!]', '종로구', '서울교육박물관 마당', '행사', null, 84, true),
  ('kdr', 'lecture', '2016.08.04', '16 공예전문역량강화 세미나&워크숍', '서울디자인재단', '동대문디자인플라자(DDP) 나눔관 및 디자인세미나실', '학술·교류', null, 85, true),
  ('kdr', 'lecture', '2016.06.09', '2016 오! 오뉴월 단오!', '남산골한옥마을', '남산골한옥마을', '행사', null, 86, true),
  ('kdr', 'lecture', '2016.05.08', '2016 연등회(연등축제)', '연등회보존위원회', '서울 종로구 견지동 45', '행사', null, 87, true),
  ('kdr', 'lecture', '2016.02.18', '2016 서울한옥박람회', '한옥박람회조직위원회', '서울 강남구 남부순환로 3104 (SETEC)', '박람회', null, 88, true),
  ('kdr', 'lecture', '2016.02.16', '2016년 문화재 수리종사자 보수교육(11기)', null, '한국전통문화대학교 전통문화교육원', '강의', null, 89, true),
  ('kdr', 'lecture', '2016', '2016 조계사청년회 단청특강', null, null, '체험', null, 90, true),
  ('kdr', 'lecture', '2015.11.08', '코-디자인 워크숍 [2015 Re-design Cultural Experience]', 'PSSD lab. 제품서비스시스템 디자인연구소', '서울크리에이티브랩(불광역 2번 출구)과 협업공방(북촌)', '학술·교류', null, 91, true),
  ('kdr', 'lecture', '2015.10.08', '2015 학교 예술강사 역량강화 컨퍼런스', '충북문화재단', '충주 켄싱턴 리조트', '학술·교류', null, 92, true),
  ('kdr', 'lecture', '2015.08.17', '2015 아르떼 아카데미 [우리 생활 속의 전통공예]', null, '한라인재개발원 (경기도 용인시)', '강의', null, 93, true),
  ('kdr', 'lecture', '2015.04.16', '2015년「문화재수리 종사자Ⅱ과정」교육계획', null, '한국전통문화대학교 전통문화교육원', '강의', null, 94, true),
  ('kdr', 'lecture', '2014.09.20', '2014 북촌축제 [북촌에서 왕의 공방을 만나다]', '종로구', '감고당길(풍문여고 앞~덕성여고 앞)', '행사', null, 95, true),
  ('kdr', 'lecture', '2014.07.01', '부산대학교 어학당 단청체험', null, null, '체험', null, 96, true),
  ('kdr', 'lecture', '2014.03.06', '2014년 붓다아트페스티벌(BAF2014)', '대한불교조계종', '서울무역전시컨벤션센터 SETEC', '행사', null, 97, true),
  ('kdr', 'lecture', '2013.09.28', '2014 북촌축제 [왕의 공방을 거닐다]', '종로구', '감고당길(풍문여고 앞~덕성여고 앞)', '행사', null, 98, true),
  ('kdr', 'lecture', '2013.04.27', '제10회 마곡사 신록축제', null, '충남 공주시 사곡면 태화산 및 마곡사 일원', '행사', null, 99, true),
  ('kdr', 'lecture', '2012.08.25', '한눈에 보는 전통공예-단청부채그리기', '한국문화재재단', '서울 강남구 한국문화재재단', '체험', null, 100, true),
  ('kdr', 'lecture', '2009.09.19', '청계천 JOB FAIR', '서울종합고용지원센터', '서울종합고용지원센터 1층(중구 장교동 1번지 장교빌딩) "Job-Cafe Zone”', '행사', null, 101, true),
  ('kdr', 'lecture', '2008.09.09', '2008 대한민국 장인작품 박람회', '노동부', '코엑스 인도양홀', '박람회', null, 102, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'award', '2006.08.30', '제21회 대한민국불교미술대전', '대한불교조계종', null, '입상', null, 0, true),
  ('kdr', 'award', '2007.10.24', '지구촌 세계예술인의 소통', '한국예술문화단체총연합회', null, '대상', null, 1, true),
  ('kdr', 'award', '2009.05.23', '제15회 대한민국미술전람회', '국민예술협회', null, '특선', null, 2, true),
  ('kdr', 'award', '2017.07.03', '제3회 전통공예 상품 공모전', '대한민국기능전승자회', null, '입선', null, 3, true),
  ('kdr', 'award', '2026.12.03', '2026 경기여성 거버넌스 콘퍼런스', '경기도여성비전센터', null, null, null, 4, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'lab_arch', '2004', '원각사 산신각 단청', null, '충북청양', null, null, 0, true),
  ('lab', 'lab_arch', '2004', '봉정사 대웅전벽화 문양모사참여 단청', null, '경북 안동', null, null, 1, true),
  ('lab', 'lab_arch', '2004', '초원아파트 정자 단청', null, '경기 의정부', null, null, 2, true),
  ('lab', 'lab_arch', '2005', '청룡사 대웅전,닷집, 운각 단청', null, '충남 부여', null, null, 3, true),
  ('lab', 'lab_arch', '2006', '포암사 대웅전, 지장전, 관음전 단청', null, '충북 문경', null, null, 4, true),
  ('lab', 'lab_arch', '2006', '국제도덕협회 법당 단청', null, '경남 고성', null, null, 5, true),
  ('lab', 'lab_arch', '2006', '정토사 대웅전 단청', null, '서울 종로', null, null, 6, true),
  ('lab', 'lab_arch', '2007', '해성사 요사채 단청', null, '제주 제주시', null, null, 7, true),
  ('lab', 'lab_arch', '2007', '반야사문수전 단청', null, '충북 영동', null, null, 8, true),
  ('lab', 'lab_arch', '2008', '반야사 종루,지장전,일주문 단청', null, '충북 영동', null, null, 9, true),
  ('lab', 'lab_arch', '2009', '봉녕사 우화궁 단청', null, '경기 수원', null, null, 10, true),
  ('lab', 'lab_arch', '2009', '흥국사 요사채 단청', null, '경기 고양', null, null, 11, true),
  ('lab', 'lab_arch', '2009', '선암사 독성각 단청', null, '전남 순천', null, null, 12, true),
  ('lab', 'lab_arch', '2010', '흥국사 혜명선원 단청', null, '경기 고양', null, null, 13, true),
  ('lab', 'lab_arch', '2010', '경기전 삼문 단청', null, '전북 전주', null, null, 14, true),
  ('lab', 'lab_arch', '2011', '계승사 범종루 단청', null, '경남 고성', null, null, 15, true),
  ('lab', 'lab_arch', '2011', '계승사 약사전 단청', null, '경남 고성', null, null, 16, true),
  ('lab', 'lab_arch', '2011', '용인 민가 단청', null, '경기 용인', null, null, 17, true),
  ('lab', 'lab_arch', '2011', '삼가향교 단청', null, '경남 합천', null, null, 18, true),
  ('lab', 'lab_arch', '2011', '신륵사강월헌 단청', null, '경기 여주', null, null, 19, true),
  ('lab', 'lab_arch', '2012', '흥국사 극락전 단청', null, '경기 고양', null, null, 20, true),
  ('lab', 'lab_arch', '2012', '용인민가 단청', null, '경기 용인', null, null, 21, true),
  ('lab', 'lab_arch', '2012', '한국민속촌 찻집,화장실,편의점,효자각,한국관 단청', null, '경기 용인', null, null, 22, true),
  ('lab', 'lab_arch', '2012', '신륵사 요사채 단청', null, '경기 여주', null, null, 23, true),
  ('lab', 'lab_arch', '2013', '한국민속촌 사팔현판 단청', null, '경기 용인', null, null, 24, true),
  ('lab', 'lab_arch', '2013', '정토회관 전체단청 단청', null, '경북 문경', null, null, 25, true),
  ('lab', 'lab_arch', '2013', '고흥향교 단청', null, '전남 고흥', null, null, 26, true),
  ('lab', 'lab_arch', '2013', '한국민속촌 정자 3채 단청', null, '경기 용인', null, null, 27, true),
  ('lab', 'lab_arch', '2013', '경복궁 종친부 현판 단청', null, '서울 종로', null, null, 28, true),
  ('lab', 'lab_arch', '2013', '용수사 마의당, 월오관 단청', null, '경북 안동', null, null, 29, true),
  ('lab', 'lab_arch', '2014', '경남과학기술대 박물관 진농관현판 단청', null, '경남 진주', null, null, 30, true),
  ('lab', 'lab_arch', '2014', '수정당 존덕사 단청', null, '경남 하동', null, null, 31, true),
  ('lab', 'lab_arch', '2014', '거제도 한옥 단청', null, '경남 거제', null, null, 32, true),
  ('lab', 'lab_arch', '2014', '선지사 요사채 단청', null, '경남 김해', null, null, 33, true),
  ('lab', 'lab_arch', '2014', '안의향교 재천루 단청', null, '경남 함양', null, null, 34, true),
  ('lab', 'lab_arch', '2014', '영의정 하연부부 영정각 단청', null, '경남 합천', null, null, 35, true),
  ('lab', 'lab_arch', '2014', '대승사 대웅전 단청', null, '세종특별시', null, null, 36, true),
  ('lab', 'lab_arch', '2015', '응석사 요사채 부분단청', null, '경남 진주', null, null, 37, true),
  ('lab', 'lab_arch', '2015', '서울공항 부분단청', null, '경기 성남', null, null, 38, true),
  ('lab', 'lab_arch', '2015', '서울 동묘 부분단청', null, '서울 종로', null, null, 39, true),
  ('lab', 'lab_arch', '2015', '한국민속촌 기념품매장,완향루,피향정,효열각 단청', null, '경기 용인', null, null, 40, true),
  ('lab', 'lab_arch', '2015', '홍기헌 가옥 단청', null, '전남 나주', null, null, 41, true),
  ('lab', 'lab_arch', '2015', '불암사 지장전 부분단청', null, '경기 남양주', null, null, 42, true),
  ('lab', 'lab_arch', '2016', '해인사 용탑선원 칠불보궁 단청', null, '경남 합천', null, null, 43, true),
  ('lab', 'lab_arch', '2016', '흥국사 약사전, 나한전 단청', null, '경기 고양', null, null, 44, true),
  ('lab', 'lab_arch', '2016', '능주객사 역사관 및 삼문 단청', null, '전남 화순', null, null, 45, true),
  ('lab', 'lab_arch', '2017', '법정스님 화분 보존처리공사', null, '서울 종로', null, null, 46, true),
  ('lab', 'lab_arch', '2017', '보리사 대웅전 닷집 및 불단 단청', null, '충남 부여', null, null, 47, true),
  ('lab', 'lab_arch', '2017', '서울고종어극40년칭경기념비 석물보존처리공사', null, '서울 종로', null, null, 48, true),
  ('lab', 'lab_arch', '2017', '상촌재 현판 단청공사', null, '서울 종로', null, null, 49, true),
  ('lab', 'lab_arch', '2017', '동래 장관청 단청공사', null, '부산 동래', null, null, 50, true),
  ('lab', 'lab_arch', '2017', '아차산공원 고구려정 난간정비공사 단청', null, '서울 광진', null, null, 51, true),
  ('lab', 'lab_arch', '2017', '계승사 닷집공사 단청', null, '경남 고성', null, null, 52, true),
  ('lab', 'lab_arch', '2017', '대각사 일주문 단청공사', null, '서울 종로', null, null, 53, true),
  ('lab', 'lab_arch', '2017', '사천 응취루 단청공사', null, '경남 사천', null, null, 54, true),
  ('lab', 'lab_arch', '2017', '황희선생영당 등 6개소 방부방충공사', null, '경기 파주', null, null, 55, true),
  ('lab', 'lab_arch', '2018', '서울 문묘와성균관 동무 보존처리공사', null, '서울 종로', null, null, 56, true),
  ('lab', 'lab_arch', '2019', '청와대 공공지역 한옥 보수공사', null, '서울 종로', null, null, 57, true),
  ('lab', 'lab_arch', '2019', '계승사 지장전 단청', null, '경남 고성', null, null, 58, true),
  ('lab', 'lab_arch', '2020', '한국민속촌 승마체험장 무학재 단청 공사 도급계약', null, '경기 용인', null, null, 59, true),
  ('lab', 'lab_arch', '2020', '청와대 경계시설물 기와수리 공사', null, '서울 종로', null, null, 60, true),
  ('lab', 'lab_arch', '2020', '서울 원각사지 십층석탑', null, '서울 종로', null, null, 61, true),
  ('lab', 'lab_arch', '2020', '청와대 청안당 단청보수 및 기타 공사', null, '서울 종로', null, null, 62, true),
  ('lab', 'lab_arch', '2020', '동관왕묘 감실 창호 조사 및 보존처리', null, '서울 종로', null, null, 63, true),
  ('lab', 'lab_arch', '2021', '한양도성 성돌 보존처리 공사', null, '서울 종로', null, null, 64, true),
  ('lab', 'lab_arch', '2021', '선지사 종무소 단청공사', null, '경남 김해', null, null, 65, true),
  ('lab', 'lab_arch', '2021', '청와대 공공지역 한옥 방충공사', null, '서울 종로', null, null, 66, true),
  ('lab', 'lab_arch', '2021', '강화 적석사 선당, 향적전, 부용당 단청공사', null, '인천 강화', null, null, 67, true),
  ('lab', 'lab_arch', '2022', '수로왕릉 숭선전 단청(벽화) 기록화 사업', null, '경남 김해', null, null, 68, true),
  ('lab', 'lab_arch', '2022', '남해 화방사 부도 주변정비', null, '경남 남해', null, null, 69, true),
  ('lab', 'lab_arch', '2022', '제주 향교 대성정 흰개미 방충 사업', null, '제주도', null, null, 70, true),
  ('lab', 'lab_arch', '2022', '선지사 단청 정비공사(산영각/선방)', null, '경남 김해', null, null, 71, true),
  ('lab', 'lab_arch', '2023', '청곡사 서별전 단청', null, '경남 진주', null, null, 72, true),
  ('lab', 'lab_arch', '2023', '남해 화방사 유물전시관 단청공사', null, '경남 남해', null, null, 73, true),
  ('lab', 'lab_arch', '2023', '한국민속촌 서원 홍살문 단청공사', null, '경기 용인', null, null, 74, true),
  ('lab', 'lab_arch', '2023', '서울 북악팔각정 단청 정비공사', null, '서울 종로', null, null, 75, true),
  ('lab', 'lab_arch', '2024', '덕수궁 외벽 등 보수공사', null, '서울 중구', null, null, 76, true),
  ('lab', 'lab_arch', '2024', '행당동아기씨당 복원 및 전수관 공사 중 아기씨당 단청 및 보존공사', null, '서울 성동', null, null, 77, true),
  ('lab', 'lab_arch', '2025', '봉녕사 대적광전 벽화 보존처리', null, '경기 수원', null, null, 78, true),
  ('lab', 'lab_arch', '2025', '서울 동관왕묘 정전 감실창호 복원', null, '서울 종로', null, null, 79, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'lab_paint', '1999', '개태사 지장탱화', null, '충남 논산', null, null, 0, true),
  ('lab', 'lab_paint', '2001', '안국사 후불탱화', null, '경북 경주', null, null, 1, true),
  ('lab', 'lab_paint', '2002', '원각사 산신탱화', null, '충남 청양', null, null, 2, true),
  ('lab', 'lab_paint', '2006', '대덕신사', null, '경기 청평', null, null, 3, true),
  ('lab', 'lab_paint', '2008', '육군11보급대 지장관음탱화', null, '경기 벽제', null, null, 4, true),
  ('lab', 'lab_paint', '2011', '봉선사 칠성, 신중탱화', null, '충남 부여', null, null, 5, true),
  ('lab', 'lab_paint', '2011', '남영사 후불,칠성,신중,지장,독성,산신탱', null, '경기 화성', null, null, 6, true),
  ('lab', 'lab_paint', '2011', '보리사 어린이유치원 후불탱', null, '충남 부여', null, null, 7, true),
  ('lab', 'lab_paint', '2011', '통곡사 아미타후불탱화', null, '대전광역시', null, null, 8, true),
  ('lab', 'lab_paint', '2011', '자정원 산신탱화', null, '경기 의왕', null, null, 9, true),
  ('lab', 'lab_paint', '2012', '계승사 약사전 후불탱화 3점', null, '경남 고성', null, null, 10, true),
  ('lab', 'lab_paint', '2012', '통곡사 운용', null, '대전광역시', null, null, 11, true),
  ('lab', 'lab_paint', '2013', '삼보카렌더 관세음보살12점', null, null, null, null, 12, true),
  ('lab', 'lab_paint', '2015', '백련암 산신,칠성,독성탱화', null, '경남 의령', null, null, 13, true),
  ('lab', 'lab_paint', '2015', '봉선사 비로자나삼신괘불도보존처리', null, '경기 남양주', null, null, 14, true),
  ('lab', 'lab_paint', '2016', '문경 대승사 묘적암 나옹화상 영정 보존처리', null, '경북 문경', null, null, 15, true),
  ('lab', 'lab_paint', '2016', '김만증초상 보존처리', null, '충남 논산', null, null, 16, true),
  ('lab', 'lab_paint', '2016', '서산 천장사아미타후불탱화 보존처리', null, '충남 서산', null, null, 17, true),
  ('lab', 'lab_paint', '2017', '부천 극락선원 약사보살화', null, '경기 부천', null, null, 18, true),
  ('lab', 'lab_paint', '2017', '정진암 후불탱화, 신중탱화', null, '경북 봉화', null, null, 19, true),
  ('lab', 'lab_paint', '2017', '경운박물관 십이장복', null, '서울 강남', null, null, 20, true),
  ('lab', 'lab_paint', '2017', '청곡사 감로탱화', null, '경남 진주', null, null, 21, true),
  ('lab', 'lab_paint', '2018', '청곡사 기타탱화', null, '경남 진주', null, null, 22, true),
  ('lab', 'lab_paint', '2018', '봉은사 영산전 영산회상도 보존처리', null, '서울 강남', null, null, 23, true),
  ('lab', 'lab_paint', '2018', '종로 자비정사 장승법수 보존처리공사', null, '서울 종로', null, null, 24, true),
  ('lab', 'lab_paint', '2018', '자비정사 장승법수 보존처리', null, '서울 종로', null, null, 25, true),
  ('lab', 'lab_paint', '2019', '이한진 전예 경산전팔쌍절첩', null, '서울 종로', null, null, 26, true),
  ('lab', 'lab_paint', '2019', '행당동 아기씨당 무신도 보존처리', null, '서울 성동', null, null, 27, true),
  ('lab', 'lab_paint', '2019', '전농동 부군당 무신도 보존처리', null, '서울 동대문', null, null, 28, true),
  ('lab', 'lab_paint', '2020', '동인지문오칠 권7~9 외 4', null, '서울 종로', null, null, 29, true),
  ('lab', 'lab_paint', '2020', '등록문화재 제506호 독립신문 보존처리', null, '서울 서대문', null, null, 30, true),
  ('lab', 'lab_paint', '2021', '초조본 대광방불화엄경 주본(권13) 보존처리', null, '서울 종로', null, null, 31, true),
  ('lab', 'lab_paint', '2021', '청강 김영훈 진료기록물 정비계획', null, '서울 동대문', null, null, 32, true),
  ('lab', 'lab_paint', '2021', '국어문법원고 보존처리 용역', null, '서울 종로', null, null, 33, true),
  ('lab', 'lab_paint', '2021', '발해태조건국지.명림답부전 보존처리', null, '서울 서대문', null, null, 34, true),
  ('lab', 'lab_paint', '2021', '평창동 산신 할아버지 탱화 보존처리', null, '서울 종로', null, null, 35, true),
  ('lab', 'lab_paint', '2021', '지장보살도 보존처리 계획서 및 보존처리 공사', null, '경남 남해', null, null, 36, true),
  ('lab', 'lab_paint', '2021', '독성탱 보존처리 계획서 및 보존처리 공사', null, '경남 남해', null, null, 37, true),
  ('lab', 'lab_paint', '2021', '남명천화상송증도가 외 1건 보존처리', null, '서울 종로', null, null, 38, true),
  ('lab', 'lab_paint', '2021', '권근 응제시주 외 1건', null, '서울 종로', null, null, 39, true),
  ('lab', 'lab_paint', '2021', '아미타삼존도 보존처리 계획서 및 보존처리 공사', null, '경남 남해', null, null, 40, true),
  ('lab', 'lab_paint', '2022', '화방사 지장시왕탱 보존처리', null, '경남 남해', null, null, 41, true),
  ('lab', 'lab_paint', '2022', '국가등록문화재 독립신문보존처리', null, '서울 서대문', null, null, 42, true),
  ('lab', 'lab_paint', '2022', '전대통령 고우남 이승만 박사 영구행정표 보존처리', null, '서울 종로', null, null, 43, true),
  ('lab', 'lab_paint', '2023', '큰 한강부군당 등 부군당 무신도 보존처리', null, '서울 용산', null, null, 44, true),
  ('lab', 'lab_paint', '2023', '서울 개운사 목조아미카여래좌상 복장전적(3점) 보존처리', null, '서울 종로', null, null, 45, true),
  ('lab', 'lab_paint', '2024', '봉원사 도량장엄용 불화(오여래도중 3점) 보존처리', null, '서울 서대문', null, null, 46, true),
  ('lab', 'lab_paint', '2024', '법장사 전적문화재(3점) 보존처리', null, '서울 중랑', null, null, 47, true),
  ('lab', 'lab_paint', '2025', '수원농업박물관 기산김준근풍속도 5점', null, '경기 수원', null, null, 48, true),
  ('lab', 'lab_paint', '2025', '고성이씨 금암가 경서 필사본 4종 보존처리', null, '서울 종로', null, null, 49, true),
  ('lab', 'lab_paint', '2025', '삼성암 산신도 보존처리', null, '서울 강북', null, null, 50, true),
  ('lab', 'lab_paint', '2025', '국립농업박물관 소장 박물관자료(지류)', null, '경기 수원', null, null, 51, true),
  ('lab', 'lab_paint', '2025', '목우자수심결(언해) 보존처리', null, '서울 종로', null, null, 52, true),
  ('lab', 'lab_paint', '2025', '삼성암 치성광여래회도', null, '서울 강북', null, null, 53, true),
  ('lab', 'lab_paint', '2025', '아기씨당 액자 및 판넬제작', null, '서울 성동', null, null, 54, true),
  ('lab', 'lab_paint', '2025', '봉원사 아미타괘불도 모사본 및 보관함 제작', null, '서울 서대문', null, null, 55, true),
  ('lab', 'lab_paint', '2025', '석불사 문화유산 보존처리 용역(마포 석불사 신중도 외 2점)', null, '서울 마포', null, null, 56, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'lab_form', '2003', '정수사산신각목탱화채색', null, '인천 강화', null, null, 0, true),
  ('lab', 'lab_form', '2010', '봉선사 삼존불', null, '충남 부여', null, null, 1, true),
  ('lab', 'lab_form', '2011', '보리사유치원 관세음보살', null, '충남 부여', null, null, 2, true),
  ('lab', 'lab_form', '2012', '청곡사 지장보살상', null, '경남 진주', null, null, 3, true),
  ('lab', 'lab_form', '2012', '범어사 운판', null, '부산 금정', null, null, 4, true),
  ('lab', 'lab_form', '2012', '보각사 현판', null, '서울 종로', null, null, 5, true),
  ('lab', 'lab_form', '2013', '흥국사 석조약사불', null, '경기 고양', null, null, 6, true),
  ('lab', 'lab_form', '2013', '법정사 관음보살', null, '충남 태안', null, null, 7, true),
  ('lab', 'lab_form', '2013', '무량사 연화좌대', null, '충남 부여', null, null, 8, true),
  ('lab', 'lab_form', '2015', '삼막사 목조지장보살좌상', null, '경기 안양', null, null, 9, true),
  ('lab', 'lab_form', '2015', '법인사 목조아미타불좌상', null, '경남 함양', null, null, 10, true),
  ('lab', 'lab_form', '2016', '청곡사 목조석가여래삼존좌상', null, '경남 진주', null, null, 11, true),
  ('lab', 'lab_form', '2016', '보림사 목조관음보살좌상', null, '제주특별자치도', null, null, 12, true),
  ('lab', 'lab_form', '2017', '왕룡사원 목조 아미타불좌상', null, '경북 경주', null, null, 13, true),
  ('lab', 'lab_form', '2017', '흥국사 청동지장보살상, 천수관음상', null, '경기 고양', null, null, 14, true),
  ('lab', 'lab_form', '2018', '봉황사 목조 석가여래좌상', null, '경북 안동', null, null, 15, true),
  ('lab', 'lab_form', '2020', '화계사 목조지장보살삼존상 및 시왕상 일괄 보존처리 설계', null, '서울 종로', null, null, 16, true),
  ('lab', 'lab_form', '2020', '윤동주 시비 자문밖 설치예술작품 보수', null, '서울 종로', null, null, 17, true),
  ('lab', 'lab_form', '2020', '안산산업역사박물관 임시수장고 소독 및 소장품 보존처리', null, '경기 안산', null, null, 18, true),
  ('lab', 'lab_form', '2020', '안양암 대웅전 삼존불상 보존처리', null, '서울 종로', null, null, 19, true),
  ('lab', 'lab_form', '2021', '서울 화계사 목조지장보살삼존상 및 시왕상 일괄', null, '서울 강북', null, null, 20, true),
  ('lab', 'lab_form', '2022', '영조사 목조아미타여래삼존불감과 정의현 객사 전패의 보존처리', null, '제주도', null, null, 21, true),
  ('lab', 'lab_form', '2022', '남해 화방사 원패 2점 보존처리', null, '경남 남해', null, null, 22, true),
  ('lab', 'lab_form', '2022', '남해 화방사 석조석가삼존십육나한상 보존처리', null, '경남 남해', null, null, 23, true),
  ('lab', 'lab_form', '2022', '남해 화방사 삼재부 목판 보존처리', null, '경남 남해', null, null, 24, true),
  ('lab', 'lab_form', '2022', '국제갤러러 장미셸 오토니엘 작품 보존처리', null, '서울 종로', null, null, 25, true),
  ('lab', 'lab_form', '2023', '서울 화계사 천수천안관음변상판1점, 탑다라니판 3점 보존처리', null, '서울 강북', null, null, 26, true),
  ('lab', 'lab_form', '2023', 'Johan creten 작품 보존처리', null, '개인소장', null, null, 27, true),
  ('lab', 'lab_form', '2024', '장-미셸 오토니엘 도금작품 보존처리_호암미술관', null, '경기 용인', null, null, 28, true),
  ('lab', 'lab_form', '2024', '수원 봉녕사 목각탱 및 불단 보존처리', null, '경기 수원', null, null, 29, true),
  ('lab', 'lab_form', '2024', '청공사 아미타 청동불 개금', null, '경남 진주', null, null, 30, true),
  ('lab', 'lab_form', '2024', '안동 태사묘 삼공신 유물 일괄 복제품 제작', null, '경북 안동', null, null, 31, true),
  ('lab', 'lab_form', '2025', '윤봉길의사 유품 (형틀대) 정밀진단및 보존처리', null, '충북 예산', null, null, 32, true),
  ('lab', 'lab_form', '2025', '수도국산 달동네 박물관 보존처리', null, '인천_동구', null, null, 33, true),
  ('lab', 'lab_form', '2025', '봉녕사 위패 연화단 보존처리', null, '경기 수원', null, null, 34, true),
  ('lab', 'lab_form', '2025', '서울대학교 박물관 인류민속유물(개금패(열쇠패)) 보존처리', null, '서울대 박물관', null, null, 35, true),
  ('lab', 'lab_form', '2025', '서울 화계사 시왕상 2점 보존처리', null, '서울 강북', null, null, 36, true),
  ('lab', 'lab_form', '2025', 'Jean-Michel Othoniel 도금작품 개금 보존처리 용역', null, '국제갤러리', null, null, 37, true);

insert into public.promo_texts(profile_key, title, body, starred, sort, seeded) values
  ('kdr', '보존', '한국전통문화대학교에서 전통미술공예학을 전공하고 보존과학을 복수전공했으며, 이후 건국대학교 대학원에서 회화보존 석사 과정을 마쳤다. 현재는 ''북촌불교미술보존연구소'' 대표로 활동하며 개금 및 불화와 단청 등 다양한 문화재(국가유산) 보존처리를 하고있다. 단청과 보존과학 등 다수의 국가유산 수리 자격을 보유했으며, 책 <한국의 디자인 단청>을 출간했다.', false, 0, true),
  ('kdr', '계승', '한국전통문화대학교에서 전통미술공예학을 전공하고 보존과학을 복수전공했으며, 이후 건국대학교 대학원에서 회화보존 석사 과정을 마쳤다. 집안 대대로 이어온 전통 불교미술 기술을 바탕으로 문화재(국가유산) 보존 분야에서 전문성을 쌓아왔으며, 현재는 ''북촌불교미술보존연구소''를 운영하고 있다. 전통 색 연구와 교육 활동에도 힘쓰며 책 <한국의 디자인 단청>을 출간했다.', false, 1, true),
  ('kdr', '교육', '한국전통문화대학교에서 전통미술공예학을 전공하고 보존과학을 복수전공했으며, 이후 건국대학교 대학원에서 회화보존 석사 과정을 마쳤다. 현재 ''북촌불교미술보존연구소'' 대표로서 개금 및 불화, 단청 등 문화재(국가유산) 보존처리를 하고 있다. 후학 양성과 전통기술 전승에도 힘쓰고 있으며, 저서 <한국의 디자인 단청>을 통해 우리 전통 색과 단청의 아름다움을 알리고 있다.', true, 2, true);

notify pgrst, 'reload schema';


select profile_key, section, count(*) as n from public.promo_records group by 1, 2 order by 1, 2;
