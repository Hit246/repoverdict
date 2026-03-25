import type { CSSProperties } from "react"

function extractHexFromBgClass(verdictColor: string): string {
  // Expected shape: `bg-[#00cc66]`
  const m = verdictColor.match(/#([0-9a-fA-F]{6})/)
  if (m?.[1]) return `#${m[1]}`
  return "#00cc66"
}

export default function ScoreRing({ score, verdictColor }: { score: number; verdictColor: string }) {
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const progress = Math.max(0, Math.min(100, score))
  const dashOffset = circumference * (1 - progress / 100)

  const hex = extractHexFromBgClass(verdictColor)

  const style = {
    ["--start" as any]: `${circumference}`,
    ["--end" as any]: `${dashOffset}`,
    ["--ring" as any]: hex,
  } as CSSProperties

  return (
    <div className="flex items-center justify-center">
      <div className="relative">
        <svg width="140" height="140" viewBox="0 0 140 140" className="block" style={style}>
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="8"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--ring)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset="var(--start)"
            className="animate-ring"
          />
          <style>{`
            @keyframes ringProgress {
              from {
                stroke-dashoffset: var(--start);
              }
              to {
                stroke-dashoffset: var(--end);
              }
            }
            .animate-ring {
              animation: ringProgress 900ms ease-out forwards;
            }
          `}</style>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="font-mono text-[44px] leading-none font-bold">{Math.round(score)}</div>
            <div className="font-mono text-[12px] text-[var(--muted)]">/100</div>
          </div>
        </div>
      </div>
    </div>
  )
}

