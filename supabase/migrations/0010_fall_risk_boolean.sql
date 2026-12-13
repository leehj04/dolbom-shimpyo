-- 0010: elder_care_cards.fall_risk 를 앱이 쓰는 boolean(위험 있음/해당 없음)으로 맞춤
alter table elder_care_cards drop constraint if exists elder_care_cards_fall_risk_check;
alter table elder_care_cards
  alter column fall_risk type boolean
  using (case when fall_risk in ('mid','high') then true when fall_risk = 'low' then false else null end);
