const FIELDS = ['date', 'service', 'region', 'requests', 'errors', 'p95_ms', 'cost_usd'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function clean(input) {
  if (!Array.isArray(input)) {
    throw new TypeError('expected an array of usage records');
  }

  const issues = [];
  const parsed = [];

  input.forEach((raw, index) => {
    const row = parseRow(raw, index, issues);
    if (row) parsed.push(row);
  });

  const { aliases, candidates } = resolveAliases(parsed);
  const profiles = profileServices(parsed, aliases);

  const kept = new Map();
  const quarantined = [];
  const merged = new Set();

  for (const row of parsed) {
    const service = aliases.get(row.service) ?? row.service;
    const key = `${row.date}|${service}`;
    const existing = kept.get(key);

    if (!existing) {
      kept.set(key, { ...row, service });
      if (service !== row.service) merged.add(row.service);
      continue;
    }

    if (sameMeasurement(existing, row)) {
      issues.push({
        type: 'duplicate',
        severity: 'info',
        date: row.date,
        service,
        detail: 'Identical record appears twice.',
        action: 'Second copy dropped.',
      });
      continue;
    }

    const resembles = nearestProfile(row, profiles, service);
    quarantined.push({ ...row, canonical: service, resembles: resembles?.service ?? null });
    issues.push(conflictIssue(row, service, resembles));
  }

  for (const candidate of candidates) {
    if (merged.has(candidate.spelling)) issues.push(candidate.issue);
  }

  const rows = [...kept.values()].sort(byDateThenService);
  const coverage = measureCoverage(rows, issues);

  return {
    rows,
    quarantined,
    report: {
      received: input.length,
      kept: rows.length,
      dropped: input.length - rows.length - quarantined.length,
      quarantined: quarantined.length,
      issues,
      coverage,
    },
  };
}

function parseRow(raw, index, issues) {
  const reject = (detail) => {
    issues.push({
      type: 'rejected',
      severity: 'critical',
      date: typeof raw?.date === 'string' ? raw.date : null,
      service: typeof raw?.service === 'string' ? raw.service : null,
      detail,
      action: `Record ${index} excluded.`,
    });
    return null;
  };

  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return reject('Record is not an object.');
  }

  const missing = FIELDS.filter((field) => !(field in raw));
  if (missing.length) {
    return reject(`Missing ${missing.join(', ')}.`);
  }

  if (typeof raw.date !== 'string' || !isCalendarDate(raw.date)) {
    return reject(`Unusable date ${JSON.stringify(raw.date)}.`);
  }

  if (typeof raw.service !== 'string' || !raw.service.trim()) {
    return reject('Service name is empty.');
  }

  const requests = wholeNumber(raw.requests);
  const errors = wholeNumber(raw.errors);
  if (requests === null) return reject(`Unusable request count ${JSON.stringify(raw.requests)}.`);
  if (errors === null) return reject(`Unusable error count ${JSON.stringify(raw.errors)}.`);

  const row = {
    date: raw.date,
    service: raw.service.trim(),
    region: typeof raw.region === 'string' && raw.region.trim() ? raw.region.trim() : 'unknown',
    requests,
    errors,
    p95_ms: null,
    cost_usd: null,
  };

  if (errors > requests) {
    issues.push({
      type: 'implausible',
      severity: 'warning',
      date: row.date,
      service: row.service,
      detail: `${errors.toLocaleString('en-US')} errors against ${requests.toLocaleString('en-US')} requests.`,
      action: 'Kept as recorded; error rate for this day is not trustworthy.',
    });
  }

  const latency = positiveNumber(raw.p95_ms);
  if (latency === null) {
    issues.push({
      type: 'missing-latency',
      severity: 'info',
      date: row.date,
      service: row.service,
      detail: `p95_ms is ${JSON.stringify(raw.p95_ms)}.`,
      action: 'Row kept; this day is left out of latency averages rather than counted as zero.',
    });
  } else {
    row.p95_ms = latency;
  }

  const cost = Number.isFinite(raw.cost_usd) ? raw.cost_usd : null;
  if (cost === null) {
    issues.push({
      type: 'missing-cost',
      severity: 'info',
      date: row.date,
      service: row.service,
      detail: `cost_usd is ${JSON.stringify(raw.cost_usd)}.`,
      action: 'Row kept; this day is left out of spend totals.',
    });
  } else if (cost < 0) {
    issues.push({
      type: 'negative-cost',
      severity: 'warning',
      date: row.date,
      service: row.service,
      detail: `cost_usd is ${cost}, where neighbouring days are positive.`,
      action: 'Left out of spend totals. Not flipped to positive, because a sign error and a real credit are not the same thing.',
    });
  } else {
    row.cost_usd = cost;
  }

  return row;
}

