import type { CommitSummary, FileNode, RepoRawData } from "./types"

function getAuthHeaders() {
  const token = process.env.GITHUB_TOKEN
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  }

  // Needed for `topics` on the repository endpoint.
  headers.Accept = "application/vnd.github.mercy-preview+json"

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

async function fetchJsonOrNull<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: getAuthHeaders() })
    if (res.status === 404) return null
    if (!res.ok) throw new Error("GITHUB_API_UNREACHABLE")
    return (await res.json()) as T
  } catch {
    throw new Error("GITHUB_API_UNREACHABLE")
  }
}

function safeDecodeBase64(contentB64: string): string {
  // GitHub readme content is standard base64; Node can decode directly.
  return Buffer.from(contentB64, "base64").toString("utf-8")
}

function computeFolderMetrics(nodes: FileNode[]) {
  const blobs = nodes.filter((n) => n.type === "blob")
  const totalFiles = blobs.length

  const folderSet = new Set<string>()
  let folderDepth = 0

  for (const blob of blobs) {
    const parts = blob.path.split("/").filter(Boolean)
    // parts includes the file name; folders are all but last.
    if (parts.length <= 1) continue

    // Add all intermediate folders, so nested directories count correctly.
    for (let i = 0; i < parts.length - 1; i++) {
      const folderPath = parts.slice(0, i + 1).join("/")
      folderSet.add(folderPath)
      folderDepth = Math.max(folderDepth, i + 1)
    }
  }

  const folderCount = folderSet.size
  const avgFilesPerFolder = folderCount > 0 ? totalFiles / folderCount : 0

  return { totalFiles, folderDepth, avgFilesPerFolder }
}

function detectConfigAndSignals(nodes: FileNode[]) {
  const configFiles: string[] = []

  let hasPackageJson = false
  let hasRequirementsTxt = false
  let hasDockerfile = false
  let hasGitignore = false
  let hasCIConfig = false
  let hasEnvExample = false
  let hasTests = false
  let hasLintConfig = false

  let hasGitHubWorkflows = false
  let hasTravis = false
  let hasCircleCI = false

  for (const node of nodes) {
    if (node.type !== "blob") continue
    const p = node.path
    const lower = p.toLowerCase()
    const last = p.split("/").pop() ?? p

    if (last === "package.json") {
      hasPackageJson = true
      configFiles.push(p)
    }

    if (last === "requirements.txt") {
      hasRequirementsTxt = true
      configFiles.push(p)
    }

    if (last === "dockerfile") {
      // preserve original casing in configFiles for display
      hasDockerfile = true
      configFiles.push(p)
    }

    if (last === ".gitignore") {
      hasGitignore = true
      configFiles.push(p)
    }

    if (last === ".env.example") {
      hasEnvExample = true
      configFiles.push(p)
    }

    // CI markers.
    if (lower.startsWith(".github/workflows/")) {
      hasGitHubWorkflows = true
      configFiles.push(p)
    }
    if (last === ".travis.yml") {
      hasTravis = true
      configFiles.push(p)
    }
    if (lower.startsWith(".circleci/")) {
      hasCircleCI = true
      configFiles.push(p)
    }

    // Lint/config files.
    if (lower.startsWith(".eslintrc")) {
      hasLintConfig = true
      configFiles.push(p)
    }
    if (lower.startsWith(".prettierrc")) {
      hasLintConfig = true
      configFiles.push(p)
    }
    if (lower.endsWith("tsconfig.json")) {
      configFiles.push(p)
    }

    // Test presence.
    if (
      /\/__tests__\//.test(lower) ||
      /\/tests?\//.test(lower) ||
      /\.spec\./.test(lower) ||
      /\.test\./.test(lower)
    ) {
      hasTests = true
    }

    // Jest/Vitest configs count as project-config presence.
    if (/\/jest\.config(\.|$)/.test(lower) || last.startsWith("jest.config")) {
      configFiles.push(p)
    }
    if (/\/vitest\.config(\.|$)/.test(lower) || last.startsWith("vitest.config")) {
      configFiles.push(p)
    }
  }

  hasCIConfig = hasGitHubWorkflows || hasTravis || hasCircleCI

  return {
    hasPackageJson,
    hasRequirementsTxt,
    hasDockerfile,
    hasGitignore,
    hasCIConfig,
    hasEnvExample,
    hasTests,
    hasLintConfig,
    configFiles: Array.from(new Set(configFiles)),
  }
}

