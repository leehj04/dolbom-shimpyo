-- 0009: 보호자가 본인 어르신의 평가/돌봄카드를 저장할 수 있도록 쓰기 정책 추가
-- (0001에는 조회 정책만 있어 평가 저장·돌봄카드 저장이 RLS로 거부됨)

-- 어르신 평가: 본인 어르신에 대해서만 생성/수정(재평가 시 이전 평가 is_current 해제)
create policy "본인 어르신 평가 생성" on elder_assessments for insert
  with check (exists (select 1 from elders e where e.id = elder_assessments.elder_id and e.guardian_id = auth.uid()));

create policy "본인 어르신 평가 수정" on elder_assessments for update
  using (exists (select 1 from elders e where e.id = elder_assessments.elder_id and e.guardian_id = auth.uid()))
  with check (exists (select 1 from elders e where e.id = elder_assessments.elder_id and e.guardian_id = auth.uid()));

-- 돌봄 프로필 카드: 본인 어르신에 대해서만 생성/수정
create policy "본인 어르신 카드 생성" on elder_care_cards for insert
  with check (exists (select 1 from elders e where e.id = elder_care_cards.elder_id and e.guardian_id = auth.uid()));

create policy "본인 어르신 카드 수정" on elder_care_cards for update
  using (exists (select 1 from elders e where e.id = elder_care_cards.elder_id and e.guardian_id = auth.uid()))
  with check (exists (select 1 from elders e where e.id = elder_care_cards.elder_id and e.guardian_id = auth.uid()));

-- 어르신 정보 수정
create policy "본인 어르신 수정" on elders for update
  using (auth.uid() = guardian_id) with check (auth.uid() = guardian_id);
