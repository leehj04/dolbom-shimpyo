// Supabase Auth 오류 메시지를 어르신/보호자가 이해할 수 있는 한국어 안내로 바꾼다.
export function signUpErrorMessage(message?: string | null): string {
  const m = (message ?? '').toLowerCase()
  if (m.includes('already registered') || m.includes('already been registered')) {
    return '이미 가입된 이메일이에요. 로그인하거나 비밀번호 찾기를 이용해 주세요.'
  }
  if (m.includes('password') && (m.includes('least') || m.includes('weak') || m.includes('short'))) {
    return '비밀번호는 8자 이상으로 입력해 주세요.'
  }
  if (m.includes('invalid') && m.includes('email')) {
    return '이메일 주소를 다시 확인해 주세요.'
  }
  if (m.includes('rate limit') || m.includes('too many') || m.includes('seconds')) {
    return '잠시 후 다시 시도해 주세요. 요청이 너무 많아요.'
  }
  return '가입에 실패했어요. 입력한 내용을 확인하고 다시 시도해 주세요.'
}
