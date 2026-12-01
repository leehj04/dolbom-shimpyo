// ZBI-12 점수 해석 문구 (프로토타입 기준 구간). 임상 진단이 아닌 안내용 문구입니다.
export function zbiInterpretation(score: number): { title: string; body: string } {
  if (score <= 10) return { title: '부담이 낮은 편입니다', body: '지금의 균형을 유지하고 계세요. 다음 달에 다시 점검해주세요.' }
  if (score <= 20)
    return { title: '가벼운 부담이 쌓이고 있어요', body: '짧은 휴식이 효과가 큰 시기예요. 이번 주 2시간을 비워 보세요.' }
  if (score <= 30)
    return { title: '부담이 뚜렷해요', body: '혼자 감당하는 구간에 들어섰어요. 정기적인 대체돌봄을 권해드려요.' }
  return { title: '부담이 높아요', body: '가까운 치매안심센터의 가족 상담을 함께 이용해보세요.' }
}