export async function fetchRepoData(
  owner: string,
  repo: string,
): Promise<RepoRawData> {
  const repoUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  let repos: any | null = null
  try {
    const res = await fetch(repoUrl, { headers: getAuthHeaders() })
    if (res.status === 404) repos = null
    else if (!res.ok) throw new Error(`GitHub meta fetch failed: ${res.status}`)
    else repos = await res.json()
  } catch (e) {
    throw new Error("GITHUB_API_UNREACHABLE")
  }

  if (!repos) {
    // Graceful 404/private handling: return safe defaults so callers can decide.
    return {
      name: "",
      description: null,
      stars: 0,
      forks: 0,
      language: null,
      topics: [],
      hasReadme: false,
      readmeContent: null,
      readmeLength: 0,
      defaultBranch: "",
      openIssues: 0,
      createdAt: "",
      updatedAt: "",
      pushedAt: "",
      size: 0,
      isForked: false,
      license: null,
      fileTree: [],
      commits: [],
      languages: {},
      totalCommits: 0,
      contributors: 0,
      hasPackageJson: false,
      hasRequirementsTxt: false,
      hasDockerfile: false,
      hasGitignore: false,
      hasCIConfig: false,
      hasEnvExample: false,
      hasTests: false,
      hasTypescript: false,
      hasLintConfig: false,
      configFiles: [],
      folderDepth: 0,
      totalFiles: 0,
      avgFilesPerFolder: 0,
    }
  }

  const defaultBranch = repos.default_branch as string

  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`

  const [treeRes, readmeRes, commitsRes, languagesRes, contributorsRes] =
    await Promise.all([
      // Full recursive tree
      fetchJsonOrNull<any>(
        `${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      ),
      // README
      fetchJsonOrNull<any>(`${base}/readme`),
      // Commit history (cap handled below)
      (async () => {
        try {
          const perPage = 100
          const res = await fetch(`${base}/commits?per_page=${perPage}`, {
            headers: getAuthHeaders(),
          })
          if (res.status === 404) return null
          if (!res.ok) return null

          const link = res.headers.get("link")
          const commits = (await res.json()) as any[]

          const totalFromLink = (() => {
            if (!link) return null
            const last = link.split(",").find((p: string) => p.includes('rel="last"'))
            if (!last) return null
            const m = last.match(/page=(\d+)/)
            if (!m) return null
            const lastPage = Number(m[1])
            if (!Number.isFinite(lastPage)) return null
            return lastPage * perPage
          })()

          const totalCommits = Math.min(totalFromLink ?? commits.length, perPage)

          return { commits, totalCommits }
        } catch {
          return null
        }
      })(),
      // Languages bytes map
      fetchJsonOrNull<Record<string, number>>(`${base}/languages`),
      // Contributors
      (async () => {
        try {
          const perPage = 1
          const res = await fetch(`${base}/contributors?per_page=${perPage}`, {
            headers: getAuthHeaders(),
          })
          if (res.status === 404) return null
          if (!res.ok) return null

          const totalHeader = res.headers.get("x-total-count")
          const contributors = (await res.json()) as any[]

          const contributorsCount = totalHeader
            ? Number(totalHeader)
            : contributors.length

          return { contributorsCount: Number.isFinite(contributorsCount) ? contributorsCount : 0 }
        } catch {
          return null
        }
      })(),
    ])

  const fileTree: FileNode[] = (treeRes?.tree ?? []).map((n: any) => ({
    path: n.path as string,
    type: n.type as "tree" | "blob",
    size: typeof n.size === "number" ? n.size : undefined,
  }))

  const { totalFiles, folderDepth, avgFilesPerFolder } = computeFolderMetrics(fileTree)
  const configSignals = detectConfigAndSignals(fileTree)

  const readmeContent: string | null = (() => {
    if (!readmeRes?.content) return null
    try {
      return safeDecodeBase64(readmeRes.content as string)
    } catch {
      return null
    }
  })()

  const readmeLength = readmeContent ? readmeContent.length : 0

  const commits: CommitSummary[] = (() => {
    const arr = commitsRes?.commits ?? []
    return arr.map((c: any) => ({
      sha: c.sha as string,
      message: (c.commit?.message as string) ?? "",
      date: c.commit?.author?.date ?? "",
      author: c.author?.login ?? c.commit?.author?.name ?? "Unknown",
    }))
  })()

  const totalCommits =
    typeof commitsRes?.totalCommits === "number" ? commitsRes.totalCommits : commits.length

  const languages: Record<string, number> = languagesRes ?? {}
  const hasTypescript = (languages["TypeScript"] ?? 0) > 0

  const contributors = contributorsRes?.contributorsCount ?? 0

  return {
    name: repos.name as string,
    description: (repos.description as string) ?? null,
    stars: repos.stargazers_count as number,
    forks: repos.forks_count as number,
    language: repos.language ?? null,
    topics: Array.isArray(repos.topics) ? (repos.topics as string[]) : [],
    hasReadme: Boolean(readmeRes),
    readmeContent,
    readmeLength,
    defaultBranch,
    openIssues: (repos.open_issues_count as number) ?? 0,
    createdAt: repos.created_at as string,
    updatedAt: repos.updated_at as string,
    pushedAt: repos.pushed_at as string,
    size: repos.size as number,
    isForked: repos.fork as boolean,
    license: repos.license?.name ?? null,
    fileTree,
    commits,
    languages,
    totalCommits,
    contributors,
    hasPackageJson: configSignals.hasPackageJson,
    hasRequirementsTxt: configSignals.hasRequirementsTxt,
    hasDockerfile: configSignals.hasDockerfile,
    hasGitignore: configSignals.hasGitignore,
    hasCIConfig: configSignals.hasCIConfig,
    hasEnvExample: configSignals.hasEnvExample,
    hasTests: configSignals.hasTests,
    hasTypescript,
    hasLintConfig: configSignals.hasLintConfig,
    configFiles: configSignals.configFiles,
    folderDepth,
    totalFiles,
    avgFilesPerFolder,
  }
}

