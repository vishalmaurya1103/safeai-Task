/**
 * The mark is the status wall itself, reduced to nine cells with one hot.
 * It is the page's own idea at the size of a favicon, and it takes the theme's
 * heat ramp rather than being shipped as a fixed image.
 */
export function Mark({ className = 'size-8' }) {
  const cells = [0, 1, 0, 2, 5, 1, 0, 3, 0];

  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Service usage">
      <rect width="32" height="32" rx="9" fill="var(--raised)" />
      {cells.map((step, index) => (
        <rect
          key={index}
          x={6 + (index % 3) * 7}
          y={6 + Math.floor(index / 3) * 7}
          width="5"
          height="5"
          rx="1.5"
          fill={`var(--heat-${step})`}
        />
      ))}
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="text-[15px] font-semibold tracking-tight text-ink">
      SafeAI <span className="font-normal text-muted">Operations</span>
    </span>
  );
}
