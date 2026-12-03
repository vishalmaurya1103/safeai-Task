import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { clean } from './clean.js';

const dataFile = join(process.cwd(), 'data', 'service-usage.json');

let pending = null;

/**
 * Read and clean the file once per server process.
 *
 * The promise itself is cached, not the result, so two requests arriving
 * together share a single read instead of racing each other. A failure clears
 * the cache, so one unreadable read does not make every later request fail
 * with it for the life of the process.
 */
export function dataset() {
  pending ??= load().catch((error) => {
    pending = null;
    throw error;
  });
  return pending;
}

async function load() {
  const contents = await readFile(dataFile, 'utf8');
  const result = clean(JSON.parse(contents));

  if (!result.rows.length) {
    throw new Error(`No usable records in ${dataFile}`);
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
