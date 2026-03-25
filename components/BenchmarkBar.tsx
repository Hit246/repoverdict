import type { BenchmarkLevel } from "../lib/types"

export default function BenchmarkBar({
  benchmarkLevel,
  overallScore,
}: {
  benchmarkLevel: BenchmarkLevel
  overallScore: number
}) {
  const idx = overallScore < 35 ? 0 : benchmarkLevel.level === "Junior" ? 1 : benchmarkLevel.level === "Mid-level" ? 2 : 3

  return (
    <div className="w-full">
      <div className="space-y-3">
        {(
          [
            { key: "Below-bar", label: "Below-bar" },
            { key: "Junior", label: "Junior" },
            { key: "Mid-level", label: "Mid-level" },
            { key: "Senior", label: "Senior" },
          ] as Array<{ key: string; label: string }>
        ).map((l, i) => {
          const active = i === idx
          return (
            <div key={l.key} className="flex items-center gap-4">
              <div className="w-[110px] shrink-0 text-[12px] font-mono uppercase tracking-wider text-[var(--muted)]">
                {l.label}
              </div>
              <div className="relative h-[8px] flex-1 bg-[var(--border)]">
                <div
                  className={
                    active
                      ? "absolute inset-y-0 left-0 bg-[var(--accent)]"
                      : "absolute inset-y-0 left-0 bg-[rgba(255,255,255,0.08)]"
                  }
                  style={{ width: active ? "100%" : "100%" }}
                />
                {active ? (
                  <div
                    className="absolute top-1/2 -translate-y-1/2 right-0 h-[14px] w-[2px] bg-black"
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-2 text-[12px] font-mono text-[var(--muted)]">
        {benchmarkLevel.description}
      </div>
    </div>
  )
}

