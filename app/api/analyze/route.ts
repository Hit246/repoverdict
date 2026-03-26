import type { AnalysisResult, CategoryScore, RedFlag } from "../../../lib/types"
import { fetchRepoData } from "../../../lib/github"
import { analyzeRepo } from "../../../lib/analyzer"
import { generateNarrative } from "../../../lib/verdict"
import { checkRateLimit } from "../../../lib/ratelimit"
import { getCachedValue, setCachedValue } from "../../../lib/cache"

export const runtime = "nodejs"

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function normalizeGitHubRepoUrl(
  input: string,
): { owner: string; repo: string; normalizedUrl: string } | null {
  const trimmed = (input ?? "").trim()
  if (!trimmed) return null

  const withProto = /^[a-zA-Z]+:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`

  let url: URL
  try {
    url = new URL(withProto)
  } catch {
    return null
  }

  if (url.hostname.toLowerCase() !== "github.com") return null

  const parts = url.pathname.split("/").filter(Boolean)
  if (parts.length !== 2) return null

  const owner = parts[0]
  let repo = parts[1]
  repo = repo.endsWith(".git") ? repo.slice(0, -4) : repo

  if (!owner || !repo) return null

  const normalizedUrl = `https://github.com/${owner}/${repo}`
  return { owner, repo, normalizedUrl }
}

function getClientIp(req: Request) {
  const xff = req.headers.get("x-forwarded-for")
  if (xff) return xff.split(",")[0]?.trim() || "unknown"
  const xrip = req.headers.get("x-real-ip")
  return xrip ?? "unknown"
}

function getVerdict(overallScore: number) {
  if (overallScore >= 80)
    return { verdict: "Impressive" as const, verdictColor: "bg-[#00cc66]" }
  if (overallScore >= 60)
    return { verdict: "Acceptable" as const, verdictColor: "bg-[#4488ff]" }
  if (overallScore >= 40)
    return { verdict: "Weak" as const, verdictColor: "bg-[#ff8800]" }
  return { verdict: "Unacceptable" as const, verdictColor: "bg-[#ff3333]" }
}

function getBenchmarkLevel(overallScore: number) {
  if (overallScore >= 75) {
    return {
      level: "Senior" as const,
      minScore: 75,
      description: "Demonstrates production-awareness and engineering maturity",
    }
  }
  if (overallScore >= 55) {
    return {
      level: "Mid-level" as const,
      minScore: 55,
      description: "Shows foundational competence with notable gaps",
    }
  }
  if (overallScore >= 35) {
    return {
      level: "Junior" as const,
      minScore: 35,
      description: "Entry-level quality. Hirable for junior roles with mentorship",
    }
  }
  return {
    level: "Junior" as const,
    minScore: 0,
    description: "Not competitive for most engineering roles at this stage",
  }
}

function computeOverallAndFlags(categories: CategoryScore[]) {
  const overallScoreRaw = categories.reduce((sum, c) => sum + c.score * c.weight, 0)
  const overallScore = clamp(Math.round(overallScoreRaw), 0, 100)

  const { verdict, verdictColor } = getVerdict(overallScore)
  const benchmarkLevel = getBenchmarkLevel(overallScore)

  const redFlags: RedFlag[] = []
  const seen = new Set<string>()

  for (const category of categories) {
    for (const signal of category.signals) {
      const anySignal = signal as any
      const points = typeof anySignal.points === "number" ? anySignal.points : 0
      if (signal.impact !== "negative") continue
      if (points > 0) continue

      const id = `${category.name}:${signal.label}`
      if (seen.has(id)) continue

      const weightedLoss = Math.abs(points) * category.weight
      const severity: RedFlag["severity"] = weightedLoss > 5 ? "critical" : "warning"

      const fix = (() => {
        const label = signal.label
        const map: Record<string, string> = {
          hasTypescript:
            "Add TypeScript support (tsconfig + typed entry points) and migrate critical modules.",
          hasLintConfig:
            "Add an ESLint/Prettier config (eslintrc/prettierrc) and enforce it in CI.",
          avgFilesPerFolder:
            "Reorganize the repo into focused modules/directories instead of one crowded folder.",
          totalFiles:
            "Expand the repo into a real project with multiple source files and clear structure.",
          hasTests:
            "Add unit tests (and at least one integration test) and wire them to your test runner.",
          commitMessageQuality:
            "Adopt a commit message convention (e.g., Conventional Commits) and stop pushing meaningless one-word updates.",
          languageDiversity:
            "Use and document multiple languages only where appropriate; avoid filler languages.",
          hasReadme:
            "Create a real README with setup, usage, and examples engineers can run immediately.",
          readmeLength:
            "Expand the README beyond 200 characters: explain installation, usage, features, and trade-offs.",
          hasGitignore:
            "Add a `.gitignore` early and ensure sensitive files (and generated artifacts) never commit.",
          hasCIConfig:
            "Add CI workflows to run lint/tests on each PR (and publish artifacts if relevant).",
          hasEnvExample:
            "Add a `.env.example` with all required variables and document how to configure them.",
          folderDepth:
            "Increase modular depth: move related code into nested folders with clear boundaries.",
          hasDockerfile:
            "Add a Dockerfile for reproducible deployments, even if you target only one environment first.",
          commitSpread:
            "Make commits reflect iterative progress instead of a deadline crunch (smaller, meaningful commits).",
          totalCommits:
            "Commit incrementally as you build; aim for a richer history that shows iteration.",
          commitVelocity:
            "Maintain more consistent work intervals so your commit cadence looks steady.",
          recentActivity:
            "Push updates more regularly so the repo doesn't look stale to interviewers.",
          isForked:
            "Replace the fork with your own original implementation and document what you actually authored.",
          hasPackageJsonOrRequirementsTxt:
            "Add the proper dependency manifest (`package.json` or `requirements.txt`) with runnable scripts.",
          topics:
            "Set GitHub topics to make the repo discoverable (framework, language, domain).",
          license:
            "Add an open-source license (MIT/Apache/etc.) so others can legally reuse the code.",
          description:
            "Write a one-line description under the repo name that clearly states what it does.",
          stars:
            "Ensure community interest grows by sharing demos, screenshots, and clear setup docs.",
          readmeHasSections:
            "Add `##`-style sections like installation, usage, features, demo, and API docs.",
        }
        return (
          map[label] ??
          "Address the underlying signal by improving code, docs, or tooling consistency."
        )
      })()

      redFlags.push({ severity, message: signal.message, fix })
      seen.add(id)
    }
  }

  return { overallScore, verdict, verdictColor, benchmarkLevel, redFlags }
}

