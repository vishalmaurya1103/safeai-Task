/**
 * How loudly a finding asks to be read. Shared, because `clean.js` tags data
 * issues and `metrics.js` tags insights with the same three words, and both the
 * roster and the notes list sort on them.
 */
const RANK = { critical: 3, warning: 2, info: 1 };

export function severityRank(severity) {
  return RANK[severity] ?? 0;
}
