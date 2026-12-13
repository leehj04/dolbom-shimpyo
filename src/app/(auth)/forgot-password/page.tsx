'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  )
}

function Inner() {
  const supabase = createClient()
  const linkError = useSearchParams().get('error') === 'link'
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
    setLoading(false)
    if (err) {
      setError(
        err.status === 429
          ? '요청이 너무 많아요. 잠시 후 다시 시도해주세요.'
          : '메일을 보내지 못했어요. 잠시 후 다시 시도해주세요.'
      )
      return
    }
    setSent(true)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <p className="text-xs tracking-wide text-neutral-400">돌봄쉼표</p>
      <h1 className="mt-1 text-xl font-semibold">비밀번호 찾기</h1>
      <p className="mt-2 text-sm text-neutral-500">
        가입할 때 사용한 이메일을 입력하면 비밀번호를 새로 설정할 수 있는 링크를 보내드려요.
        로그인 아이디는 가입한 이메일 주소예요.
      </p>

      {linkError && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          링크가 만료되었거나 이미 사용됐어요. 다시 요청해주세요.
        </p>
      )}

      {sent ? (
        <p className="mt-6 rounded-xl bg-neutral-100 p-4 text-sm text-neutral-700">
          가입된 이메일이라면 재설정 링크를 보냈어요. 메일함(스팸함 포함)을 확인해주세요.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <input
            required
            type="email"
            placeholder="이메일"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={loading}
            className="rounded-xl bg-neutral-900 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? '보내는 중…' : '재설정 링크 받기'}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-neutral-400">
        <Link href="/login" className="text-neutral-900 underline">
          로그인으로 돌아가기
        </Link>
      </p>
    </main>
  )
}
