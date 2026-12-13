'use client'

import { useEffect } from 'react'

// 대시보드/메일에서 온 비밀번호 재설정 링크는 토큰이 주소 해시(#...)에 붙어 어느 페이지로든 올 수 있다.
// 그런 경우 비밀번호 재설정 화면으로 보낸다.
export default function RecoveryRedirect() {
  useEffect(() => {
    const { hash, pathname } = window.location
    if (hash.includes('type=recovery') && pathname !== '/reset-password') {
      window.location.replace('/reset-password' + hash)
    }
  }, [])
  return null
}
