import { GoogleGenerativeAI } from "@google/generative-ai"
import type { AnalysisResult, RepoRawData } from "./types"

function getDaysBetweenFirstAndLastCommit(commits: RepoRawData["commits"]) {
  const dates = commits
    .map((c) => c.date)
    .map((d) => Date.parse(d))
    .filter((t) => Number.isFinite(t))

  if (dates.length < 2) return 0
  const min = Math.min(...dates)
  const max = Math.max(...dates)
  return Math.max(0, Math.floor((max - min) / (1000 * 60 * 60 * 24)))
}

export async function generateNarrative(
  data: RepoRawData,
  result: Omit<AnalysisResult, "aiNarrative">,
): Promise<string> {
  const systemPrompt = `You are a senior engineering hiring manager with 15 years of 
experience at top tech companies. You are reviewing a candidate's GitHub 
repository as part of their job application. Your feedback is direct, specific, 
and uncomfortable — you do not sugarcoat. You speak in first person as if 
directly to the candidate. Write exactly 3-5 sentences. Do not use bullet points. 
Do not repeat the score numbers. Focus on the most telling signals — the ones 
that reveal how this developer actually works day-to-day, not what they claim.`

  const categories = result.categories
  const daysBetweenFirstAndLastCommit = getDaysBetweenFirstAndLastCommit(data.commits ?? [])

  const userPrompt = `Repository: ${data.name}
Overall score: ${result.overallScore}/100 (${result.verdict})
Code Quality: ${categories[0].score}/100
Structure: ${categories[1].score}/100  
Consistency: ${categories[2].score}/100
Documentation: ${categories[3].score}/100
Key facts: 
- Language: ${data.language}, TypeScript: ${data.hasTypescript}
- Total commits: ${data.totalCommits} over ${daysBetweenFirstAndLastCommit} days
- Has tests: ${data.hasTests}, Has CI: ${data.hasCIConfig}
- README length: ${data.readmeLength} chars
- Is forked: ${data.isForked}
- Red flags: ${result.redFlags.map((f) => f.message).join("; ")}
Write a hiring manager's candid assessment of this repository.`

  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
  if (!apiKey) return ""

  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" })

    const response = await model.generateContent({
      systemInstruction: systemPrompt,
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
    })

    const text = response.response.text()
    return (text ?? "").toString()
  } catch {
    return ""
  }
}