function resolveAliases(rows) {
  const groups = new Map();

  for (const row of rows) {
    const key = row.service.toLowerCase();
    const spellings = groups.get(key) ?? new Map();
    spellings.set(row.service, (spellings.get(row.service) ?? 0) + 1);
    groups.set(key, spellings);
  }

  const aliases = new Map();
  const candidates = [];

  for (const spellings of groups.values()) {
    if (spellings.size < 2) continue;

    const ranked = [...spellings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const [canonical] = ranked[0];

    for (const [spelling, count] of ranked.slice(1)) {
      aliases.set(spelling, canonical);
      candidates.push({
        spelling,
        issue: {
          type: 'service-alias',
          severity: 'info',
          date: null,
          service: spelling,
          detail: `"${spelling}" (${count}) read as "${canonical}" (${spellings.get(canonical)}).`,
          action: 'Names folded together on case.',
        },
      });
    }
  }

  return { aliases, candidates };
}

function profileServices(rows, aliases) {
  const grouped = new Map();

  for (const row of rows) {
    const service = aliases.get(row.service) ?? row.service;
    const bucket = grouped.get(service) ?? { requests: [], p95: [] };
    bucket.requests.push(row.requests);
    if (row.p95_ms !== null) bucket.p95.push(row.p95_ms);
    grouped.set(service, bucket);
  }

  const profiles = new Map();
  for (const [service, bucket] of grouped) {
    if (bucket.requests.length < 3) continue;
    profiles.set(service, {
      requests: median(bucket.requests),
      p95: bucket.p95.length ? median(bucket.p95) : null,
    });
  }

  return profiles;
}

function nearestProfile(row, profiles, exclude) {
  const scored = [];

  for (const [service, profile] of profiles) {
    if (service === exclude) continue;
    if (!profile.requests || !profile.p95 || row.p95_ms === null) continue;
    const distance =
      Math.abs(Math.log(row.requests / profile.requests)) +
      Math.abs(Math.log(row.p95_ms / profile.p95));
    scored.push({ service, distance });
  }

  scored.sort((a, b) => a.distance - b.distance);
  const [best, runnerUp] = scored;

  if (!best || best.distance > 0.4) return null;
  if (runnerUp && runnerUp.distance - best.distance < 0.5) return null;

  return best;
}

function conflictIssue(row, service, resembles) {
  const base = `A second "${row.service}" record for ${row.date}, and its numbers disagree with the "${service}" record already held for that day.`;

  if (!resembles) {
    return {
      type: 'conflict',
      severity: 'critical',
      date: row.date,
      service: row.service,
      detail: base,
      action: 'Held back from every total until the source is confirmed.',
    };
  }

  return {
    type: 'conflict',
    severity: 'critical',
    date: row.date,
    service: row.service,
    detail: `${base} Its traffic and latency sit closest to "${resembles.service}", which has no record of its own that day.`,
    action: `Held back from every total. Reads as a mislabelled "${resembles.service}" row rather than a spelling of "${service}", so it was not folded in: that would have overstated "${service}" several times over.`,
  };
}

function measureCoverage(rows, issues) {
  const dates = [...new Set(rows.map((row) => row.date))].sort();
  const services = [...new Set(rows.map((row) => row.service))].sort();
  const present = new Set(rows.map((row) => `${row.date}|${row.service}`));
  const perService = [];

  for (const service of services) {
    const missing = dates.filter((date) => !present.has(`${date}|${service}`));
    perService.push({ service, days: dates.length - missing.length, expected: dates.length, missing });

    if (missing.length) {
      issues.push({
        type: 'missing-days',
        severity: 'warning',
        date: missing.length === 1 ? missing[0] : null,
        service,
        detail: `No record for ${missing.length === 1 ? missing[0] : `${missing.length} days`}.`,
        action: 'Nothing interpolated. The day is absent from this service, and day-over-day figures step across the gap.',
      });
    }
  }

  return {
    from: dates[0] ?? null,
    to: dates.at(-1) ?? null,
    days: dates.length,
    services: perService,
  };
}

function sameMeasurement(a, b) {
  return (
    a.region === b.region &&
    a.requests === b.requests &&
    a.errors === b.errors &&
    a.p95_ms === b.p95_ms &&
    a.cost_usd === b.cost_usd
  );
}

function byDateThenService(a, b) {
  return a.date.localeCompare(b.date) || a.service.localeCompare(b.service);
}

function isCalendarDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function wholeNumber(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function positiveNumber(value) {
  return Number.isFinite(value) && value > 0 ? value : null;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
