import { CARE_LEVELS } from '@/lib/assessment'

// 돌봄 난이도 1~3단계가 무엇인지 작게 보여주는 안내 (단계가 나오는 화면에 공통으로 사용)
export default function LevelGuide({ showPrice = false, className = '' }: { showPrice?: boolean; className?: string }) {
  return (
    <div className={`text-[11px] leading-relaxed text-neutral-400 ${className}`}>
      <p className="mb-0.5 text-neutral-500">돌봄 난이도는 어르신 상태 평가 점수로 정해져요</p>
      {CARE_LEVELS.map((l) => (
        <p key={l.level}>
          {l.level}단계 {l.name} · {l.range}
          {showPrice ? ` · 시간당 ${l.rate.toLocaleString()}원` : ''}
        </p>
      ))}
    </div>
  )
}
