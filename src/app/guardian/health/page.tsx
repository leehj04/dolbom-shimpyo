import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { zbiInterpretation } from '@/lib/zbi'

const REASON_LABEL: Record<string, string> = {
  self_check_zbi12: '돌봄 부담 자가점검',
  education_complete: '교육 이수',
  support_group: '가족 모임 참여',
  health_checkup: '건강검진',
  redeem: '포인트 사용',
}

export default async function HealthPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: responses }, { data: ledger }, { data: gp }] = await Promise.all([
    supabase
      .from('assessment_responses')
      .select('id, total_score, submitted_at')
      .eq('form_type', 'zbi12')
      .order('submitted_at', { ascending: true }),
    supabase
      .from('point_ledger')
      .select('id, amount, reason, created_at')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('guardian_profiles').select('points').eq('profile_id', user.id).single(),
  ])

  const history = responses ?? []
  const recent = history.slice(-6)
  const latest = history[history.length - 1]
  const first = history[0]

  return (
    <main className="mx-auto min-h-screen max-w-sm px-6 py-10">
      <p className="text-xs tracking-wide text-neutral-400">내 건강</p>
      <h1 className="mt-1 text-xl font-semibold">
        돌봄 부담,
        <br />
        어떻게 변하고 있을까요
      </h1>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-start justify-between">
          <div>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
              ZBI-12 · 0–48점
            </span>
            <p className="mt-2 text-sm font-semibold">돌봄 부담 정도</p>
          </div>
          <p className="text-3xl font-semibold">{latest ? latest.total_score : '–'}</p>
        </div>

        {recent.length > 0 ? (
          <>
            <div className="mt-5 flex h-28 items-end gap-2">
              {recent.map((r) => {
                const d = new Date(r.submitted_at)
                return (
                  <div key={r.id} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[11px] text-neutral-500">{r.total_score}</span>
                    <div
                      className="w-full rounded-t bg-neutral-800"
                      style={{ height: `${Math.max(4, (r.total_score / 48) * 80)}px` }}
                    />
                    <span className="text-[10px] text-neutral-400">
                      {d.getMonth() + 1}/{d.getDate()}
                    </span>
                  </div>
                )
              })}
            </div>
            {latest && (
              <p className="mt-4 text-sm text-neutral-600">{zbiInterpretation(latest.total_score).title}</p>
            )}
            {history.length > 1 && first && latest && (
              <p className="mt-1 text-xs text-neutral-400">
                첫 점검({first.total_score}점) 대비{' '}
                {latest.total_score === first.total_score
                  ? '변화 없음'
                  : latest.total_score < first.total_score
                    ? `${first.total_score - latest.total_score}점 낮아졌어요`
                    : `${latest.total_score - first.total_score}점 높아졌어요`}
              </p>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-neutral-500">아직 점검 기록이 없어요. 첫 점검을 해보세요.</p>
        )}

        <Link
          href="/guardian/self-check"
          className="mt-5 block rounded-xl bg-neutral-900 py-2.5 text-center text-sm font-semibold text-white"
        >
          {history.length ? '이번 달 점검하기' : '첫 점검 시작하기'}
        </Link>
      </section>

      <section className="mt-6">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-semibold text-neutral-700">내 포인트</p>
          <p className="text-lg font-semibold">{(gp?.points ?? 0).toLocaleString()}점</p>
        </div>
        <p className="mt-1 text-xs text-neutral-400">
          포인트는 돌봄 이용이 아니라 나를 돌보는 활동(자가점검·교육 등)에만 적립돼요.
        </p>
        {ledger && ledger.length > 0 ? (
          <div className="mt-3 flex flex-col divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
            {ledger.map((l) => (
              <div key={l.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p>{REASON_LABEL[l.reason] ?? l.reason}</p>
                  <p className="text-[11px] text-neutral-400">
                    {new Date(l.created_at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
                  </p>
                </div>
                <span className={l.amount >= 0 ? 'text-emerald-700' : 'text-neutral-500'}>
                  {l.amount >= 0 ? '+' : ''}
                  {l.amount}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-neutral-300 bg-white p-4 text-center text-xs text-neutral-400">
            아직 적립 내역이 없어요.
          </p>
        )}
      </section>

      <Link href="/guardian" className="mt-8 block text-center text-sm text-neutral-400 underline">
        홈으로
      </Link>
    </main>
  )
}
