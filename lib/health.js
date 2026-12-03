/**
 * The error-rate scale behind the status wall.
 *
 * The thresholds are fixed rather than relative to whatever is on screen. A
 * colour that means "2% of requests failed" on Monday has to mean the same on
 * Tuesday, and a scale that restretched itself every time you changed the
 * filter would quietly redefine "bad" under the reader.
 */
export const HEAT_STEPS = [
  { upTo: 0.25, label: 'under 0.25%' },
  { upTo: 0.5, label: '0.25–0.5%' },
  { upTo: 1, label: '0.5–1%' },
  { upTo: 2, label: '1–2%' },
  { upTo: 5, label: '2–5%' },
  { upTo: Infinity, label: 'over 5%' },
];

/** Which step of the ramp a rate falls in. `null` for a day with no record. */
export function heatStep(errorRate) {
  if (errorRate === null || errorRate === undefined) return null;
  return HEAT_STEPS.findIndex((step) => errorRate < step.upTo);
}
