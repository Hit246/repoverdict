import type { AnalysisResult, CategoryScore } from "../../../lib/types"
import ScoreRing from "../../../components/ScoreRing"
import CategoryCard from "../../../components/CategoryCard"
import RedFlagBadge from "../../../components/RedFlagBadge"
import BenchmarkBar from "../../../components/BenchmarkBar"
import Link from "next/link"

function base64UrlDecode(input: string) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4)
  return Buffer.from(padded, "base64").toString("utf-8")
}

function extractOwnerRepo(repoUrl: string) {
  try {
    const u = new URL(repoUrl)
    const parts = u.pathname.split("/").filter(Boolean)
    if (parts.length >= 2) return { owner: parts[0], repo: parts[1] }
  } catch {
    // ignore
  }
  return { owner: "", repo: "" }
}

function getApiBaseUrl() {
  // 1. Explicit production URL (most reliable)
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL
  // 2. Vercel auto-inject fallback
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  // 3. Local dev
  return "http://localhost:3000"
}

function mapError(status: number | undefined) {
  if (status === 400) return "That doesn't look like a GitHub repository URL."
  if (status === 404)
    return "Repository not found or is private. Only public repos supported."
  if (status === 429) return "You've hit the limit of 5 analyses per hour. Try again later."
  return "GitHub's API is unreachable. Try again in a moment."
}

export default async function ResultPage({ params }: { params: { id: string } }) {
  const repoUrl = base64UrlDecode(params.id)
  const apiUrl = `${getApiBaseUrl()}/api/analyze`

  const resp = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repoUrl }),
    cache: "no-store",
  })

  const payload = await resp.json().catch(() => ({}))

  if (!resp.ok) {
    const message = mapError(resp.status)
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <main className="w-full max-w-[800px]">
          <div className="border border-[var(--border)] p-6">
            <div className="font-mono text-[12px] tracking-[0.3em] text-[var(--muted)]">REPOVERDICT</div>
            <div className="mt-6 font-mono text-[20px] text-[var(--accent)]">ERROR</div>
            <div className="mt-4 font-sans text-[16px] text-[var(--text)] leading-7">{message}</div>
            <div className="mt-6">
              <Link href="/" className="inline-block px-4 py-3 bg-[var(--accent)] text-black font-mono font-bold tracking-widest rounded-none">
                ANALYZE ANOTHER REPO →
              </Link>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const result = payload as AnalysisResult
  const { owner, repo } = extractOwnerRepo(repoUrl)
  const githubDisplay = owner && repo ? `github.com/${owner}/${repo}` : "github.com"
  const githubLink = owner && repo ? `https://github.com/${owner}/${repo}` : undefined

  const allSignals = result.categories.flatMap((c: CategoryScore) =>
    c.signals.map((s) => ({
      ...s,
      _category: c.name,
    })),
  )

  const verdictUpper = result.verdict.toUpperCase()

  return (
    <div className="min-h-screen flex flex-col items-center px-6">
      <main className="w-full max-w-[800px] py-10">
        <section className="border-b border-[var(--border)] pb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono text-[36px] font-bold text-[var(--accent)] leading-tight">
                {result.repoName || "RepoVerdict"}
              </div>
              <div className="mt-2 font-mono text-[14px] text-[var(--muted)]">
                {githubLink ? (
                  <Link href={githubLink} className="underline decoration-[var(--border)] hover:decoration-[var(--accent)]">
                    {githubDisplay}
                  </Link>
                ) : (
                  <span>{githubDisplay}</span>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="font-mono text-[13px] text-[var(--muted)]">ANALYZED</div>
              <div className="font-mono text-[13px] text-[var(--muted)]">
                {result.analyzedAt ? new Date(result.analyzedAt).toLocaleString() : ""}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6">
          <div className={`w-full border border-[var(--border)] ${result.verdictColor} px-6 py-6`}>
            <div className="font-mono text-[32px] font-bold text-center text-black">
              {verdictUpper} &nbsp; — &nbsp; {result.overallScore}/100
            </div>
          </div>
        </section>

        <section className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <ScoreRing score={result.overallScore} verdictColor={result.verdictColor} />
          <BenchmarkBar benchmarkLevel={result.benchmarkLevel} overallScore={result.overallScore} />
        </section>

        <section className="mt-6 border border-[var(--border)] border-l-4 border-[var(--accent)] pl-4 pr-4 py-4">
          <div className="font-mono text-[12px] uppercase tracking-widest text-[var(--muted)]">
            HIRING MANAGER ASSESSMENT
          </div>
          <div className="mt-3 font-sans text-[16px] leading-[1.7]">
            {result.aiNarrative}
          </div>
        </section>

        {result.redFlags.length > 0 ? (
          <section className="mt-6">
          <div className="font-mono text-sm text-[var(--critical)] uppercase tracking-wider">
              ⚠ RED FLAGS
            </div>
            <div className="mt-4 space-y-3">
              {result.redFlags.map((flag, idx) => (
                <RedFlagBadge key={`${flag.severity}-${idx}`} flag={flag} />
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.categories.map((category) => (
              <CategoryCard key={category.name} category={category} />
            ))}
          </div>
        </section>

        <section className="mt-6">
          <details className="border border-[var(--border)] p-4">
            <summary className="cursor-pointer font-mono text-[13px] uppercase tracking-widest text-[var(--accent)]">
              View all signals →
            </summary>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="font-mono text-[13px] uppercase tracking-widest text-[var(--muted)]">
                    <th className="pb-3 pr-4">Signal</th>
                    <th className="pb-3 pr-4">Value</th>
                    <th className="pb-3 pr-4">Impact</th>
                    <th className="pb-3">Finding</th>
                  </tr>
                </thead>
                <tbody>
                  {allSignals.map((s, idx) => (
                    <tr
                      key={`${s.label}-${idx}`}
                      className={idx % 2 === 0 ? "bg-[rgba(255,255,255,0.02)]" : "bg-transparent"}
                    >
                      <td className="py-3 pr-4 font-mono text-[14px]">{s.label}</td>
                      <td className="py-3 pr-4 font-mono text-[14px]">{String(s.value)}</td>
                      <td className="py-3 pr-4 font-mono text-[14px]">{s.impact}</td>
                      <td className="py-3 font-sans text-[14px] leading-6">{s.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <footer className="mt-10">
          <Link
            href="/"
            className="block w-full bg-[var(--accent)] text-black font-mono font-bold tracking-widest rounded-none border border-transparent px-4 py-3 text-center"
          >
            Analyze another repo →
          </Link>

          <div className="mt-3 font-sans text-[13px] text-[var(--muted)]">
            Results cached for 1 hour. Analysis based on public data only.
          </div>

          <div className="mt-2 font-sans text-[13px] text-[var(--muted)]">
            Share this result:{" "}
            <span className="font-mono text-[var(--text)]">
              repoverdict.vercel.app/results/{params.id}
            </span>
          </div>
        </footer>
      </main>
    </div>
  )
}

