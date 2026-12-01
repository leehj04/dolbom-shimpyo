'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { zbiInterpretation } from '@/lib/zbi'

type Item = { item_order: number; item_text: string; max_score: number }
type Result = { total: number; awarded: number; previous: number | null }

const LABELS = ['전혀 아니다', '', '', '', '거의 항상 그렇다']

export default function SelfCheckPage() {
  const supabase = createClient()
  const [items, setItems] = useState<Item[]>([])
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    async function load() {
      const { data, error: e } = await supabase
        .from('assessment_forms')
        .select('item_order, item_text, max_score')
        .eq('form_type', 'zbi12')
        .order('item_order')
      if (e) setError(e.message)
      setItems((data as Item[]) ?? [])
      setLoading(false)
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const remaining = items.length - Object.keys(answers).length

  async function submit() {
    if (remaining > 0) {
      setError(`${remaining}개 문항이 남았어요. 모두 답해주세요.`)
      return
    }
    setSubmitting(true)
    setError(null)
    const payload = items.map((it) => answers[it.item_order])
    const { data, error: rpcError } = await supabase.rpc('submit_self_check', {
      p_form_type: 'zbi12',
      p_answers: payload,
    })
    if (rpcError || !data?.[0]) {
      setError(rpcError?.message ?? '제출에 실패했어요. 잠시 후 다시 시도해주세요.')
      setSubmitting(false)
      return
    }
    const row = data[0]
    setResult({ total: row.total_score, awarded: row.points_awarded, previous: row.previous_score })
    setSubmitting(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (result) {
    const interp = zbiInterpretation(result.total)
    const diff = result.previous !== null ? result.total - result.previous : null
    return (
      <main className="mx-auto min-h-screen max-w-sm px-6 py-10">
        <p className="text-xs tracking-wide text-neutral-400">돌봄 부담 점검 · ZBI-12</p>
        <h1 className="mt-1 text-xl font-semibold">점검을 마쳤어요</h1>

        <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="text-xs text-neutral-400">이번 점검</p>
          <p className="mt-1 text-3xl font-semibold">
            {result.total} <span className="text-base font-normal text-neutral-400">/ 48</span>
          </p>
          <p className="mt-3 text-sm font-semibold">{interp.title}</p>
          <p className="mt-1 text-sm text-neutral-500">{interp.body}</p>
          {diff !== null && (
            <p className="mt-3 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
              지난 점검 {result.previous}점 대비{' '}
              {diff === 0 ? '변화 없음' : diff < 0 ? `${Math.abs(diff)}점 낮아졌어요` : `${diff}점 높아졌어요`}
            </p>
          )}
        </div>

        {result.awarded > 0 ? (
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            자가점검 포인트 {result.awarded}점이 적립됐어요.
          </p>
        ) : (
          <p className="mt-3 text-xs text-neutral-400">포인트는 한 달에 한 번 적립돼요.</p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <Link
            href="/guardian/health"
            className="rounded-xl bg-neutral-900 py-3 text-center text-sm font-semibold text-white"
          >
            변화 추이 보기
          </Link>
          <Link
            href="/guardian"
            className="rounded-xl border border-neutral-200 py-3 text-center text-sm text-neutral-600"
          >
            홈으로
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto min-h-screen max-w-sm px-6 py-10">
      <p className="text-xs tracking-wide text-neutral-400">돌봄 부담 점검 · ZBI-12</p>
      <h1 className="mt-1 text-xl font-semibold">지난 한 달, 어떠셨어요?</h1>
      <p className="mt-2 text-sm text-neutral-500">
        {items.length || 12}문항입니다. 정답은 없고, 기록은 본인만 볼 수 있어요.
      </p>

      {loading ? (
        <p className="mt-8 text-sm text-neutral-400">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="mt-8 text-sm text-red-600">{error ?? '문항을 불러오지 못했어요.'}</p>
      ) : (
        <>
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-4">
            {items.map((it, idx) => (
              <div key={it.item_order} className={idx ? 'mt-5 border-t border-neutral-100 pt-5' : ''}>
                <p className="text-sm">
                  {it.item_order}. {it.item_text}
                </p>
                <div className="mt-3 flex gap-2">
                  {[0, 1, 2, 3, 4].map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={answers[it.item_order] === v}
                      aria-label={`문항 ${it.item_order} ${v}점`}
                      onClick={() => setAnswers((a) => ({ ...a, [it.item_order]: v }))}
                      className={`h-10 flex-1 rounded-lg border text-sm transition ${
                        answers[it.item_order] === v
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-white text-neutral-600'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="mt-5 flex justify-between text-[11px] text-neutral-400">
              <span>0 = {LABELS[0]}</span>
              <span>4 = {LABELS[4]}</span>
            </p>
          </div>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

          <button
            onClick={submit}
            disabled={submitting}
            className="mt-4 w-full rounded-xl bg-neutral-900 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting ? '제출 중…' : remaining > 0 ? `점검 마치기 (${remaining}문항 남음)` : '점검 마치기'}
          </button>
          <p className="mt-3 text-xs text-neutral-400">
            점수는 개인 식별 정보와 분리해 보관하고, 변화 추이만 시범사업 성과 분석에 사용합니다.
          </p>
        </>
      )}
    </main>
  )
}
