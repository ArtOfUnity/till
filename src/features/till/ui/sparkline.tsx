import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

export function Sparkline({
  color,
  height = 56,
  points,
  width = 320,
}: {
  color: string
  height?: number
  points: [number, number][]
  width?: number
}) {
  if (points.length < 2) return null
  let min = Infinity
  let max = -Infinity
  for (const [, p] of points) {
    if (p < min) min = p
    if (p > max) max = p
  }
  const t0 = points[0][0]
  const t1 = points[points.length - 1][0]
  const span = max - min || 1
  const xy = points.map(([t, p]) => [((t - t0) / (t1 - t0 || 1)) * width, height - 4 - ((p - min) / span) * (height - 8)])
  const line = xy.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  return (
    <Svg height={height} preserveAspectRatio="none" viewBox={`0 0 ${width} ${height}`} width="100%">
      <Defs>
        <LinearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.25} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#spark)" />
      <Path d={line} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={2} />
    </Svg>
  )
}