export async function POST(req: Request) {
  // ── 1. Parse + validate URL ───────────────────────────────────────────────
  let body: { repoUrl?: string } | null = null
  try {
    body = await req.json()
  } catch {
    return Response.json(
      { error: "Invalid request body." },
      { status: 400 },
    )
  }

  const parsed = body?.repoUrl ? normalizeGitHubRepoUrl(body.repoUrl) : null
  if (!parsed) {
    return Response.json(
      { error: "That doesn't look like a GitHub repository URL." },
      { status: 400 },
    )
  }

  const ownerLower = parsed.owner.toLowerCase()
  const repoLower = parsed.repo.toLowerCase()

  // ── 2. Rate limit ─────────────────────────────────────────────────────────
  try {
    const ip = getClientIp(req)
    const rate = await checkRateLimit(ip)
    if (!rate.success) {
      return Response.json(
        { error: "You've hit the limit of 5 analyses per hour. Try again later." },
        { status: 429 },
      )
    }
  } catch (e) {
    // Rate limiter down → allow request through, don't crash
    console.error("[ratelimit] error (allowing through):", e)
  }

  // ── 3. Cache lookup ───────────────────────────────────────────────────────
  const cacheKey = `repo:${ownerLower}/${repoLower}`
  try {
    const cached = await getCachedValue<AnalysisResult>(cacheKey)
    if (cached) {
      return Response.json({ ...cached, cacheHit: true }, { status: 200 })
    }
  } catch (e) {
    // Cache miss / Redis down → continue without cache
    console.error("[cache] read error (continuing without cache):", e)
  }

  // ── 4. Fetch GitHub data ──────────────────────────────────────────────────
  let data: Awaited<ReturnType<typeof fetchRepoData>>
  try {
    data = await fetchRepoData(ownerLower, repoLower)
  } catch (e: any) {
    console.error("[github] fetchRepoData error:", e)
    return Response.json(
      { error: "GitHub's API is unreachable. Try again in a moment." },
      { status: 503 },
    )
  }

  if (!data.name) {
    return Response.json(
      { error: "Repository not found or is private. Only public repos supported." },
      { status: 404 },
    )
  }

  // ── 5. Score ──────────────────────────────────────────────────────────────
  let categories: CategoryScore[]
  try {
    categories = analyzeRepo(data) as CategoryScore[]
  } catch (e) {
    console.error("[analyzer] analyzeRepo error:", e)
    return Response.json(
      { error: "Analysis engine failed. Please try again." },
      { status: 500 },
    )
  }

  const partial = computeOverallAndFlags(categories)
  const analyzedAt = new Date().toISOString()

  const partialResult: Omit<AnalysisResult, "aiNarrative"> = {
    repoUrl: parsed.normalizedUrl,
    repoName: data.name,
    overallScore: partial.overallScore,
    verdict: partial.verdict,
    verdictColor: partial.verdictColor,
    categories,
    redFlags: partial.redFlags,
    benchmarkLevel: partial.benchmarkLevel,
    analyzedAt,
    cacheHit: false,
  }

  // ── 6. AI narrative (fail-safe) ───────────────────────────────────────────
  let aiNarrative = ""
  try {
    aiNarrative = (await generateNarrative(data, partialResult)) || ""
  } catch (e) {
    console.error("[verdict] generateNarrative error:", e)
  }

  const result: AnalysisResult = {
    ...partialResult,
    aiNarrative:
      aiNarrative ||
      "AI narrative is temporarily unavailable. Your score is still based on public repository data.",
  }

  // ── 7. Write cache (fail-safe) ────────────────────────────────────────────
  try {
    await setCachedValue(cacheKey, result, 60 * 60)
  } catch (e) {
    console.error("[cache] write error (non-fatal):", e)
  }

  return Response.json(result, { status: 200 })
}