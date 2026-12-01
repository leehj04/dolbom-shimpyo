import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

type Done = {
  id: string
  start_at: string
  duration_hours: number
  total_price: number
  elder_snapshot: { name: string } | null
}

export default async function SettlementsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: done }, { data: payouts }] = await Promise.all([
    supabase
      .from('care_requests')
      .select('id, start_at, duration_hours, total_price, elder_snapshot')
      .eq('caregiver_id', user.id)
      .eq('status', 'completed')
      .order('start_at', { ascending: false }),
    supabase.from('payouts').select('amount, status').eq('caregiver_id', user.id),
  ])

  const visits = (done as unknown as Done[]) ?? []
  const totalEarned = visits.reduce((sum, v) => sum + v.total_price, 0)
  const totalHours = visits.reduce((sum, v) => sum + v.duration_hours, 0)
  const settled = (payouts ?? []).filter((p) => p.status === 'settled').reduce((s, p) => s + p.amount, 0)
  const waiting = Math.max(0, totalEarned - settled)

  return (
    <main className="mx-auto min-h-screen max-w-sm px-6 py-10">
      <p className="text-xs tracking-wide text-neutral-400">정산 내역</p>
      <h1 className="mt-1 text-xl font-semibold">완료한 돌봄과 정산</h1>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs text-neutral-400">정산 예정 금액</p>
          <p className="text-2xl font-semibold">{waiting.toLocaleString()}원</p>
        </div>
        <div className="mt-3 flex justify-between border-t border-neutral-100 pt-3 text-xs text-neutral-500">
          <span>
            완료 {visits.length}건 · {totalHours}시간
          </span>
          <span>정산 완료 {settled.toLocaleString()}원</span>
        </div>
        <p className="mt-3 text-xs text-neutral-400">
          플랫폼은 수수료를 받지 않아요. 보호자가 결제한 금액이 전액 정산됩니다.
        </p>
      </section>

      <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
        결제·정산 기능은 결제대행사(PG) 연동 후 열려요. 지금은 완료한 돌봄 기록과 정산 예정 금액만 확인할 수 있어요.
      </p>

      <section className="mt-6">
        <p className="text-sm font-semibold text-neutral-700">완료한 돌봄</p>
        {visits.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-5 text-center text-sm text-neutral-500">
            아직 완료한 돌봄이 없어요.
          </p>
        ) : (
          <div className="mt-3 flex flex-col divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
            {visits.map((v) => {
              const d = new Date(v.start_at)
              return (
                <div key={v.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <p>{v.elder_snapshot?.name ?? '어르신'}</p>
                    <p className="text-[11px] text-neutral-400">
                      {d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })} · {v.duration_hours}시간
                    </p>
                  </div>
                  <span className="font-mono">{v.total_price.toLocaleString()}원</span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <Link href="/caregiver" className="mt-8 block text-center text-sm text-neutral-400 underline">
        홈으로
      </Link>
    </main>
  )
}
