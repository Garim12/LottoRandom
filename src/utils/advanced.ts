// Each row is a set of observed zero-based categories. Lotto has six per
// draw, pension has one per position. Only observations before t score t.
export const advanced = [
  { id: 'ensemble', name: '11. 앙상블 학습', description: '로컬 학습 모델과 베이지안 추정, 최근 회차 빈도를 같은 비율로 섞어요.' },
  { id: 'bayes', name: '12. 베이지안 분석', description: '균등한 30회분을 더해 드문 숫자의 추정치가 지나치게 치우치지 않게 해요.' },
  { id: 'monte', name: '13. 몬테카를로', description: '균등한 초기값에 회차별 무작위 가중치를 더한 64가지 상황에서 가장 적게 등장한 후보들을 집계해요. 분산을 위한 실험으로 당첨 가능성을 뜻하지 않아요.' },
  { id: 'recent', name: '14. 최근 회차 가중', description: '최근일수록 크게 반영해요. 10회 전 기록에는 최신 기록의 절반을 반영해요.' },
  { id: 'adaptive', name: '15. 전략 자동 조합', description: '균등·베이지안·최근 빈도의 직전 예측을 비교해 잘 맞은 기준의 비중을 조금씩 늘려요.' },
] as const

type AdvancedId = typeof advanced[number]['id']
const normalize = (values: readonly number[]) => {
  const total = values.reduce((a, b) => a + b, 0)
  return values.map(v => v / total)
}
export function analyzeSeries(rows: number[][], size: number, seed: number) {
  const k = rows[0]!.length
  const uniform = Array<number>(size).fill(1 / size)
  const counts = uniform.map(p => p * 30 * k)
  const recent = uniform.map(p => p * k)
  const scores = [0, 0, 0]
  const decay = 2 ** (-1 / 10)
  let mass = k
  for (const [i, row] of rows.entries()) {
    // Tempered predictive log scores, discounted to avoid winner-take-all.
    if (i >= 20) {
      for (let j = 1; j <= 2; j++) {
        const gain = row.reduce((sum, x) => sum + Math.log(size * (j === 1
          ? counts[x]! / ((i + 30) * k) : (recent[x]! + 1 / size) / (mass + 1))), 0)
        scores[j] = 0.97 * scores[j]! + 0.25 * gain / k
      }
    }
    for (let x = 0; x < size; x++) recent[x]! *= decay
    mass = mass * decay + k
    for (const x of row) { counts[x]!++; recent[x]!++ }
  }
  const bayes = normalize(counts)
  const recency = normalize(recent.map(x => x + 1 / size))
  const shares = normalize(scores.map(Math.exp))
  const adaptive = uniform.map((p, i) => p * shares[0]! + bayes[i]! * shares[1]! + recency[i]! * shares[2]!)
  const sampled = uniform.map(() => 1)
  // Bayesian bootstrap under random observation weights. Count bottom-quartile membership.
  let state=seed|0
  function unit(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return (state+1)/4294967297
  }
  for(let i=0;i<64;i++){
    const mass=uniform.map(v=>v+unit()*1e-8)
    for(const row of rows){
      const weight=-Math.log(unit())
      for(const x of row)mass[x]!+=weight
    }
    const order=mass.map((_,i)=>i).sort((a,b)=>mass[a]!-mass[b]!)
    for(const x of order.slice(0,Math.max(2,Math.ceil(size/4))))sampled[x]!++
  }
  return { bayes, recent: recency, adaptive, monte: normalize(sampled), shares }
}

export function blend(id: AdvancedId, series: ReturnType<typeof analyzeSeries>, learned?: number[]) {
  if (id !== 'ensemble') return series[id]
  if (!learned) throw Error('학습 모델을 준비하지 못했습니다.')
  return normalize(learned).map((v, i) => (v + series.bayes[i]! + series.recent[i]!) / 3)
}
