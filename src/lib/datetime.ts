// 모든 시간 표시는 한국 시간(KST) 기준. 서버(UTC)에서 렌더링해도 같은 값이 나오도록 timeZone을 고정한다.
const TZ = 'Asia/Seoul'

export function kstHour(date: Date | string): number {
  const d = typeof date === 'string' ? new Date(date) : date
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d)) % 24
}

export function kstDateString(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('sv-SE', { timeZone: TZ }) // YYYY-MM-DD
}

export function formatKstDate(
  date: Date | string,
  opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' }
): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('ko-KR', { timeZone: TZ, ...opts })
}

export function formatKstShort(date: Date | string): string {
  // 예: 12/14
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('ko-KR', { timeZone: TZ, month: 'numeric', day: 'numeric' }).replace(/\.\s*/g, '/').replace(/\/$/, '')
}

export function formatKstDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleString('ko-KR', { timeZone: TZ })
}

/** 예: "10:00–12:00" */
export function formatTimeRange(startIso: string, durationHours: number): string {
  const h = kstHour(startIso)
  return `${h}:00–${h + durationHours}:00`
}

/** 날짜(YYYY-MM-DD)와 시(0-23)로 KST 기준 시각의 ISO 문자열을 만든다 */
export function kstToIso(dateStr: string, hour: number): string {
  return new Date(`${dateStr}T${String(hour).padStart(2, '0')}:00:00+09:00`).toISOString()
}
