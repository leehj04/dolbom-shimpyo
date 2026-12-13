import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatKstDate, formatTimeRange } from '@/lib/datetime'

type Done = {
  id: string
  start_at: string
  duration_hours: number
  total_price: number
  elder_snapshot: { name?: string } | null
  caregiver: { name: string } | null
}

export default async function GuardianHistory() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase
    .from('care_requests')
    .select(
      'id, start_at, duration_hours, total_price, elder_snapshot, caregiver:profiles!care_requests_caregiver_id_fkey(name)'
    )
    .eq('guardian_id', user.id)
    .eq('status', 'completed')
    .order('start_at', { ascending: false })
  const items = (data as unknown as Done[]) ?? []

  const totalHours = items.reduce((s, r) => s + r.duration_hours, 0)

  return (
    <main className="mx-auto min-h-screen max-w-md px-6 py-10">
      <p className="text-xs tracking-wide text-neutral-500">돌봄 기록</p>
      <h1 className="mt-1 text-xl font-semibold">완료한 돌봄</h1>
      <p className="mt-2 text-sm text-neutral-600">
        {items.length === 0 ? '아직 완료된 돌봄이 없어요.' : `지금까지 ${items.length}건 · 총 ${totalHours}시간 이용했어요.`}
      </p>

      <ul className="mt-5 flex flex-col gap-3">
        {items.map((r) => {
          const d = new Date(r.start_at)
          return (
            <li key={r.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <p className="font-semibold">{r.elder_snapshot?.name ?? '어르신'}</p>
              <p className="mt-1 text-sm text-neutral-600">
                {formatKstDate(d)} · {formatTimeRange(r.start_at, r.duration_hours)}
              </p>
              <p className="mt-1 text-sm text-neutral-600">
                {r.caregiver?.name ? `${r.caregiver.name} 요양보호사` : '요양보호사'}
              </p>
              <p className="mt-1 text-sm font-semibold">{r.total_price.toLocaleString()}원</p>
            </li>
          )
        })}
      </ul>

      <Link href="/guardian" className="mt-8 block rounded-xl border-2 border-neutral-300 py-3 text-center font-semibold">
        홈으로
      </Link>
    </main>
  )
}
