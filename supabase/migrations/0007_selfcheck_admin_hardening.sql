-- 0007: 자가점검(ZBI-12)·포인트·관리자 승인 + 보안 보강
-- 핵심 원칙: 점수 계산, 포인트 지급, 접근권한 발급, 상태 전이는 클라이언트가 아니라 DB(security definer 함수)가 한다.

-- ───────── 0. 관리자 판별 헬퍼 (RLS 재귀 방지용 security definer) ─────────
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ───────── 1. profiles.role 자가 변경 차단 ─────────
-- "본인 프로필 수정" 정책은 role 컬럼도 수정할 수 있어, 가입자가 스스로 admin이 될 수 있었다.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 앱 사용자(JWT 있음)만 막는다. SQL Editor/서비스 작업(auth.uid() is null)은 관리자 지정에 쓸 수 있다.
  if auth.uid() is not null then
    if new.role is distinct from old.role then
      raise exception '역할(role)은 변경할 수 없습니다.';
    end if;
    if new.id is distinct from old.id then
      raise exception 'id는 변경할 수 없습니다.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_update on profiles;
create trigger trg_guard_profile_update
  before update on profiles
  for each row execute function public.guard_profile_update();

-- ───────── 2. care_requests: 클라이언트 직접 update 차단 ─────────
-- 기존 update 정책은 모든 컬럼 수정이 가능했다 (예: 요양보호사가 total_price 수정).
-- 상태 전이는 아래 RPC 함수로만 가능하게 하고, 직접 update 정책은 제거한다.
drop policy if exists "담당 요양보호사 응답 업데이트" on care_requests;
drop policy if exists "보호자 본인 신청 취소" on care_requests;

-- 신청 생성 시에도 상태/가격 조작 방지: 보호자는 'matching' 상태로만 만들 수 있다.
drop policy if exists "보호자 본인 신청 생성" on care_requests;
create policy "보호자 본인 신청 생성" on care_requests for insert
  with check (auth.uid() = guardian_id and status = 'matching' and caregiver_id is not null);

