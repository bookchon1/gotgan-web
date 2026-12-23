-- =====================================================================
-- 73. 입찰관리 · 나라장터 자동 수집용 컬럼
--   · 공고번호로 중복을 막습니다(같은 공고는 한 번만 등록).
--   · 몇 번을 실행해도 안전합니다(멱등).
-- =====================================================================
alter table public.art_bids add column if not exists bid_no      text;   -- 나라장터 공고번호
alter table public.art_bids add column if not exists source      text;   -- 'g2b' = 자동 수집
alter table public.art_bids add column if not exists industry_cd text;   -- 수집 당시 업종코드(6475·1127)

create unique index if not exists art_bids_bid_no_uq on public.art_bids (bid_no) where bid_no is not null;

notify pgrst, 'reload schema';
