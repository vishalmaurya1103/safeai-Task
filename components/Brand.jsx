/**
 * The mark is a sparkline with a lit endpoint: this page exists to show the one
 * line that moved. Drawn here rather than shipped as an image so it inherits
 * the theme's ink and signal colours.
 */
export function Mark({ className = 'size-7' }) {
  return (
    <svg viewBox="0 0 28 28" className={className} role="img" aria-label="Service usage">
      <rect x="0.5" y="0.5" width="27" height="27" rx="7" className="fill-sunk stroke-rule" />
      <polyline
        points="6,18.5 10,15.5 14,17 18,11.5 22,7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-ink/55"
      />
      <circle cx="22" cy="7.5" r="2.9" className="fill-warn" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-[15px] font-semibold tracking-[-0.015em] text-ink">SafeAI</span>
      <span aria-hidden className="h-3.5 w-px bg-rule-strong" />
      <span className="text-[13px] text-muted">Operations</span>
    </div>
  );
}
