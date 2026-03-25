const lines = [
  "Fetching repository metadata...",
  "Analyzing file tree structure...",
  "Processing commit history...",
  "Running quality signals...",
  "Generating verdict...",
]

export default function AnalysisLoader() {
  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg)] flex items-center justify-center">
      <div className="w-full max-w-2xl px-6">
        <div className="font-mono text-sm text-[var(--text)] leading-7">
          {lines.map((line, i) => (
            <div key={line} className="logLine" style={{ ["--i" as any]: i, ["--len" as any]: line.length } as any}>
              <span className="prompt">{line}</span>
              <span className="cursor" aria-hidden="true">
                |
              </span>
              <span className="check" aria-hidden="true">
                ✓
              </span>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .logLine {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 6px 0;
        }

        .prompt {
          display: inline-block;
          overflow: hidden;
          white-space: nowrap;
          width: 0;
          animation: typing 400ms steps(var(--len)) forwards;
          animation-delay: calc(var(--i) * 400ms);
        }

        .cursor {
          opacity: 0;
          animation: cursorIn 1ms steps(1) forwards, blink 900ms steps(2) infinite,
            cursorOut 0ms steps(1) forwards;
          animation-delay: calc(var(--i) * 400ms), calc(var(--i) * 400ms),
            calc((var(--i) + 1) * 400ms);
        }

        .check {
          opacity: 0;
          transform: translateY(1px);
          animation: showCheck 0ms steps(1) forwards;
          animation-delay: calc((var(--i) + 1) * 400ms);
        }

        @keyframes typing {
          from {
            width: 0;
          }
          to {
            width: calc(var(--len) * 1ch);
          }
        }

        @keyframes cursorIn {
          to {
            opacity: 1;
          }
        }

        @keyframes blink {
          0%,
          49% {
            opacity: 1;
          }
          50%,
          100% {
            opacity: 0;
          }
        }

        @keyframes cursorOut {
          to {
            opacity: 0;
          }
        }

        @keyframes showCheck {
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  )
}

