export interface RepoRawData {
  name: string
  description: string | null
  stars: number
  forks: number
  language: string | null
  topics: string[]
  hasReadme: boolean
  readmeContent: string | null
  readmeLength: number
  defaultBranch: string
  openIssues: number
  createdAt: string
  updatedAt: string
  pushedAt: string
  size: number // KB
  isForked: boolean
  license: string | null
  fileTree: FileNode[]
  commits: CommitSummary[]
  languages: Record<string, number> // language -> bytes
  totalCommits: number
  contributors: number
  hasPackageJson: boolean
  hasRequirementsTxt: boolean
  hasDockerfile: boolean
  hasGitignore: boolean
  hasCIConfig: boolean // .github/workflows, .travis.yml, etc.
  hasEnvExample: boolean
  hasTests: boolean // __tests__, spec, test folders/files
  hasTypescript: boolean
  hasLintConfig: boolean // .eslintrc, .prettierrc, etc.
  configFiles: string[]
  folderDepth: number
  totalFiles: number
  avgFilesPerFolder: number
}

export interface FileNode {
  path: string
  type: "tree" | "blob"
  size?: number
}

export interface CommitSummary {
  sha: string
  message: string
  date: string
  author: string
}

export interface CategoryScore {
  name: string
  score: number // 0-100
  weight: number // 0-1, all weights sum to 1
  signals: Signal[]
}

export interface Signal {
  label: string
  value: string | number | boolean
  impact: "positive" | "negative" | "neutral"
  message: string // the "harsh feedback" line
}

export interface RedFlag {
  severity: "critical" | "warning"
  message: string
  fix: string
}

export interface BenchmarkLevel {
  level: "Junior" | "Mid-level" | "Senior"
  minScore: number
  description: string
}

export interface AnalysisResult {
  repoUrl: string
  repoName: string
  overallScore: number
  verdict: string // one-word: "Impressive" | "Acceptable" | "Weak" | "Unacceptable"
  verdictColor: string // tailwind color class
  aiNarrative: string // 3-5 sentence hiring manager voice paragraph
  categories: CategoryScore[]
  redFlags: RedFlag[]
  benchmarkLevel: BenchmarkLevel
  analyzedAt: string
  cacheHit: boolean
}

