'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatKstDate, formatTimeRange } from '@/lib/datetime'

type Req = {
  id: string
  start_at: string
  duration_hours: number
  total_price: number
  status: 'matching' | 'matched' | 'in_progress'
  elder_snapshot: { name: string } | null
  caregiver: { name: string } | null
}

const STATUS_LABEL: Record<Req['status'], { text: string; cls: string }> = {
  matching: { text: '수락 대기 중', cls: 'bg-amber-50 text-amber-700' },
  matched: { text: '매칭 확정', cls: 'bg-emerald-50 text-emerald-700' },
  in_progress: { text: '진행 중', cls: 'bg-sky-50 text-sky-700' },
}

export default function UpcomingRequests() {
  const supabase = createClient()
  const [reqs, setReqs] = useState<Req[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actingId, setActingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  async function load() {
    const { data, error: e } = await supabase
      .from('care_requests')
      .select(
        'id, start_at, duration_hours, total_price, status, elder_snapshot, caregiver:profiles!care_requests_caregiver_id_fkey(name)'
      )
      .in('status', ['matching', 'matched', 'in_progress'])
      .order('start_at', { ascending: true })
    if (e) setError(e.message)
    setReqs((data as unknown as Req[]) ?? [])
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function cancel(id: string) {
    setConfirmingId(null)
    setActingId(id)
    setError(null)
    const { error: e } = await supabase.rpc('cancel_request', { p_request_id: id })
    if (e) setError(e.message)
    await load()
    setActingId(null)
  }

  if (reqs === null || reqs.length === 0) {
    return error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null
  }

  return (
    <div className="mt-6">
      <p className="mb-3 text-sm font-semibold text-neutral-700">신청한 돌봄</p>
      <div className="flex flex-col gap-2">
        {reqs.map((r) => {
          const start = new Date(r.start_at)
          const st = STATUS_LABEL[r.status]
          const canCancel = r.status !== 'in_progress' && start.getTime() > Date.now()
          return (
            <div key={r.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{r.elder_snapshot?.name ?? '어르신'}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.text}</span>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                {formatKstDate(start, { month: 'long', day: 'numeric', weekday: 'short' })}{' '}
                {formatTimeRange(r.start_at, r.duration_hours)}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                {r.caregiver?.name ? `${r.caregiver.name} 요양보호사 · ` : ''}
                {r.total_price.toLocaleString()}원
              </p>
              {canCancel &&
                (confirmingId === r.id ? (
                  <div className="mt-3 rounded-xl bg-red-50 p-4">
                    <p className="text-base font-semibold text-red-800">이 돌봄 신청을 취소할까요?</p>
                    <div className="mt-3 flex flex-col-reverse gap-2">
                      <button
                        onClick={() => setConfirmingId(null)}
                        className="rounded-xl border-2 border-neutral-300 bg-white py-3 text-base font-semibold text-neutral-700"
                      >
                        아니요
                      </button>
                      <button
                        onClick={() => cancel(r.id)}
                        disabled={actingId === r.id}
                        className="rounded-xl bg-red-600 py-3 text-base font-semibold text-white disabled:opacity-50"
                      >
                        {actingId === r.id ? '취소 중…' : '네, 취소할게요'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingId(r.id)}
                    className="mt-3 w-full rounded-xl border-2 border-neutral-300 py-3 text-base font-semibold text-neutral-700"
                  >
                    신청 취소
                  </button>
                ))}
            </div>
          )
        })}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
