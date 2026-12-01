-- 노션 홍보실 자료 반영: 언론·방송, 영상, 소개서·브랜드, 증명서, 직원 자격증, 경력-행사
-- 여러 번 실행해도 안전합니다 (이 SQL 이 넣은 항목만 지우고 다시 넣음). 50·51번을 먼저 실행하세요. (50번을 다시 실행했다면 이 파일도 다시 실행)

insert into public.promo_profiles(key, kind, name, role, genre, sort) values
  ('ihk', 'person', '김익홍', null, '불상·불화', 6),
  ('thebook', 'org', '더북촌', null, null, 7),
  ('staff', 'org', '직원 자격현황', '연구소 직원·관계자', null, 8)
on conflict (key) do nothing;

delete from public.promo_records where seeded and section in ('media', 'video', 'doc', 'corp', 'scert');
delete from public.promo_records where profile_key = 'kdr' and section = 'lecture' and (year, title) in (('2012', '초안산문화제-단청체험'),
  ('2000', '부처님오신날 거리축제 행사참여'),
  ('1999', '부처님오신날 봉축퍼레이드'),
  ('1998', '청소년문화체험한마당 -도금공방'),
  ('1998', '부처님오신날 봉축퍼레이드'),
  ('2012', '오감만족 북촌축제 중 ''촉각''편-단청'),
  ('1995', '경복궁 12공방 도금시연'),
  ('2008', '청계천 잡페어 이색직업전'));

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'media', '2026.08.26', '[단독]공예인들이 지켜온 북촌 ‘공공한옥’ 공방이 사라진다···“공예마을 의미 퇴색 우려”', '경향신문', '기사', null, 'https://www.khan.co.kr/article/202608260600101', 0, true),
  ('kdr', 'media', '2026.07.15', '세월의 흐름에 낡고 헤진 아픈 문화재를 고치는 마법의 손! [ 별별사람들 ] 20260715', '별별사람들', '유튜브', null, 'https://www.youtube.com/watch?v=8wz7SGPYLTk', 1, true),
  ('kdr', 'media', '2026.07.13', 'MBC 살맛나는 세상', 'MBC', '방송', null, null, 2, true),
  ('kdr', 'media', '2026.06.01', '어린이동산 2026년 6월호', '어린이동산', '기사', '문화유산수리기술자의 역할과 문화유산 보존·복원의 과정, 전문성 및 직업적 가치관을 소개한 인터뷰
활용: 강연·교육 소개', 'https://www.i-child.co.kr/mcontent/mcontent_view.htm?smenu=sub4&stitle=subtitle4_1&page=1&s_cd=2000&s_ym=202606&ar_id=20002026060012&ar_catg=', 3, true),
  ('kdr', 'media', '2025.12.01', '함께한 30년, 당신 곁의 YTN', 'YTN (YouTube)', '방송', '국가유산 보존에 대한 소명과 전문가로서의 모습
활용: 정부지원사업·공공기관 제안서: 기관의 사회적 가치, 국가유산 보존의 공공성
비고: 유튜브 시청가능', 'https://www.youtube.com/watch?v=vUGrIYkwO-g', 4, true),
  ('kdr', 'media', '2025.10.27', '눈에 띄는 그녀들 8 ep.31-35', 'LG헬로비전', '방송', '문화재 복원 현장에서, 실력 하나로 책임자가 된 문화재 복원 장인의 이야기
활용: 회사소개서 / 입찰 제안서 / 기술역량 소개 페이지 등 활용가능
비고: OTT 티빙 / 웨이브 / 왓챠 / 유튜브 시청가능', 'https://ch.lghellovision.net/contents/enterView.do?lclIdx=46', 5, true),
  ('kdr', 'media', '2025.08.27', '[여자, 언니, 선배들] ④ “‘여자가 감히’를 넘어 ‘불모’가 되기까지”…문화재수리기술자 김도래', '경향신문', '기사', '국가유산 수리 및 보존과학 기술자 등 다수의 전문 자격을 보유한 김도래 대표가 불교 문화재와 역사적 유물(윤봉길 의사 형틀 등)을 지키고 치유하는 ''문화재 의사''로서의 사명감과 작업 현장을 소개', 'https://www.khan.co.kr/article/202508270801001', 6, true),
  ('kdr', 'media', '2024.04.28', '서울 종로구 북촌단청공방 김도래 대표 “우리 문화유산을 후대에 전승하고파”', '더모스트타임즈', '기사', '북촌단청공방을 통해 문화유산의 소중함을 알리고, 자격증 취득 교육 및 후학 양성에 힘쓰는 운영 철학', 'https://www.themosttimes.co.kr/14248', 7, true),
  ('kdr', 'media', '2024.01.07', '[우리in터뷰] 부모에 반항하다 빠진 불교미술의 세계···"불교는 종교라기 보다 우리의 전통입니다"', '우리뉴스', '기사', '가업을 이어받기까지의 방황과 극복 과정을 밝히며, 한국 단청의 압도적인 예술성을 대중의 눈높이에 맞춰 쉽게 설명', 'https://www.woorinews.co.kr/news/articleView.html?idxno=46843', 8, true),
  ('kdr', 'media', '2021.06.14', '[소년중앙] 궁궐 처마 밑 형형색색 문양..단청 의미 알면 더 멋져 보이죠', '중앙일보', '기사', '청소년들에게 단청의 기능적 역할과 시대별 특징을 친근하게 설명하며 문화재 보존의 가치를 전달', 'https://v.daum.net/v/20210614090042160', 9, true),
  ('kdr', 'media', '2021.06.14', '[소중 리포트] 궁궐 처마 밑 형형색색 문양…단청 의미 알면 더 멋져 보이죠', '소년중앙', '기사', null, 'https://sojoong.joins.com/archives/41392', 10, true),
  ('kdr', 'media', '2021.04.22', '지역특화프로그램 "우리의 것을 찾아서"', '종로구 진로직업체험지원센터', '유튜브', '지역특화프로그램 「우리의 것을 찾아서」 문화유산수리기술자 진로 소개 영상 출연.
활용: 강연·교육 소개
비고: 영상 13:17 - 15:20', 'https://www.youtube.com/watch?v=xmMqSSXYDAA', 11, true),
  ('kdr', 'media', '2020.09.19', '웹진 <어사화(御賜花) 피는 북촌 8> - “유산(遺産)의 흔적을 소생시키는 희열”', '서울한옥', '기사', null, 'https://hanok.seoul.go.kr/front/kor/bbs/selectBoardArticle.do', 12, true),
  ('kdr', 'media', '2015.07.02', '2015유럽 3개국(벨기에, 독일, 영국) 문화원 전통공예 전시', '국제뉴스', '기사', '2015 유럽 벨기에 한국문화원 전통공예 특별전에 단청 분야 대표 작가로 참여하여 한국 전통 단청의 우수성을 해외에 소개함
활용: 해외 전시 및 국제 교류 실적', 'https://www.gukjenews.com/news/articleView.html?idxno=292918', 13, true),
  ('kdr', 'media', '2015.05.04', '父는 금어· 母는 개금장 그 솜씨 원력 배우며 대이어', '현대불교', '기사', '불교미술 명가인 부모님의 뒤를 이어 숙명처럼 단청과 불교미술의 길을 걷게 된 깊이 있는 내면의 이야기', 'https://www.hyunbulnews.com/news/articleView.html?idxno=283356', 14, true),
  ('kdr', 'media', '2015.03.19', '장르와 세대 아우르는 佛母 한자리에', '현대불교', '기사', '2015년 「불교미술 일섭문도회 제2회 회원전 ''불모들의 향연''」에 참여하여 작품 「극락으로 가는 날」을 출품함.
활용: 주요 전시 경력', 'https://www.hyunbulnews.com/news/articleView.html?idxno=282873', 15, true),
  ('kdr', 'media', '2013.12.23', '북촌 장인, 공예트렌드페어 참가', '티브로드서울', '방송', null, 'http://blog.naver.com/tseoul/80204021886', 16, true),
  ('kdr', 'media', '2012.05.21', '나래짓하여 도래한 불심', '불교닷컴', '기사', '현대적 감각을 더한 불교미술 전시 소식', 'https://www.bulkyo21.com/news/articleView.html?idxno=18061', 17, true),
  ('kdr', 'media', null, '佛心으로 피워내는 영혼의 꽃', null, '기사', '비고: 신문 이미지 참조', null, 18, true),
  ('kdr', 'media', null, '세상에 부처의 담향 가득히', null, '기사', '비고: 신문 이미지 참조', null, 19, true),
  ('kdr', 'media', null, '불교미술하게 된 건 전생의 업', null, '기사', '비고: 신문 이미지 참조', null, 20, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('dorae', 'media', '2017.07.12', '서울 공공한옥, 민간이 운영한다', '매일경제', '기사', null, 'https://www.mk.co.kr/news/realestate/7897323', 0, true),
  ('dorae', 'media', '2014.02.21', '손으로 빚어 더 아름다운…문화역서울284 공예전', '대한민국 정책브리핑', '기사', null, 'https://www.korea.kr/news/policyNewsView.do?newsId=148774152', 1, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'media', '2013.06.21', '골목마다 묻어나는 세월의 더께…역사속으로 여행', '울산매일', '기사', null, 'https://www.iusm.co.kr/news/articleView.html?idxno=295744', 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('ihk', 'media', '1998.09.18', '匠人의 솜씨 선보이는 ‘21세기와의 대화전’', '연합뉴스', '기사', '비고: 기사 이미지 참조', null, 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('staff', 'media', null, '한국의미 1996년 여름호 [부처님의 옷을 다듬는,도금 공예가 백태남]', null, '기사', '비고: 이미지 참조', null, 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('ihk', 'video', '2018.05.23', '김익홍선생 추모전 영상', null, '전시관련', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/김익홍선생 추모전 영상.mp4', 'http://gofile.me/5YQdA/tAV1j28Qb', 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'video', '2013.12.23', '북촌 장인, 공예트렌드페어 참가_티브로드서울', null, '전시관련', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/북촌 장인, 공예트렌드페어 참가_티브로드서울.mp4', 'http://gofile.me/5YQdA/LCA8U3VGv', 0, true),
  ('kdr', 'video', '2021.04.22', '우리의 것을 찾아서_최종', null, '전시관련', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/우리의 것을 찾아서_최종.mp4', 'http://gofile.me/5YQdA/FfYwAKs7Y', 1, true),
  ('kdr', 'video', '2025.04.23', '연화장세계', null, '전시관련', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/연화장세계 영상', 'http://gofile.me/5YQdA/PL349FvY3', 2, true),
  ('kdr', 'video', '2025.12.09', '김도래', null, '대표자', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/김도래.mp4', 'http://gofile.me/5YQdA/QrutK3gKE', 3, true),
  ('kdr', 'video', '2026.07.13', '살맛나는세상_문화재 수리 전문가 김도래씨', null, '대표자', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/살맛나는세상_문화재 수리 전문가 김도래씨.mp4', 'http://gofile.me/5YQdA/2wEzyn3VU', 4, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'video', '2020.06.30', '북촌단청공방_1', null, '체험실', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/북촌단청공방_1.mp4', 'http://gofile.me/5YQdA/j8dGcjyOr', 0, true),
  ('lab', 'video', '2020.10.16', '북촌단청공방', null, '체험실', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/북촌단청공방.mp4', 'http://gofile.me/5YQdA/Q3omUGsgZ', 1, true),
  ('lab', 'video', '2021.01.12', '북촌단청공방_2', null, '체험실', 'NAS: 경영지원팀/6.홍보/6.영상(내부, 외부 포함)/북촌단청공방_2.mp4', 'http://gofile.me/5YQdA/30Oj6gUDs', 2, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'doc', '2026.01.27', '회사소개서_북촌불교미술보존연구소_170324', null, '제안서', null, 'http://gofile.me/5YQdA/SJLrs0oe1', 0, true),
  ('lab', 'doc', '2026.05.21', '북촌불교미술보존연구소 Brand Identity Basic System (2025 버전)', null, '브랜드', '통합 PPT', null, 1, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'doc', '2021.10.14', '김도래 작품 리스트', null, '기타', null, 'http://gofile.me/5YQdA/6oObJFI5i', 0, true),
  ('kdr', 'doc', '2018.04.09', '김도래 작품 감정평가서', null, '기타', null, 'http://gofile.me/5YQdA/6oObJFI5i', 1, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('dorae', 'doc', '2026.05.21', '도래헌 Brand Identity Basic System (2026 버전)', null, '브랜드', '통합 PPT', 'https://docs.google.com/presentation/d/1O_hwd_UljCjP2F8tLbUmMyMsfvrqdC8kbOTR8oW0Jks/edit?usp=sharing', 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('lab', 'corp', null, '알파색채 개발협약서', null, null, null, 'http://gofile.me/5YQdA/0rNWbu1TG', 0, true),
  ('lab', 'corp', null, '162루5223 자동차보험증권', null, null, null, 'http://gofile.me/5YQdA/9SZISryLl', 1, true),
  ('lab', 'corp', null, '832저5886 자동차보험증권', null, null, null, 'http://gofile.me/5YQdA/gbwXRBwGV', 2, true),
  ('lab', 'corp', null, '국가유산수리업등록증_단청', null, null, null, 'http://gofile.me/5YQdA/fDFDqWLrZ', 3, true),
  ('lab', 'corp', null, '국가유산수리업등록증_보존과학', null, null, null, 'http://gofile.me/5YQdA/SUWheJHV2', 4, true),
  ('lab', 'corp', null, '법인 정관', null, null, null, 'http://gofile.me/5YQdA/SUWheJHV2', 5, true),
  ('lab', 'corp', null, '법인통신판매업신고증', null, null, null, 'http://gofile.me/5YQdA/SUWheJHV2', 6, true),
  ('lab', 'corp', null, '벤처기업확인서', null, null, null, 'http://gofile.me/5YQdA/SUWheJHV2', 7, true),
  ('lab', 'corp', '2025.12.17', '소셜벤처기업 판별결과 통지서', null, null, null, 'http://gofile.me/5YQdA/SUWheJHV2', 8, true),
  ('lab', 'corp', '2026.05.15', '신용평가등급확인서', null, null, null, 'http://gofile.me/5YQdA/LOTb10UmC', 9, true),
  ('lab', 'corp', null, '여성기업확인서', null, null, null, 'http://gofile.me/5YQdA/LOTb10UmC', 10, true),
  ('lab', 'corp', null, '연구개발전담부서인정서(법인)', null, null, null, 'http://gofile.me/5YQdA/LOTb10UmC', 11, true),
  ('lab', 'corp', '2026.02.09', '건강연금완납증명서', null, null, '2026년 2월 13일까지', 'http://gofile.me/5YQdA/PCbsPL0Po', 12, true),
  ('lab', 'corp', null, '공장등록증명서', null, null, null, 'http://gofile.me/5YQdA/86M4WVj6a', 13, true),
  ('lab', 'corp', '2026.02.04', '국세완납증명서', null, null, '2026년 3월 06일까지', 'http://gofile.me/5YQdA/WM00TRn8z', 14, true),
  ('lab', 'corp', null, '김도래 날인', null, null, null, null, 15, true),
  ('lab', 'corp', null, '단청 수리업등록수첩 및 자격증수첩 사본', null, null, null, 'http://gofile.me/5YQdA/HBfLgkUqc', 16, true),
  ('lab', 'corp', null, '동탄연구소 도면', null, null, null, 'http://gofile.me/5YQdA/3NH8sxO4M', 17, true),
  ('lab', 'corp', null, '법인 대표통장', null, null, null, 'http://gofile.me/5YQdA/5o9RycteR', 18, true),
  ('lab', 'corp', '2025.02.27', '법인 중소기업확인서', null, null, '26년 03월 31일까지', 'http://gofile.me/5YQdA/VOtcHdu84', 19, true),
  ('lab', 'corp', '2026.03.11', '법인 중소기업확인서', null, null, '27년 03월 31일까지', 'http://gofile.me/5YQdA/91dzzL7XP', 20, true),
  ('lab', 'corp', null, '법인인감 이미지', null, null, null, 'http://gofile.me/5YQdA/RjBgPiObP', 21, true),
  ('lab', 'corp', '2026.03.30', '법인차량 자동차등록증(21호2952)', null, null, null, 'http://gofile.me/5YQdA/kXcSic616', 22, true),
  ('lab', 'corp', null, '보존과학등록 수첩 및 자격증수첩 사본', null, null, null, 'http://gofile.me/5YQdA/o5lSZNk1u', 23, true),
  ('lab', 'corp', '2026.03.25', '사업자등록증_업태변경', null, null, null, 'http://gofile.me/5YQdA/z0y2Ee8wD', 24, true),
  ('lab', 'corp', null, '알파색채 제품거래계약서', null, null, null, 'http://gofile.me/5YQdA/AGDwWdqMe', 25, true),
  ('lab', 'corp', '2017.07.12', '조합가입확인증', null, null, null, 'http://gofile.me/5YQdA/jCoX0eZkO', 26, true),
  ('lab', 'corp', null, '출판사 신고증', null, null, null, 'http://gofile.me/5YQdA/ZWBC4WsJj', 27, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'corp', null, '김도래 카카오뱅크 통장사본', null, null, null, null, 0, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('thebook', 'corp', null, '개인사업자 건강국민완납증명서', null, null, null, 'http://gofile.me/5YQdA/YhaS97C8o', 0, true),
  ('thebook', 'corp', null, '개인사업자 고용산재완납증명서', null, null, null, 'http://gofile.me/5YQdA/Px7myBsCz', 1, true),
  ('thebook', 'corp', null, '개인사업자 국세완납증명서', null, null, null, 'http://gofile.me/5YQdA/YmXCXRhlR', 2, true),
  ('thebook', 'corp', null, '개인사업자 부가세과세표준증명원', null, null, null, 'http://gofile.me/5YQdA/hcwx1VfEN', 3, true),
  ('thebook', 'corp', '2025.08.19', '사업자등록증', null, null, null, 'http://gofile.me/5YQdA/5o9RycteR', 4, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('dorae', 'corp', null, '도래헌 구매안전서비스 이용 확인증', null, null, null, 'http://gofile.me/5YQdA/IXKua9twA', 0, true),
  ('dorae', 'corp', null, '도래헌 사업자등록증명원', null, null, null, 'http://gofile.me/5YQdA/QwvoUNw50', 1, true),
  ('dorae', 'corp', null, '도래헌 통장표지', null, null, null, 'http://gofile.me/5YQdA/UfUDZlTni', 2, true),
  ('dorae', 'corp', '2026.02.24', '도래헌_등기부등본', null, null, null, 'http://gofile.me/5YQdA/HKbU2RjrV', 3, true),
  ('dorae', 'corp', null, '도래헌_사업자등록증', null, null, null, 'http://gofile.me/5YQdA/pbRFV2e8R', 4, true),
  ('dorae', 'corp', '2026.02.26', '도래헌_출판사 신고확인증', null, null, null, 'http://gofile.me/5YQdA/sL5bkV5pP', 5, true),
  ('dorae', 'corp', null, '도래헌_통장사본', null, null, null, 'http://gofile.me/5YQdA/IikhxH2Vc', 6, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('staff', 'scert', '2015.06.10', '국가유산수리기능자(도금공)', '국가유산청', '김나래', '제007479호', null, 0, true),
  ('staff', 'scert', '2023.05.24', '국가유산수리기능자(화공)', '국가유산청', '김민겸', '제12413호', null, 1, true),
  ('staff', 'scert', '2025.05.21', '국가유산수리기능자(표구공)', '국가유산청', '나지예', '제 014041호', null, 2, true),
  ('staff', 'scert', '2023.05.24', '국가유산수리기능자(보존과학공)', '국가유산청', '박주희', '제011886호', null, 3, true),
  ('staff', 'scert', '1987.12.01', '국가유산수리기능자(도금공)', '국가유산청', '백태남', '제949호', null, 4, true),
  ('staff', 'scert', '2002.12.31', '기능전승교육이수증', '한국산업인력공단', '백태남', '제02-02호', null, 5, true),
  ('staff', 'scert', '2008.09.12', '회원증(대한민국전통기능전승자)', '(사)대한민국전통기능전승자회장', '백태남', '1997', null, 6, true),
  ('staff', 'scert', '2023.05.24', '국가유산수리기능자(보존과학공)', '국가유산청', '유선영', '제 011903호', null, 7, true),
  ('staff', 'scert', '2015.12.30', '국가유산수리기술자(단청)', '국가유산청', '이규리', '제001668호', null, 8, true),
  ('staff', 'scert', '2007.11.13', '국가유산수리기능자(표구공)', '국가유산청', '이민행', '제4740호', null, 9, true);

insert into public.promo_records(profile_key, section, year, title, org, place, detail, link, sort, seeded) values
  ('kdr', 'lecture', '2012', '초안산문화제-단청체험', '노원문화원', '서울시 노원구', '행사 (강사: 김도래, 김나래)', null, 2000, true),
  ('kdr', 'lecture', '2000', '부처님오신날 거리축제 행사참여', '서울시', '서울시 종로구', '행사', null, 2001, true),
  ('kdr', 'lecture', '1999', '부처님오신날 봉축퍼레이드', '서울시', '서울시 종로구', '행사', null, 2002, true),
  ('kdr', 'lecture', '1998', '청소년문화체험한마당 -도금공방', null, '서울시 영등포구', '행사', null, 2003, true),
  ('kdr', 'lecture', '1998', '부처님오신날 봉축퍼레이드', '서울시', '서울시 종로구', '행사', null, 2004, true),
  ('kdr', 'lecture', '2012', '오감만족 북촌축제 중 ''촉각''편-단청', '종로구청', '서울시 종로구', '행사 (강사: 김도래, 김나래)', null, 2005, true),
  ('kdr', 'lecture', '1995', '경복궁 12공방 도금시연', null, null, '행사 (강사: 김도래, 김소래)', null, 2006, true),
  ('kdr', 'lecture', '2008', '청계천 잡페어 이색직업전', '서울종합고용지원센터', '서울시 청계천', '행사 (강사: 김도래, 김나래)', null, 2007, true);

-- 강의·외부활동: 최신 연도가 위로 오도록 순서 다시 매기기
with o as (
  select id, row_number() over (order by coalesce(year, '') desc, sort) - 1 as n
    from public.promo_records where profile_key = 'kdr' and section = 'lecture'
)
update public.promo_records r set sort = o.n from o where r.id = o.id;

notify pgrst, 'reload schema';

select profile_key, section, count(*) as n from public.promo_records
 where section in ('media', 'video', 'doc', 'corp', 'scert', 'lecture') group by 1, 2 order by 1, 2;
