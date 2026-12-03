/**
 * The icon set, drawn here rather than pulled from a library.
 *
 * Eight glyphs on a 24 grid, 1.7 stroke, round caps, and no icon that does not
 * name something on this page: the four measures, the two states the page can
 * report, and the three controls. Drawn inline so they take the theme's ink and
 * so a measure's glyph can echo its own chart — the latency mark is a p95 tail,
 * the spend mark is a stack of daily cost.
 */

function Glyph({ children, className = 'size-4', label }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {children}
    </svg>
  );
}

/** Requests: a day's traffic as a run of columns. */
export function TrafficMark(props) {
  return (
    <Glyph {...props}>
      <path d="M4 15v4M9 11v8M14 13v6M19 6v13" />
    </Glyph>
  );
}

/** Error rate: a line that breaks and drops. */
export function FaultMark(props) {
  return (
    <Glyph {...props}>
      <path d="M3 8h5l2.5 5" />
      <path d="M15 13l2-5h4" />
      <path d="M12 17.5v.01" />
    </Glyph>
  );
}

/** p95 latency: the long tail of a distribution, with the 95th marked. */
export function LatencyMark(props) {
  return (
    <Glyph {...props}>
      <path d="M3 18c3.5 0 4-10 7-10s3 7 5 7h6" />
      <path d="M18 14v6" />
    </Glyph>
  );
}

/** Spend: daily cost stacked up. */
export function SpendMark(props) {
  return (
    <Glyph {...props}>
      <path d="M5 20h14" />
      <path d="M7 16h4v4H7zM13 11h4v9h-4z" />
      <path d="M9 12V8M15 7V4" />
    </Glyph>
  );
}

/** Something is moving the wrong way. */
export function AlertMark(props) {
  return (
    <Glyph {...props}>
      <path d="M12 4.5 3.8 19h16.4L12 4.5Z" />
      <path d="M12 10v4M12 16.8v.01" />
    </Glyph>
  );
}

/** Steady, and worth knowing about anyway. */
export function SteadyMark(props) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12h8" />
    </Glyph>
  );
}

export function FindMark(props) {
  return (
    <Glyph {...props}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </Glyph>
  );
}

export function RevertMark(props) {
  return (
    <Glyph {...props}>
      <path d="M4 10h6V4" />
      <path d="M4.6 10.3A8 8 0 1 1 5 15.5" />
    </Glyph>
  );
}

export function ExpandMark({ className = 'size-4', open = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 180ms' }}
    >
      <path d="M6 9.5 12 15l6-5.5" />
    </svg>
  );
}

/** Light and dark, as one dial rather than two different glyphs. */
export function ThemeMark({ className = 'size-4', dark = false }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="5" />
      {dark ? (
        <path d="M12 7a5 5 0 0 0 0 10" fill="currentColor" stroke="none" />
      ) : (
        <path d="M12 2.5v2M12 19.5v2M4.3 4.3l1.4 1.4M18.3 18.3l1.4 1.4M2.5 12h2M19.5 12h2M4.3 19.7l1.4-1.4M18.3 5.7l1.4-1.4" />
      )}
    </Glyph>
  );
}

/** Direction of a move. Paired with a sign and a number, never used alone. */
export function TrendMark({ className = 'size-3', direction = 'flat' }) {
  const path =
    direction === 'up' ? 'M6 16 13 9m0 0h-4m4 0v4' :
    direction === 'down' ? 'M6 8l7 7m0 0h-4m4 0v-4' :
    'M6 12h10';

  return (
    <svg
      viewBox="0 0 20 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={path} />
    </svg>
  );
}
