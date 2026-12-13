import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import UpcomingRequests from './UpcomingRequests'
import LogoutButton from '@/components/LogoutButton'

export default async function GuardianHome() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('name').eq('id', user.id).single()
  const { data: gp } = await supabase.from('guardian_profiles').select('points').eq('profile_id', user.id).single()

  const { data: elders } = await supabase
    .from('elders')
    .select('id, name, dementia_type, elder_assessments(level, hourly_rate, is_current)')
    .eq('guardian_id', user.id)
    .order('created_at', { ascending: false })

  return (
    <main className="relative mx-auto min-h-screen max-w-md px-6 py-10">
      <LogoutButton />
      <p className="text-xs tracking-wide text-neutral-500">보호자 홈</p>
      <h1 className="mt-1 text-xl font-semibold">{profile?.name ?? ''} 님, 안녕하세요</h1>

      <UpcomingRequests />

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-neutral-700">등록된 어르신</p>
          <Link href="/guardian/elders/new" className="text-xs text-neutral-600 underline">
            + 새로 등록
          </Link>
        </div>

        {!elders || elders.length === 0 ? (
          <Link
            href="/guardian/elders/new"
            className="block rounded-2xl border border-dashed border-neutral-300 bg-white p-5 text-center text-sm text-neutral-600"
          >
            아직 등록된 어르신이 없어요.
            <br />
            <span className="font-semibold text-neutral-900">여기를 눌러 등록을 시작하세요.</span>
          </Link>
        ) : (
          <div className="flex flex-col gap-2">
            {elders.map((elder) => {
              const current = elder.elder_assessments?.find((a) => a.is_current) ?? elder.elder_assessments?.[0]
              return (
                <div key={elder.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{elder.name}</span>
                    {current && (
                      <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                        {current.level}단계
                      </span>
                    )}
                  </div>
                  {current && (
                    <p className="mt-1 text-xs text-neutral-500">
                      시간당 {current.hourly_rate.toLocaleString()}원
                    </p>
                  )}
                  <Link
                    href={`/guardian/caregivers?elderId=${elder.id}`}
                    className="mt-3 block rounded-xl bg-neutral-900 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    돌봄 신청하기
                  </Link>
                  <Link
                    href={`/guardian/elders/${elder.id}/care-card`}
                    className="mt-2 block rounded-xl border border-neutral-200 py-2.5 text-center text-sm text-neutral-600"
                  >
                    돌봄 프로필 카드 작성/수정
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <Link
          href="/guardian/self-check"
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
        >
          <div>
            <p className="text-sm font-semibold">돌봄 부담 점검</p>
            <p className="mt-0.5 text-xs text-neutral-500">한 달에 한 번, 12문항 · 완료하면 10포인트</p>
          </div>
        </Link>
        <Link
          href="/guardian/history"
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
        >
          <div>
            <p className="text-sm font-semibold">완료한 돌봄</p>
            <p className="mt-0.5 text-xs text-neutral-500">이용한 돌봄 기록 보기</p>
          </div>
        </Link>
        <Link
          href="/guardian/health"
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
        >
          <div>
            <p className="text-sm font-semibold">내 건강 · 포인트</p>
            <p className="mt-0.5 text-xs text-neutral-500">부담 점수 변화와 적립 내역</p>
          </div>
          <span className="text-sm font-semibold">{(gp?.points ?? 0).toLocaleString()}점</span>
        </Link>
        <Link
          href="/guardian/education"
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4"
        >
          <div>
            <p className="text-sm font-semibold">자가돌봄 교육</p>
            <p className="mt-0.5 text-xs text-neutral-500">준비 중이에요</p>
          </div>
        </Link>
      </div>
    </main>
  )
}
