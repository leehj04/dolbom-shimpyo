'use client'

import LogoutButton from '@/components/LogoutButton'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import LevelGuide from '@/components/LevelGuide'

type Row = {
  profile_id: string
  status: 'pending' | 'approved' | 'suspended'
  career_years: number | null
  dementia_cert: boolean
  max_care_level: number | null
  service_areas: string[] | null
  profiles: { name: string; phone: string | null } | null
}

const STATUS: Record<Row['status'], { text: string; cls: string }> = {
  pending: { text: '승인 대기', cls: 'bg-amber-50 text-amber-700' },
  approved: { text: '승인됨', cls: 'bg-emerald-50 text-emerald-700' },
  suspended: { text: '정지', cls: 'bg-neutral-100 text-neutral-500' },
}

export default function AdminPage() {
  const supabase = createClient()
  const [rows, setRows] = useState<Row[]>([])
  const [levels, setLevels] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actingId, setActingId] = useState<string | null>(null)

  async function load() {
    const { data, error: e } = await supabase
      .from('caregiver_profiles')
      .select('profile_id, status, career_years, dementia_cert, max_care_level, service_areas, profiles(name, phone)')
    if (e) setError(e.message)
    const list = (data as unknown as Row[]) ?? []
    const order = { pending: 0, approved: 1, suspended: 2 }
    list.sort((a, b) => order[a.status] - order[b.status])
    setRows(list)
    setLevels((prev) => {
      const next = { ...prev }
      list.forEach((r) => {
        if (next[r.profile_id] === undefined) next[r.profile_id] = r.max_care_level ?? 1
      })
      return next
    })
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function update(id: string, status: Row['status']) {
    setActingId(id)
    setError(null)
    const patch: { status: Row['status']; max_care_level?: number } = { status }
    if (status === 'approved') patch.max_care_level = levels[id] ?? 1
    const { error: e } = await supabase.from('caregiver_profiles').update(patch).eq('profile_id', id)
    if (e) setError(e.message)
    await load()
    setActingId(null)
  }

  async function logout() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return (
    <main className="relative mx-auto min-h-screen max-w-sm px-6 py-10">
      <LogoutButton />
      <div className="flex items-center justify-between">
        <p className="text-xs tracking-wide text-neutral-400">관리자</p>
        <button onClick={logout} className="text-xs text-neutral-400 underline">
          로그아웃
        </button>
      </div>
      <h1 className="mt-1 text-xl font-semibold">요양보호사 승인</h1>
      <p className="mt-2 text-sm text-neutral-500">
        자격·교육 이수를 확인한 뒤 승인하세요. 승인할 때 맡을 수 있는 최대 돌봄 단계를 함께 정합니다.
      </p>
      <LevelGuide className="mt-2" />

      {loading ? (
        <p className="mt-8 text-sm text-neutral-400">불러오는 중…</p>
      ) : rows.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-neutral-300 bg-white p-5 text-center text-sm text-neutral-500">
          아직 가입한 요양보호사가 없어요.
        </p>
      ) : (
        <div className="mt-5 flex flex-col gap-3">
          {rows.map((r) => {
            const st = STATUS[r.status]
            return (
              <div key={r.profile_id} className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{r.profiles?.name ?? '이름 미상'}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {r.profiles?.phone ?? '연락처 없음'} · 경력 {r.career_years ?? 0}년 · 치매전문교육{' '}
                  {r.dementia_cert ? '이수' : '미이수'}
                </p>
                <p className="mt-0.5 text-xs text-neutral-400">{r.service_areas?.join(', ') || '활동 지역 미입력'}</p>

                <div className="mt-3 flex items-center gap-2">
                  <label className="text-xs text-neutral-500" htmlFor={`lv-${r.profile_id}`}>
                    최대 돌봄 단계
                  </label>
                  <select
                    id={`lv-${r.profile_id}`}
                    className="input !w-auto !py-1.5 text-sm"
                    value={levels[r.profile_id] ?? 1}
                    onChange={(e) => setLevels((l) => ({ ...l, [r.profile_id]: Number(e.target.value) }))}
                  >
                    {[1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        {n}단계
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1 text-[11px] text-neutral-400">
                  이 단계까지의 어르신을 맡을 수 있어요 (예: 2단계 → 1·2단계 어르신)
                </p>

                <div className="mt-3 flex gap-2">
                  {r.status !== 'approved' && (
                    <button
                      onClick={() => update(r.profile_id, 'approved')}
                      disabled={actingId === r.profile_id}
                      className="flex-1 rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      승인
                    </button>
                  )}
                  {r.status === 'approved' && (
                    <button
                      onClick={() => update(r.profile_id, 'approved')}
                      disabled={actingId === r.profile_id}
                      className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm text-neutral-600 disabled:opacity-50"
                    >
                      단계 변경 저장
                    </button>
                  )}
                  {r.status !== 'suspended' && (
                    <button
                      onClick={() => update(r.profile_id, 'suspended')}
                      disabled={actingId === r.profile_id}
                      className="flex-1 rounded-xl border border-neutral-200 py-2.5 text-sm text-neutral-600 disabled:opacity-50"
                    >
                      정지
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </main>
  )
}
