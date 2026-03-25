import "./globals.css"
import { JetBrains_Mono, DM_Sans } from "next/font/google"
import type { ReactNode } from "react"

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-jetbrains-mono",
})

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
})

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${jetBrainsMono.variable} ${dmSans.variable}`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  )
}

