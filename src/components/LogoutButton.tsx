'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LogoutButton() {
  const router = useRouter()
  async function logout() {
    await createClient().auth.signOut()
    router.push('/login')
    router.refresh()
  }
  return (
    <button
      type="button"
      onClick={logout}
      className="absolute right-6 top-10 text-xs text-neutral-400 underline"
    >
      로그아웃
    </button>
  )
}
