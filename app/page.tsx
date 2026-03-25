"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

const examples = [
  "https://github.com/vercel/next.js",
  "https://github.com/facebook/react",
  "https://github.com/nodejs/node",
]

function base64UrlEncode(input: string) {
  // Repo URLs are ASCII, so this stays safe/consistent.
  const b64 = btoa(input)
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

export default function HomePage() {
  const router = useRouter()
  const [repoUrl, setRepoUrl] = useState(examples[0])

  const analyzeUrl = useMemo(() => {
    const id = base64UrlEncode(repoUrl.trim())
    return `/results/${encodeURIComponent(id)}`
  }, [repoUrl])

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-3xl text-center">
        <div className="font-mono text-[12px] tracking-[0.3em] text-[var(--muted)]">REPOVERDICT</div>

        <h1 className="mt-8 font-sans font-bold text-[48px] leading-[1.05]">
          Does your GitHub actually
          <br />
          impress engineers?
        </h1>

        <p className="mt-5 font-sans text-[16px] text-[var(--muted)]">
          Paste any public repository. Get a hiring manager&apos;s unfiltered technical assessment.
        </p>

        <form
          className="mt-8 flex flex-col items-stretch gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            router.push(analyzeUrl)
          }}
        >
          <input
            className="w-full h-[48px] bg-[var(--surface)] border border-[var(--border)] px-4 font-mono text-[14px] outline-none focus:border-[var(--accent)]"
            placeholder="https://github.com/username/repository"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
          />

          <button
            type="submit"
            className="h-[48px] bg-[var(--accent)] text-black font-mono font-bold tracking-widest rounded-none border border-transparent"
          >
            ANALYZE →
          </button>

          <div className="text-left font-sans text-[13px] text-[var(--muted)]">
            5 free analyses per hour · Public repos only · No login required
          </div>
        </form>

        <div className="mt-12 flex flex-wrap justify-center gap-3">
          {examples.map((u) => {
            const id = base64UrlEncode(u)
            const href = `/results/${encodeURIComponent(id)}`
            return (
              <button
                key={u}
                type="button"
                onClick={() => router.push(href)}
                className="px-4 py-2 border border-[var(--border)] bg-[var(--surface)] font-mono text-[13px] hover:border-[var(--accent)] transition-colors rounded-none"
                aria-label={`Analyze ${u}`}
              >
                {u}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

