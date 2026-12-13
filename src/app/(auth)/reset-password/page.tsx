'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ResetPasswordPage() {
  const router = useRouter()
  const supabase = createClient()
  const [ready, setReady] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function init() {
      // 메일 링크의 해시(#access_token=...&refresh_token=...)로 온 경우 세션을 직접 만든다.
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const access_token = params.get('access_token')
      const refresh_token = params.get('refresh_token')
      if (access_token && refresh_token) {
        await supabase.auth.setSession({ access_token, refresh_token })
        window.history.replaceState(null, '', window.location.pathname)
      }
      const { data } = await supabase.auth.getUser()
      setReady(!!data.user)
    }
    init()
  }, [supabase])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('비밀번호는 8자 이상이어야 해요.')
    if (password !== confirm) return setError('비밀번호가 서로 달라요.')
    setLoading(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    if (err) {
      setError(
        err.message.toLowerCase().includes('different')
          ? '이전과 다른 비밀번호를 입력해주세요.'
          : '비밀번호를 바꾸지 못했어요. 링크를 다시 받아주세요.'
      )
      setLoading(false)
      return
    }
    await supabase.auth.signOut()
    router.push('/login?reset=1')
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <p className="text-xs tracking-wide text-neutral-500">돌봄쉼표</p>
      <h1 className="mt-1 text-xl font-semibold">새 비밀번호 설정</h1>

      {ready === false ? (
        <div className="mt-6 text-sm text-neutral-600">
          <p>링크가 만료되었거나 유효하지 않아요.</p>
          <Link href="/forgot-password" className="mt-3 inline-block text-neutral-900 underline">
            재설정 링크 다시 받기
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <input
            required
            type="password"
            placeholder="새 비밀번호 (8자 이상)"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            required
            type="password"
            placeholder="새 비밀번호 확인"
            className="input"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={loading || ready === null}
            className="rounded-xl bg-neutral-900 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading ? '변경 중…' : '비밀번호 변경'}
          </button>
        </form>
      )}
    </main>
  )
}
