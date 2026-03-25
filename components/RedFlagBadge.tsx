import type { RedFlag } from "../lib/types"

export default function RedFlagBadge({ flag }: { flag: RedFlag }) {
  const borderColor = flag.severity === "critical" ? "border-l-[var(--critical)]" : "border-l-[var(--warning)]"
  const badgeBg = flag.severity === "critical" ? "bg-[var(--critical)]" : "bg-[var(--warning)]"
  const badgeText = "text-black"

  const badgeLabel = flag.severity === "critical" ? "CRITICAL" : "WARNING"

  return (
    <div className={`border border-[var(--border)] ${borderColor} p-3`}>
      <div className="flex items-start gap-3">
        <span className={`font-mono text-[12px] uppercase tracking-widest px-2 py-1 ${badgeBg} ${badgeText}`}>
          {badgeLabel}
        </span>
        <div className="min-w-0">
          <div className="font-sans text-[14px] leading-6">{flag.message}</div>
          <div className="font-sans text-[14px] leading-6 text-[var(--muted)]">
            Fix: <span className="text-[var(--text)] font-mono">{flag.fix}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

