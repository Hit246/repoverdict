import type { CategoryScore, RepoRawData, Signal } from "./types"

type SignalWithPoints = Signal & { points: number }

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function safeDate(d: string): Date | null {
  const t = Date.parse(d)
  if (!Number.isFinite(t)) return null
  return new Date(t)
}

function getIsoWeekKey(date: Date) {
  // Simple UTC week grouping.
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay() // 0..6, Sun..Sat
  const diffToMonday = (day + 6) % 7
  d.setUTCDate(d.getUTCDate() - diffToMonday)
  return d.toISOString().slice(0, 10) // YYYY-MM-DD for week start
}

function analyzeCommitMessageQuality(commits: RepoRawData["commits"]) {
  const considered = commits.slice(0, 20) // GitHub returns newest-first
  const badPrefixes = ["update", "fix", "asdf", "wip", "test", "aaa", "commit"]

  let bad = 0
  for (const c of considered) {
    const msg = (c.message ?? "").trim()
    const lower = msg.toLowerCase()
    const isNumbered = /^\d+(\.|:)?$/.test(lower)
    const startsBad = badPrefixes.some((p) => lower.startsWith(p))
    if (msg.length < 10 || startsBad || isNumbered) bad++
  }

  const ratio = considered.length > 0 ? bad / considered.length : 0
  return { consideredCount: considered.length, badCount: bad, ratio }
}

