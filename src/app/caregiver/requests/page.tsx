'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import LevelGuide from '@/components/LevelGuide'
import { formatKstDate, formatTimeRange } from '@/lib/datetime'

type CareRequest = {
  id: string
  elder_id: string
  start_at: string
  duration_hours: number
  needs: string[]
  level_at_request: number
  total_price: number
  status: string
  elder_snapshot: { name: string; gender: 'm' | 'f' | null; age: number | null; note: string } | null
}

const GENDER_LABEL: Record<string, string> = { m: '남성', f: '여성' }

export default function CaregiverRequestsPage() {
  const supabase = createClient()
  const [requests, setRequests] = useState<CareRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{ id: string; kind: 'reject' | 'complete' } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function load() {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }

    const { data, error: fetchError } = await supabase
      .from('care_requests')
      .select('id, elder_id, start_at, duration_hours, needs, level_at_request, total_price, status, elder_snapshot')
      .eq('caregiver_id', user.id)
      .order('created_at', { ascending: false })

    if (fetchError) setError(fetchError.message)
    setRequests((data as unknown as CareRequest[]) ?? [])
    setLoading(false)
  }

  async function respond(req: CareRequest, accept: boolean) {
    setConfirming(null)
    setActingId(req.id)
    setError(null)
    // 상태 변경과 돌봄카드 접근권한 발급은 DB 함수가 한 번에 처리합니다.
    const { error: rpcError } = await supabase.rpc('respond_to_request', {
      p_request_id: req.id,
      p_accept: accept,
    })
    if (rpcError) setError(rpcError.message)
    await load()
    setActingId(null)
  }

  async function complete(req: CareRequest) {
    setConfirming(null)
    setActingId(req.id)
    setError(null)
    const { error: rpcError } = await supabase.rpc('complete_request', { p_request_id: req.id })
    if (rpcError) setError(rpcError.message)
    await load()
    setActingId(null)
  }

  const pending = requests.filter((r) => r.status === 'matching')
  const others = requests.filter((r) => r.status !== 'matching')

  return (
    <main className="mx-auto min-h-screen max-w-md px-6 py-10">
      <p className="text-xs tracking-wide text-neutral-500">요청 확인</p>
      <h1 className="mt-1 text-xl font-semibold">나에게 온 돌봄 요청</h1>
      <LevelGuide className="mt-2" />

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">불러오는 중…</p>
      ) : requests.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-neutral-300 bg-white p-5 text-center text-sm text-neutral-600">
          아직 도착한 요청이 없어요.
          <br />
          가용 시간을 등록해두면 보호자가 찾아올 수 있어요.
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-3">
          {[...pending, ...others].map((req) => {
            const start = new Date(req.start_at)
            const snap = req.elder_snapshot
            return (
              <div key={req.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {snap?.name ?? '어르신'}
                    {snap?.gender && ` · ${GENDER_LABEL[snap.gender]}`}
                    {snap?.age !== null && snap?.age !== undefined && ` · ${snap.age}세`}
                  </span>
                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                    {req.level_at_request}단계
                  </span>
                </div>
                <p className="mt-1 text-sm text-neutral-600">
                  {formatKstDate(start)}{' '}
                  {formatTimeRange(req.start_at, req.duration_hours)} · {req.duration_hours}시간
                </p>
                <p className="mt-1 font-mono text-sm">{req.total_price.toLocaleString()}원</p>

                {req.needs?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {req.needs.map((n) => (
                      <span key={n} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                        {n}
                      </span>
                    ))}
                  </div>
                )}

                {snap?.note && <p className="mt-2 text-xs text-neutral-600">“{snap.note}”</p>}

                {confirming?.id === req.id ? (
                  <div className="mt-3 rounded-xl bg-neutral-100 p-4">
                    <p className="text-base font-semibold text-neutral-900">
                      {confirming.kind === 'reject'
                        ? '이 요청을 거절할까요?'
                        : '돌봄을 마치셨나요? 완료하면 돌봄 프로필 카드를 더 볼 수 없어요.'}
                    </p>
                    <div className="mt-3 flex flex-col-reverse gap-2">
                      <button
                        onClick={() => setConfirming(null)}
                        className="rounded-xl border-2 border-neutral-300 bg-white py-3 text-base font-semibold text-neutral-700"
                      >
                        아니요
                      </button>
                      <button
                        onClick={() => (confirming.kind === 'reject' ? respond(req, false) : complete(req))}
                        disabled={actingId === req.id}
                        className="rounded-xl bg-neutral-900 py-3 text-base font-semibold text-white disabled:opacity-50"
                      >
                        {confirming.kind === 'reject' ? '네, 거절할게요' : '네, 완료했어요'}
                      </button>
                    </div>
                  </div>
                ) : req.status === 'matching' ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => respond(req, true)}
                      disabled={actingId === req.id}
                      className="rounded-xl bg-neutral-900 py-3.5 text-lg font-semibold text-white disabled:opacity-50"
                    >
                      수락
                    </button>
                    <button
                      onClick={() => setConfirming({ id: req.id, kind: 'reject' })}
                      disabled={actingId === req.id}
                      className="rounded-xl border-2 border-neutral-300 py-3.5 text-lg font-semibold text-neutral-700 disabled:opacity-50"
                    >
                      거절
                    </button>
                  </div>
                ) : req.status === 'matched' ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <Link
                      href={`/caregiver/requests/${req.id}/care-card`}
                      className="block rounded-xl bg-neutral-900 py-3.5 text-center text-lg font-semibold text-white"
                    >
                      돌봄 프로필 카드 보기
                    </Link>
                    {start.getTime() <= Date.now() && (
                      <button
                        onClick={() => setConfirming({ id: req.id, kind: 'complete' })}
                        disabled={actingId === req.id}
                        className="rounded-xl border-2 border-neutral-300 py-3.5 text-lg font-semibold text-neutral-700 disabled:opacity-50"
                      >
                        돌봄 완료
                      </button>
                    )}
                  </div>
                ) : req.status === 'completed' ? (
                  <p className="mt-3 text-xs text-emerald-700">돌봄 완료</p>
                ) : (
                  <p className="mt-3 text-xs text-neutral-500">
                    {req.status === 'cancelled' ? '거절/취소됨' : '진행 중'}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </main>
  )
}