-- 요양보호사 수락/거절 (+ 수락 시 돌봄카드 접근권한 발급)
create or replace function public.respond_to_request(p_request_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r care_requests%rowtype;
begin
  select * into r from care_requests where id = p_request_id for update;
  if not found or r.caregiver_id is distinct from auth.uid() then
    raise exception '해당 요청에 응답할 권한이 없습니다.';
  end if;
  if r.status <> 'matching' then
    raise exception '이미 처리된 요청입니다.';
  end if;

  if p_accept then
    update care_requests set status = 'matched' where id = r.id;
    insert into care_card_access_logs (elder_id, caregiver_id, care_request_id, access_granted_at, access_expires_at)
    values (r.elder_id, r.caregiver_id, r.id, r.start_at, r.start_at + make_interval(hours => r.duration_hours));
  else
    update care_requests set status = 'cancelled' where id = r.id;
  end if;
end;
$$;

-- 보호자 신청 취소 (응답 대기 또는 매칭 확정 상태에서만, 시작 전에만)
create or replace function public.cancel_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r care_requests%rowtype;
begin
  select * into r from care_requests where id = p_request_id for update;
  if not found or r.guardian_id is distinct from auth.uid() then
    raise exception '해당 신청을 취소할 권한이 없습니다.';
  end if;
  if r.status not in ('matching', 'matched') then
    raise exception '취소할 수 없는 상태입니다.';
  end if;
  if r.start_at <= now() then
    raise exception '이미 시작된 돌봄은 취소할 수 없습니다.';
  end if;

  update care_requests set status = 'cancelled' where id = r.id;
  -- 취소되면 돌봄카드 접근권한도 즉시 회수
  delete from care_card_access_logs where care_request_id = r.id;
end;
$$;

-- 요양보호사 돌봄 완료 처리 (시작 시각 이후에만 가능)
create or replace function public.complete_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r care_requests%rowtype;
begin
  select * into r from care_requests where id = p_request_id for update;
  if not found or r.caregiver_id is distinct from auth.uid() then
    raise exception '해당 돌봄을 완료 처리할 권한이 없습니다.';
  end if;
  if r.status <> 'matched' then
    raise exception '매칭 확정된 돌봄만 완료 처리할 수 있습니다.';
  end if;
  if r.start_at > now() then
    raise exception '아직 시작 전인 돌봄입니다.';
  end if;

  update care_requests set status = 'completed' where id = r.id;
  -- 완료 시 접근권한 즉시 종료 (기간이 남아 있어도 더 이상 열람 불가)
  update care_card_access_logs set access_expires_at = least(access_expires_at, now())
   where care_request_id = r.id;
end;
$$;

-- ───────── 3. ZBI-12 문항 (DB에서 관리: 정식 문항으로 교체 시 코드 수정 불필요) ─────────
-- ※ 아래 문항은 프로토타입의 축약 표현(임시)입니다. 정식 ZBI-12 한국어판 문항 확보 후
--    assessment_forms 의 item_text 만 교체하면 앱에 즉시 반영됩니다.
alter table assessment_forms enable row level security;
drop policy if exists "로그인 사용자 문항 조회" on assessment_forms;
create policy "로그인 사용자 문항 조회" on assessment_forms for select to authenticated using (true);

create unique index if not exists assessment_forms_type_order_key on assessment_forms (form_type, item_order);

insert into assessment_forms (form_type, item_order, item_text, max_score) values
  ('zbi12', 1,  '어르신이 도움을 더 청하실 것 같아 걱정된다', 4),
  ('zbi12', 2,  '돌보느라 내 시간이 부족하다고 느낀다', 4),
  ('zbi12', 3,  '돌봄과 다른 일 사이에서 쫓기는 기분이다', 4),
  ('zbi12', 4,  '어르신의 행동에 당황할 때가 있다', 4),
  ('zbi12', 5,  '어르신 곁에 있으면 화가 날 때가 있다', 4),
  ('zbi12', 6,  '돌봄이 다른 가족과의 관계에 영향을 준다', 4),
  ('zbi12', 7,  '어르신의 앞날이 두렵다', 4),
  ('zbi12', 8,  '어르신이 나에게 의지하고 있다고 느낀다', 4),
  ('zbi12', 9,  '어르신 곁에서 긴장하게 된다', 4),
  ('zbi12', 10, '돌봄 때문에 내 건강이 나빠진 것 같다', 4),
  ('zbi12', 11, '원하는 만큼 사생활을 갖지 못한다', 4),
  ('zbi12', 12, '사회생활에 지장이 있다고 느낀다', 4)
on conflict (form_type, item_order) do nothing;

-- ───────── 4. 자가점검 제출 RPC: 점수 서버 계산 + 포인트 월 1회 지급 ─────────
-- 클라이언트가 점수나 포인트를 직접 쓰지 못하게, assessment_responses 는 조회 전용으로 바꾼다.
drop policy if exists "본인 건강체크만 조회" on assessment_responses;
create policy "본인 건강체크 조회" on assessment_responses for select using (auth.uid() = guardian_id);

create or replace function public.submit_self_check(p_form_type text, p_answers jsonb)
returns table (total_score int, points_awarded int, previous_score int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_total int := 0;
  v_count int;
  v_item record;
  v_val int;
  v_prev int;
  v_award int := 0;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
begin
  if v_uid is null or not exists (select 1 from profiles where id = v_uid and role = 'guardian') then
    raise exception '보호자만 자가점검을 제출할 수 있습니다.';
  end if;
  if p_form_type <> 'zbi12' then
    raise exception '아직 지원하지 않는 점검 유형입니다.';
  end if;

  select count(*) into v_count from assessment_forms where form_type = p_form_type;
  if v_count = 0 or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> v_count then
    raise exception '모든 문항에 답해주세요.';
  end if;

  for v_item in select item_order, max_score from assessment_forms where form_type = p_form_type order by item_order loop
    v_val := (p_answers ->> (v_item.item_order - 1))::int;
    if v_val is null or v_val < 0 or v_val > v_item.max_score then
      raise exception '잘못된 응답이 있습니다. (문항 %)', v_item.item_order;
    end if;
    v_total := v_total + v_val;
  end loop;

  select ar.total_score into v_prev
    from assessment_responses ar
   where ar.guardian_id = v_uid and ar.form_type = p_form_type
   order by ar.submitted_at desc limit 1;

  insert into assessment_responses (guardian_id, form_type, answers, total_score)
  values (v_uid, p_form_type, p_answers, v_total);

  -- 포인트: 자가돌봄 행위에만, 같은 달에는 1회만 (10점)
  if not exists (
    select 1 from point_ledger
     where guardian_id = v_uid and reason = 'self_check_zbi12' and created_at >= v_month_start
  ) then
    v_award := 10;
    insert into point_ledger (guardian_id, amount, reason) values (v_uid, v_award, 'self_check_zbi12');
    update guardian_profiles set points = points + v_award where profile_id = v_uid;
  end if;

  return query select v_total, v_award, v_prev;
end;
$$;

-- ───────── 5. 함수 실행 권한: 로그인 사용자만 ─────────
revoke all on function public.respond_to_request(uuid, boolean) from public, anon;
revoke all on function public.cancel_request(uuid) from public, anon;
revoke all on function public.complete_request(uuid) from public, anon;
revoke all on function public.submit_self_check(text, jsonb) from public, anon;
grant execute on function public.respond_to_request(uuid, boolean) to authenticated;
grant execute on function public.cancel_request(uuid) to authenticated;
grant execute on function public.complete_request(uuid) to authenticated;
grant execute on function public.submit_self_check(text, jsonb) to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ───────── 6. 관리자: 요양보호사 승인/정지 ─────────
-- 관리자 계정은 SQL Editor에서 직접 지정한다 (앱에서는 role 변경 불가):
--   update profiles set role = 'admin' where id = '<관리자 auth user uuid>';

drop policy if exists "관리자 프로필 조회" on profiles;
create policy "관리자 프로필 조회" on profiles for select using (public.is_admin());

drop policy if exists "관리자 요양보호사 프로필 조회" on caregiver_profiles;
create policy "관리자 요양보호사 프로필 조회" on caregiver_profiles for select using (public.is_admin());

drop policy if exists "관리자 요양보호사 승인 수정" on caregiver_profiles;
create policy "관리자 요양보호사 승인 수정" on caregiver_profiles for update
  using (public.is_admin()) with check (public.is_admin());