function readmeHasSections(readmeContent: string | null) {
  if (!readmeContent) return 0
  const r = readmeContent.toLowerCase()
  const checks: Array<{ key: string; test: RegExp }> = [
    { key: "##", test: /##\s+/ },
    { key: "installation", test: /installation/ },
    { key: "usage", test: /usage/ },
    { key: "features", test: /features/ },
    { key: "demo", test: /demo/ },
    { key: "api", test: /(^|\n)\s*api/ },
  ]
  let count = 0
  for (const c of checks) {
    if (c.test.test(r)) count++
  }
  return count
}

function buildCategorySignals(
  data: RepoRawData,
): {
  categories: CategoryScore[]
} {
  const categories: CategoryScore[] = []

  const pushSignal = (
    categoryName: string,
    weight: number,
    points: number,
    signal: Signal,
  ) => {
    const s: SignalWithPoints = { ...signal, points }
    return s
  }

  // CATEGORY 1: Code Quality (weight: 0.40)
  {
    const weight = 0.4
    let rawScore = 0
    const signals: SignalWithPoints[] = []

    const tsOk = data.hasTypescript
    if (tsOk) {
      rawScore += 15
      signals.push(
        pushSignal("Code Quality", weight, 15, {
          label: "hasTypescript",
          value: true,
          impact: "positive",
          message: "TypeScript is used, which signals modern engineering practices.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, -15, {
          label: "hasTypescript",
          value: false,
          impact: "negative",
          message:
            "No TypeScript. In 2024, shipping untyped JavaScript in a portfolio project signals you haven't adopted industry-standard practices.",
        }),
      )
    }

    const lintOk = data.hasLintConfig
    if (lintOk) {
      rawScore += 10
      signals.push(
        pushSignal("Code Quality", weight, 10, {
          label: "hasLintConfig",
          value: true,
          impact: "positive",
          message: "A linter config exists, so code style can be consistently enforced.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, -10, {
          label: "hasLintConfig",
          value: false,
          impact: "negative",
          message:
            "No linter config. Code style inconsistency will be immediately visible to anyone reviewing this codebase.",
        }),
      )
    }

    if (data.avgFilesPerFolder < 10) {
      rawScore += 10
      signals.push(
        pushSignal("Code Quality", weight, 10, {
          label: "avgFilesPerFolder",
          value: data.avgFilesPerFolder,
          impact: "positive",
          message: "Files are reasonably distributed across folders, suggesting intentional organization.",
        }),
      )
    } else if (data.avgFilesPerFolder >= 15) {
      signals.push(
        pushSignal("Code Quality", weight, 0, {
          label: "avgFilesPerFolder",
          value: data.avgFilesPerFolder,
          impact: "negative",
          message:
            "Dumping 15+ files into one folder suggests no thought given to organization. This is an instant flag in code review.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, 0, {
          label: "avgFilesPerFolder",
          value: data.avgFilesPerFolder,
          impact: "neutral",
          message: "Folder distribution is acceptable, but could be more modular.",
        }),
      )
    }

    if (data.totalFiles >= 10) {
      rawScore += 10
      signals.push(
        pushSignal("Code Quality", weight, 10, {
          label: "totalFiles",
          value: data.totalFiles,
          impact: "positive",
          message: "A substantive number of files indicates more than a quick snippet.",
        }),
      )
    } else if (data.totalFiles < 5) {
      rawScore -= 10
      signals.push(
        pushSignal("Code Quality", weight, -10, {
          label: "totalFiles",
          value: data.totalFiles,
          impact: "negative",
          message: "Under 5 files. This isn't a project — it's a snippet.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, 0, {
          label: "totalFiles",
          value: data.totalFiles,
          impact: "neutral",
          message: "The repository is small; it may not represent full project ownership.",
        }),
      )
    }

    if (data.hasTests) {
      rawScore += 15
      signals.push(
        pushSignal("Code Quality", weight, 15, {
          label: "hasTests",
          value: true,
          impact: "positive",
          message: "Tests are present, showing you validate behavior instead of trusting assumptions.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, -15, {
          label: "hasTests",
          value: false,
          impact: "negative",
          message:
            "Zero test files found. Real engineers test their code. This will come up in every technical interview.",
        }),
      )
    }

    const languageCount = Object.keys(data.languages ?? {}).length
    if (languageCount >= 2) {
      rawScore += 10
      signals.push(
        pushSignal("Code Quality", weight, 10, {
          label: "languageDiversity",
          value: languageCount,
          impact: "positive",
          message: "Multiple languages detected — suggests full-stack capability beyond single-layer work.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, 0, {
          label: "languageDiversity",
          value: languageCount,
          impact: "neutral",
          message: "Only one language is present; it may reflect a narrower scope than it claims.",
        }),
      )
    }

    const { consideredCount, badCount, ratio } = analyzeCommitMessageQuality(data.commits ?? [])
    if (consideredCount > 0 && ratio > 0.5) {
      rawScore -= 10
      signals.push(
        pushSignal("Code Quality", weight, -10, {
          label: "commitMessageQuality",
          value: `${Math.round(ratio * 100)}% bad`,
          impact: "negative",
          message:
            "Over half your commits are meaningless one-word messages. Commit history IS documentation. Interviewers read this.",
        }),
      )
    } else if (consideredCount > 0 && ratio <= 0.2) {
      rawScore += 10
      signals.push(
        pushSignal("Code Quality", weight, 10, {
          label: "commitMessageQuality",
          value: `${Math.round(ratio * 100)}% bad`,
          impact: "positive",
          message: "Commit messages are meaningfully descriptive, which makes your work auditable.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Code Quality", weight, 0, {
          label: "commitMessageQuality",
          value: `${Math.round(ratio * 100)}% bad`,
          impact: "neutral",
          message: "Commit messages are inconsistent: some are useful, some are noise.",
        }),
      )
    }

    const score = clamp(rawScore, 0, 100)
    // Most impactful first: negative/positive extremes first.
    const sorted = signals.sort(
      (a, b) => Math.abs(b.points) - Math.abs(a.points) || Math.sign(b.points) - Math.sign(a.points),
    )
    categories.push({
      name: "Code Quality",
      score,
      weight,
      // Keep `points` at runtime for later red-flag severity calculation.
      signals: sorted as unknown as Signal[],
    })
  }

  // CATEGORY 2: Project Structure (weight: 0.25)
  {
    const weight = 0.25
    let rawScore = 0
    const signals: SignalWithPoints[] = []

    if (data.hasReadme) {
      rawScore += 20
      signals.push(
        pushSignal("Project Structure", weight, 20, {
          label: "hasReadme",
          value: true,
          impact: "positive",
          message: "A README exists, which gives reviewers context before they even run the code.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, -20, {
          label: "hasReadme",
          value: false,
          impact: "negative",
          message:
            "No README. The first thing every engineer opens is the README. You're starting interviews at a deficit.",
        }),
      )
    }

    if (data.readmeLength > 500) {
      rawScore += 15
      signals.push(
        pushSignal("Project Structure", weight, 15, {
          label: "readmeLength",
          value: data.readmeLength,
          impact: "positive",
          message: "Your README is substantive, not just a placeholder.",
        }),
      )
    } else if (data.readmeLength > 200) {
      rawScore += 8
      signals.push(
        pushSignal("Project Structure", weight, 8, {
          label: "readmeLength",
          value: data.readmeLength,
          impact: "neutral",
          message: "Your README has enough detail to be useful, but could be stronger.",
        }),
      )
    } else {
      rawScore += 2
      signals.push(
        pushSignal("Project Structure", weight, 2, {
          label: "readmeLength",
          value: data.readmeLength,
          impact: "negative",
          message:
            "A README under 200 characters is worse than no README — it signals you know you should document but couldn't be bothered.",
        }),
      )
    }

    if (data.hasGitignore) {
      rawScore += 10
      signals.push(
        pushSignal("Project Structure", weight, 10, {
          label: "hasGitignore",
          value: true,
          impact: "positive",
          message: "A .gitignore is present, which prevents accidental commits of noise and secrets.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, -10, {
          label: "hasGitignore",
          value: false,
          impact: "negative",
          message:
            "No .gitignore. Committed node_modules or secrets are a red flag that shows inexperience with version control basics.",
        }),
      )
    }

    if (data.hasCIConfig) {
      rawScore += 20
      signals.push(
        pushSignal("Project Structure", weight, 20, {
          label: "hasCIConfig",
          value: true,
          impact: "positive",
          message:
            "CI/CD configuration present — shows understanding of automated quality gates beyond local development.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, 0, {
          label: "hasCIConfig",
          value: false,
          impact: "neutral",
          message: "No CI/CD configuration detected; this repo may not enforce quality checks automatically.",
        }),
      )
    }

    if (data.hasEnvExample) {
      rawScore += 10
      signals.push(
        pushSignal("Project Structure", weight, 10, {
          label: "hasEnvExample",
          value: true,
          impact: "positive",
          message: ".env.example exists, which makes onboarding less painful.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, -10, {
          label: "hasEnvExample",
          value: false,
          impact: "negative",
          message:
            "No .env.example file. New contributors can't run this project without guessing your environment variables.",
        }),
      )
    }

    if (data.folderDepth >= 3) {
      rawScore += 10
      signals.push(
        pushSignal("Project Structure", weight, 10, {
          label: "folderDepth",
          value: data.folderDepth,
          impact: "positive",
          message: "A modular folder structure suggests you plan for growth.",
        }),
      )
    } else if (data.folderDepth <= 1) {
      rawScore -= 5
      signals.push(
        pushSignal("Project Structure", weight, -5, {
          label: "folderDepth",
          value: data.folderDepth,
          impact: "negative",
          message:
            "Flat file structure with no nested folders. This doesn't scale past 20 files. Modularization is non-negotiable.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, 0, {
          label: "folderDepth",
          value: data.folderDepth,
          impact: "neutral",
          message: "There is some structure, but deeper modularization is missing.",
        }),
      )
    }

    if (data.hasDockerfile) {
      rawScore += 15
      signals.push(
        pushSignal("Project Structure", weight, 15, {
          label: "hasDockerfile",
          value: true,
          impact: "positive",
          message: "Dockerfile present — demonstrates deployment awareness, not just local dev mindset.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Project Structure", weight, 0, {
          label: "hasDockerfile",
          value: false,
          impact: "neutral",
          message: "No Dockerfile detected; deployment expectations are unclear.",
        }),
      )
    }

    const score = clamp(rawScore, 0, 100)
    const sorted = signals.sort(
      (a, b) => Math.abs(b.points) - Math.abs(a.points) || Math.sign(b.points) - Math.sign(a.points),
    )
    categories.push({
      name: "Project Structure",
      score,
      weight,
      signals: sorted as unknown as Signal[],
    })
  }

  // CATEGORY 3: Development Consistency (weight: 0.20)
  {
    const weight = 0.2
    let rawScore = 0
    const signals: SignalWithPoints[] = []

    const commits = data.commits ?? []
    const commitDates = commits.map((c) => safeDate(c.date)).filter(Boolean) as Date[]
    const distinctWeeks = new Set(commitDates.map((d) => getIsoWeekKey(d))).size

    const minDate = commitDates.length ? new Date(Math.min(...commitDates.map((d) => d.getTime()))) : null
    const maxDate = commitDates.length ? new Date(Math.max(...commitDates.map((d) => d.getTime()))) : null
    const daysSpan = minDate && maxDate ? (maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24) : 0

    if (distinctWeeks >= 4) {
      rawScore += 30
      signals.push(
        pushSignal("Development Consistency", weight, 30, {
          label: "commitSpread",
          value: distinctWeeks,
          impact: "positive",
          message: "Your commit history spans multiple weeks, suggesting sustained development.",
        }),
      )
    } else if (distinctWeeks >= 2) {
      rawScore += 15
      signals.push(
        pushSignal("Development Consistency", weight, 15, {
          label: "commitSpread",
          value: distinctWeeks,
          impact: "neutral",
          message: "You have commits across more than one week, which is better than one-off changes.",
        }),
      )
    } else if (daysSpan > 0 && daysSpan <= 3) {
      rawScore += 5
      signals.push(
        pushSignal("Development Consistency", weight, 5, {
          label: "commitSpread",
          value: distinctWeeks,
          impact: "neutral",
          message: "Your work appears concentrated, which can be fine for small projects.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Development Consistency", weight, 0, {
          label: "commitSpread",
          value: distinctWeeks,
          impact: "negative",
          message:
            "All commits clustered in 2-3 days. This pattern screams deadline crunch, not iterative development. Real projects evolve.",
        }),
      )
    }

    const totalCommits = data.totalCommits ?? commits.length
    if (totalCommits >= 30) {
      rawScore += 25
      signals.push(
        pushSignal("Development Consistency", weight, 25, {
          label: "totalCommits",
          value: totalCommits,
          impact: "positive",
          message: "A healthy commit volume suggests you iterated instead of shipping once.",
        }),
      )
    } else if (totalCommits >= 15) {
      rawScore += 15
      signals.push(
        pushSignal("Development Consistency", weight, 15, {
          label: "totalCommits",
          value: totalCommits,
          impact: "neutral",
          message: "A moderate number of commits; there is evidence of iteration.",
        }),
      )
    } else if (totalCommits >= 5) {
      rawScore += 8
      signals.push(
        pushSignal("Development Consistency", weight, 8, {
          label: "totalCommits",
          value: totalCommits,
          impact: "neutral",
          message: "Some iteration is visible, but commit history is thin.",
        }),
      )
    } else {
      rawScore += 0
      signals.push(
        pushSignal("Development Consistency", weight, 0, {
          label: "totalCommits",
          value: totalCommits,
          impact: "negative",
          message:
            "Fewer than 5 commits. Either the project was built in one sitting or you don't commit incrementally — both are problems.",
        }),
      )
    }

    const avgDaysPerCommit =
      totalCommits > 0 && daysSpan > 0 ? daysSpan / totalCommits : Number.POSITIVE_INFINITY

    if (Number.isFinite(avgDaysPerCommit) && avgDaysPerCommit <= 3) {
      rawScore += 20
      signals.push(
        pushSignal("Development Consistency", weight, 20, {
          label: "commitVelocity",
          value: avgDaysPerCommit,
          impact: "positive",
          message: "Commits are frequent; it looks like iterative development.",
        }),
      )
    } else if (Number.isFinite(avgDaysPerCommit) && avgDaysPerCommit <= 7) {
      rawScore += 12
      signals.push(
        pushSignal("Development Consistency", weight, 12, {
          label: "commitVelocity",
          value: avgDaysPerCommit,
          impact: "neutral",
          message: "Commit velocity is reasonable, indicating ongoing work.",
        }),
      )
    } else if (Number.isFinite(avgDaysPerCommit) && avgDaysPerCommit > 14) {
      rawScore += 3
      signals.push(
        pushSignal("Development Consistency", weight, 3, {
          label: "commitVelocity",
          value: avgDaysPerCommit,
          impact: "negative",
          message:
            "Commits are sparse — averaging one per two weeks. This suggests sporadic work, not sustained development.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Development Consistency", weight, 0, {
          label: "commitVelocity",
          value: avgDaysPerCommit,
          impact: "neutral",
          message: "Commit velocity is unclear due to missing or insufficient history.",
        }),
      )
    }

    const pushedDate = safeDate(data.pushedAt)
    const now = Date.now()
    const daysSincePush = pushedDate ? (now - pushedDate.getTime()) / (1000 * 60 * 60 * 24) : null

    if (daysSincePush != null) {
      if (daysSincePush <= 30 * 6) {
        rawScore += 15
        signals.push(
          pushSignal("Development Consistency", weight, 15, {
            label: "recentActivity",
            value: daysSincePush,
            impact: "positive",
            message: "Recent pushes indicate the project is actively maintained.",
          }),
        )
      } else if (daysSincePush <= 30 * 12) {
        rawScore += 8
        signals.push(
          pushSignal("Development Consistency", weight, 8, {
            label: "recentActivity",
            value: daysSincePush,
            impact: "neutral",
            message: "Activity is within the last year, which is at least not stale.",
          }),
        )
      } else {
        rawScore += 0
        signals.push(
          pushSignal("Development Consistency", weight, 0, {
            label: "recentActivity",
            value: daysSincePush,
            impact: "negative",
            message:
              "Last push over a year ago. Stale repos signal abandoned projects — not something to lead with on a resume.",
          }),
        )
      }
    }

    if (data.isForked) {
      rawScore -= 15
      signals.push(
        pushSignal("Development Consistency", weight, -15, {
          label: "isForked",
          value: true,
          impact: "negative",
          message:
            "This is a forked repository. Forks of popular tutorials are not original work and carry minimal weight in interviews.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Development Consistency", weight, 0, {
          label: "isForked",
          value: false,
          impact: "neutral",
          message: "Repo appears to be original work (not a fork).",
        }),
      )
    }

    const score = clamp(rawScore, 0, 100)
    const sorted = signals.sort(
      (a, b) => Math.abs(b.points) - Math.abs(a.points) || Math.sign(b.points) - Math.sign(a.points),
    )
    categories.push({
      name: "Development Consistency",
      score,
      weight,
      signals: sorted as unknown as Signal[],
    })
  }

  // CATEGORY 4: Documentation & Technical Depth (weight: 0.15)
  {
    const weight = 0.15
    let rawScore = 0
    const signals: SignalWithPoints[] = []

    const hasDeps = data.hasPackageJson || data.hasRequirementsTxt
    if (hasDeps) {
      rawScore += 20
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 20, {
          label: "hasPackageJsonOrRequirementsTxt",
          value: true,
          impact: "positive",
          message: "Dependency manifests exist, so the project is runnable instead of theoretical.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, -20, {
          label: "hasPackageJsonOrRequirementsTxt",
          value: false,
          impact: "negative",
          message:
            "No dependency manifest found. How does anyone run this project? This is a collaboration blocker.",
        }),
      )
    }

    const topicCount = data.topics?.length ?? 0
    if (topicCount >= 3) {
      rawScore += 15
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 15, {
          label: "topics",
          value: topicCount,
          impact: "positive",
          message: "GitHub topics are set, which improves discoverability and signals intent.",
        }),
      )
    } else if (topicCount >= 1) {
      rawScore += 8
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 8, {
          label: "topics",
          value: topicCount,
          impact: "neutral",
          message: "Some topics are present, but the repo could be more discoverable.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, -15, {
          label: "topics",
          value: topicCount,
          impact: "negative",
          message:
            "No GitHub topics set. This repo is invisible to search. It shows zero awareness of project discoverability.",
        }),
      )
    }

    if (data.license != null) {
      rawScore += 15
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 15, {
          label: "license",
          value: data.license,
          impact: "positive",
          message: "A license is included, which removes legal ambiguity for reuse.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, -15, {
          label: "license",
          value: null as any,
          impact: "negative",
          message:
            "No license. Legally ambiguous open source code cannot be used by others. This is a basic professionalism signal.",
        }),
      )
    }

    if (data.description && data.description.length > 20) {
      rawScore += 15
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 15, {
          label: "description",
          value: data.description.length,
          impact: "positive",
          message: "A meaningful repo description sets expectations clearly.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, -15, {
          label: "description",
          value: data.description?.length ?? 0,
          impact: "negative",
          message:
            "No repository description. The one-liner below your repo name is the first thing screened. Leaving it blank is careless.",
        }),
      )
    }

    if (data.stars >= 10) {
      rawScore += 15
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 15, {
          label: "stars",
          value: data.stars,
          impact: "positive",
          message: `${data.stars} stars indicates community validation.`,
        }),
      )
    } else if (data.stars >= 3) {
      rawScore += 8
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 8, {
          label: "stars",
          value: data.stars,
          impact: "neutral",
          message: `${data.stars} stars indicates some traction.`,
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 0, {
          label: "stars",
          value: data.stars,
          impact: "neutral",
          message: `${data.stars} stars`,
        }),
      )
    }

    const sectionsFound = readmeHasSections(data.readmeContent)
    if (sectionsFound >= 3) {
      rawScore += 20
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, 20, {
          label: "readmeHasSections",
          value: sectionsFound,
          impact: "positive",
          message: "Your README is structured, which makes this project easier to evaluate.",
        }),
      )
    } else {
      signals.push(
        pushSignal("Documentation & Technical Depth", weight, -20, {
          label: "readmeHasSections",
          value: sectionsFound,
          impact: "negative",
          message:
            "README has no structured sections. A wall of text is as bad as no documentation — no one will read past line 3.",
        }),
      )
    }

    const score = clamp(rawScore, 0, 100)
    const sorted = signals.sort(
      (a, b) => Math.abs(b.points) - Math.abs(a.points) || Math.sign(b.points) - Math.sign(a.points),
    )
    categories.push({
      name: "Documentation & Technical Depth",
      score,
      weight,
      signals: sorted as unknown as Signal[],
    })
  }

  return { categories }
}

export function analyzeRepo(data: RepoRawData): CategoryScore[] {
  return buildCategorySignals(data).categories
}

// NOTE: analyzeRepo intentionally does not compute overallScore/verdict/aiNarrative.
// That happens in the API handler after category scoring, so this module remains pure.

