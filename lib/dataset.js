import { clean } from './clean.js';
import records from '../data/service-usage.json' with { type: 'json' };

let cached = null;

/**
 * The cleaned dataset, prepared once per server process.
 *
 * The file is a static import rather than a read off disk. It is a fixed file
 * that ships with the repository, so bundling it costs nothing and buys two
 * things: the cleaning never fails at request time on a path that was right in
 * development and wrong once deployed, and the app runs on a serverless or edge
 * runtime — Cloudflare Workers among them — where there is no filesystem to
 * read from at all.
 */
export function dataset() {
  cached ??= load();
  return cached;
}

function load() {
  const result = clean(records);

  if (!result.rows.length) {
    throw new Error('No usable records in data/service-usage.json');
  }

  return result;
}

export function serviceNames(rows) {
  return [...new Set(rows.map((row) => row.service))].sort();
}

/** The shape /api/meta returns, built here so the page can render it without a fetch. */
export function describe({ report, quarantined, rows }) {
  return {
    services: serviceNames(rows),
    dateRange: { from: report.coverage.from, to: report.coverage.to, days: report.coverage.days },
    quality: {
      received: report.received,
      kept: report.kept,
      dropped: report.dropped,
      quarantined: report.quarantined,
      issues: report.issues,
      coverage: report.coverage.services,
      heldBack: quarantined,
    },
  };
}
