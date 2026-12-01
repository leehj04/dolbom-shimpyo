-- 0008: profiles <-> caregiver_profiles RLS 정책 무한 재귀(42P17) 수정
-- 원인: 0002의 정책들이 정책 안에서 profiles 를 다시 조회해, 로그인 사용자가 profiles 를 읽을 때마다 오류가 났다.
-- 해결: 조회를 security definer 헬퍼 함수로 옮겨 RLS 재평가를 끊는다.

create or replace function public.my_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function public.is_approved_caregiver(p_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from caregiver_profiles where profile_id = p_id and status = 'approved');
$$;

revoke all on function public.my_role() from public, anon;
revoke all on function public.is_approved_caregiver(uuid) from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.is_approved_caregiver(uuid) to authenticated;

drop policy if exists "보호자가 승인된 요양보호사 프로필 열람" on caregiver_profiles;
create policy "보호자가 승인된 요양보호사 프로필 열람" on caregiver_profiles for select
  using (status = 'approved' and public.my_role() = 'guardian');

drop policy if exists "보호자가 요양보호사 기본정보 열람" on profiles;
create policy "보호자가 요양보호사 기본정보 열람" on profiles for select
  using (role = 'caregiver' and public.is_approved_caregiver(id) and public.my_role() = 'guardian');

drop policy if exists "보호자가 요양보호사 가용시간 열람" on caregiver_availability;
create policy "보호자가 요양보호사 가용시간 열람" on caregiver_availability for select
  using (public.is_approved_caregiver(caregiver_id) and public.my_role() = 'guardian');
