import type { CategoryScore, Signal } from "../lib/types"

function scoreColor(score: number) {
  if (score >= 81) return "bg-[#00cc66]"
  if (score >= 61) return "bg-[#f5f523]"
  if (score >= 41) return "bg-[#ff8800]"
  return "bg-[#ff3333]"
}

function signalIcon(signal: Signal) {
  return signal.impact === "negative" ? "✗" : "✓"
}

export default function CategoryCard({ category }: { category: CategoryScore }) {
  const color = scoreColor(category.score)
  const signalsToShow = category.signals.slice(0, 4)

  return (
    <div className="border border-[var(--border)] p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="text-[12px] font-mono uppercase tracking-widest text-[var(--muted)]">
          {category.name}
        </div>
        <div className="text-2xl font-mono text-right">{Math.round(category.score)}/100</div>
      </div>

      <div className="mt-3 h-[6px] bg-[var(--border)]">
        <div className={`h-full ${color}`} style={{ width: `${Math.round(category.score)}%` }} />
      </div>

      <div className="mt-4 space-y-2">
        {signalsToShow.map((s) => (
          <div key={s.label} className="flex items-start gap-3">
            <div className="font-mono shrink-0">{signalIcon(s)}</div>
            <div className="text-[14px] leading-6">{s.message}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

