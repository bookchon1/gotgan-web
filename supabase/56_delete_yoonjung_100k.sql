-- =====================================================================
-- 이윤정이 상신한 10만원 지출결의서('ffff') 와 장부 전표 삭제
--   ※ 삭제하면 되돌릴 수 없습니다. 먼저 [1단계] 로 대상이 맞는지 확인한 뒤 [2단계] 를 실행하세요.
-- =====================================================================

-- [1단계] 대상 확인 (읽기 전용) — 결재 문서 1건, 장부 전표 1건이 나와야 합니다
select 'approval' as 구분, a.id, a.doc_no, a.status, a.title, a.amount, a.req_date, e.name as 기안자
  from public.approvals a
  left join public.employees e on e.id = a.drafter_id
 where a.kind = '지출결의서' and a.amount = 100000 and e.name = '이윤정' and a.title ilike 'ffff%';

select 'acct_tx' as 구분, t.id, t.date, t.tx_type, t.account, t.amount, t.memo
  from public.acct_tx t
 where t.src = '결의서' and t.amount = 100000 and t.memo ilike 'ffff%';


-- [2단계] 삭제 — 문서가 정확히 1건일 때만 실행됩니다 (아니면 아무것도 지우지 않고 중단)
do $$
declare
  v_ids uuid[];
  v_tx  int;
begin
  select array_agg(a.id) into v_ids
    from public.approvals a
    join public.employees e on e.id = a.drafter_id
   where a.kind = '지출결의서' and a.amount = 100000 and e.name = '이윤정' and a.title ilike 'ffff%';

  if coalesce(array_length(v_ids, 1), 0) <> 1 then
    raise exception '대상 결재 문서가 % 건입니다(1건이어야 함). 삭제하지 않았습니다. 1단계 결과를 확인해 주세요.', coalesce(array_length(v_ids, 1), 0);
  end if;

  -- 장부 전표 (결의서에서 생성된 10만원 'ffff')
  delete from public.acct_tx
   where src = '결의서' and amount = 100000 and memo ilike 'ffff%';
  get diagnostics v_tx = row_count;

  -- 결재 문서 (결재선·첨부 기록은 함께 삭제됨)
  delete from public.approvals where id = v_ids[1];

  raise notice '삭제 완료: 결재 문서 1건, 장부 전표 %건', v_tx;
end $$;

notify pgrst, 'reload schema';
