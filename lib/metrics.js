import { addDays, spanInDays } from './dates.js';
import { severityRank } from './severity.js';

export function selectRows(rows, { service, from, to }) {
  return rows.filter((row) => {
    if (service && row.service !== service) return false;
    if (from && row.date < from) return false;
    if (to && row.date > to) return false;
    return true;
  });
}

/**
 * The window the page opens on.
 *
 * Not the whole file: a total with no period before it has no direction, and a
 * direction is the point. Two weeks back leaves two weeks in front of it to
 * compare against, which is what makes the deltas mean anything on first load.
 */
export function defaultWindow({ from, to }, days = 14) {
  if (!from || !to) return { from: null, to: null };
  const earliest = addDays(to, -(days - 1));
  return { from: earliest < from ? from : earliest, to };
}

export function buildMetrics(rows, query) {
  const current = selectRows(rows, query);
  const earlier = selectRows(rows, shiftBack(query, current));

  return {
    window: {
      from: query.from ?? null,
      to: query.to ?? null,
      service: query.service ?? null,
      days: countDays(current),
    },
    kpis: buildKpis(current, earlier),
    series: buildSeries(current),
    breakdown: buildBreakdown(current),
    insights: findInsights(current),
    roster: buildRoster(selectRows(rows, { from: query.from, to: query.to })),
  };
}

/**
 * Every service in the window, whichever one is selected — the wall is a roster
 * you scan, not a reflection of the current filter. Each entry carries one cell
 * per day in the window so the wall can show where a service went wrong, with
 * absent days left absent rather than drawn as a good day.
 */
export function buildRoster(windowRows) {
  const flagged = new Map();
  for (const insight of findInsights(windowRows)) {
    const rank = severityRank(insight.severity);
    if (rank > severityRank(flagged.get(insight.service))) {
      flagged.set(insight.service, insight.severity);
    }
  }

  const dates = [...new Set(windowRows.map((row) => row.date))].sort();

  return [...groupByService(windowRows).entries()]
    .map(([service, bucket]) => {
      const totals = aggregate(bucket);
      const byDate = new Map(bucket.map((row) => [row.date, row]));
      return {
        service,
        requests: totals.requests,
        errorRate: totals.errorRate,
        p95: totals.p95,
        days: countDays(bucket),
        expected: dates.length,
        status: flagged.get(service) ?? null,
        cells: dates.map((date) => cell(date, byDate.get(date))),
      };
    })
    .sort((a, b) => b.requests - a.requests);
}

/** One day of one service, as the wall reads it. A missing day stays missing. */
function cell(date, row) {
  if (!row) return { date, requests: null, errorRate: null };

  return {
    date,
    requests: row.requests,
    errorRate: row.requests > 0 ? (row.errors / row.requests) * 100 : null,
  };
}

export function buildKpis(current, earlier) {
  const now = aggregate(current);
  const before = aggregate(earlier);

  return [
    {
      key: 'requests',
      label: 'Requests',
      value: now.requests,
      format: 'count',
      delta: relativeDelta(now.requests, before.requests),
      note: null,
      // Traffic has no good direction: a quiet week is not a win or a fault.
      lowerIsBetter: null,
    },
    {
      key: 'errorRate',
      label: 'Error rate',
      value: now.errorRate,
      format: 'percent',
      delta: pointDelta(now.errorRate, before.errorRate),
      note: now.errors === null ? null : `${formatCount(now.errors)} failed requests`,
      lowerIsBetter: true,
    },
    {
      key: 'p95',
      label: 'p95 latency',
      value: now.p95,
      format: 'ms',
      delta: relativeDelta(now.p95, before.p95),
      note: 'Weighted by requests',
      lowerIsBetter: true,
    },
    {
      key: 'spend',
      label: 'Spend',
      value: now.cost,
      format: 'currency',
      delta: relativeDelta(now.cost, before.cost),
      note: now.costDaysExcluded
        ? `${now.costDaysExcluded} ${now.costDaysExcluded === 1 ? 'day' : 'days'} left out`
        : null,
      lowerIsBetter: true,
    },
  ];
}

export function buildSeries(current) {
  const byDate = new Map();

  for (const row of current) {
    const bucket = byDate.get(row.date) ?? [];
    bucket.push(row);
    byDate.set(row.date, bucket);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, bucket]) => {
      const totals = aggregate(bucket);
      return {
        date,
        requests: totals.requests,
        errors: totals.errors,
        errorRate: totals.errorRate,
        p95: totals.p95,
        cost: totals.cost,
        services: bucket.length,
      };
    });
}

export function buildBreakdown(current) {
  const byService = groupByService(current);

  return [...byService.entries()]
    .map(([service, bucket]) => {
      const totals = aggregate(bucket);
      const trend = compareHalves(bucket);
      return {
        service,
        days: countDays(bucket),
        requests: totals.requests,
        errors: totals.errors,
        errorRate: totals.errorRate,
        p95: totals.p95,
        cost: totals.cost,
        errorRateTrend: trend?.errorRate ?? null,
        p95Trend: trend?.p95 ?? null,
      };
    })
    .sort((a, b) => b.requests - a.requests);
}

export function findInsights(current) {
  const byService = groupByService(current);
  const found = [];

  for (const [service, bucket] of byService) {
    const trend = compareHalves(bucket);
    if (!trend) continue;

    const { errorRate, p95, cost } = trend;

    if (errorRate && errorRate.change >= 0.2 && errorRate.ratio >= 1.5) {
      found.push({
        service,
        metric: 'errorRate',
        severity: errorRate.ratio >= 3 ? 'critical' : 'warning',
        headline: `${service} is failing more often`,
        detail: `Error rate moved from ${formatPercent(errorRate.before)} to ${formatPercent(errorRate.after)} across the window, ${describeRatio(errorRate.ratio)}.`,
        measure: 'Error rate',
        from: errorRate.before,
        to: errorRate.after,
        format: 'percent',
        movement: describeRatio(errorRate.ratio),
        rank: errorRate.ratio,
      });
    }

    if (p95 && p95.change >= 50 && p95.ratio >= 1.5) {
      found.push({
        service,
        metric: 'p95',
        severity: p95.ratio >= 3 ? 'critical' : 'warning',
        headline: `${service} is getting slower`,
        detail: `p95 latency moved from ${Math.round(p95.before)} ms to ${Math.round(p95.after)} ms, ${describeRatio(p95.ratio)}.`,
        measure: 'p95 latency',
        from: p95.before,
        to: p95.after,
        format: 'ms',
        movement: describeRatio(p95.ratio),
        rank: p95.ratio,
      });
    }

    if (cost && cost.change >= 20 && cost.ratio >= 1.3) {
      found.push({
        service,
        metric: 'cost',
        severity: 'warning',
        headline: `${service} is costing more`,
        detail: `Spend moved from ${formatCurrency(cost.before)} to ${formatCurrency(cost.after)} between the two halves of the window.`,
        measure: 'Spend',
        from: cost.before,
        to: cost.after,
        format: 'currency',
        movement: describeRatio(cost.ratio),
        rank: cost.ratio,
      });
    }
  }

  found.sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.rank - a.rank);

  const chronic = slowestSteadyService(byService);
  const insights = found.map(({ rank, ...rest }) => rest);
  if (chronic) insights.push(chronic);

  return insights;
}

function slowestSteadyService(byService) {
  let worst = null;

  for (const [service, bucket] of byService) {
    const { p95 } = aggregate(bucket);
    if (p95 === null) continue;

    const trend = compareHalves(bucket);
    const drifting = trend?.p95 && trend.p95.change >= 50 && trend.p95.ratio >= 1.5;
    if (drifting) continue;

    if (!worst || p95 > worst.p95) worst = { service, p95 };
  }

  if (!worst || worst.p95 < 400) return null;

  return {
    service: worst.service,
    metric: 'p95',
    severity: 'info',
    headline: `${worst.service} is consistently slow`,
    detail: `p95 sits around ${Math.round(worst.p95)} ms and is holding steady, so it reads as how the service is built rather than something breaking today.`,
    measure: 'p95 latency',
    from: null,
    to: worst.p95,
    format: 'ms',
    movement: 'holding steady',
  };
}

function compareHalves(rows) {
  const dates = [...new Set(rows.map((row) => row.date))].sort();
  if (dates.length < 6) return null;

  const split = Math.floor(dates.length / 2);
  const opening = new Set(dates.slice(0, split));
  const closing = new Set(dates.slice(dates.length - split));

  const before = aggregate(rows.filter((row) => opening.has(row.date)));
  const after = aggregate(rows.filter((row) => closing.has(row.date)));

  return {
    errorRate: movement(before.errorRate, after.errorRate),
    p95: movement(before.p95, after.p95),
    cost: movement(before.cost, after.cost),
  };
}

function movement(before, after) {
  if (before === null || after === null || before === 0) return null;
  return { before, after, change: after - before, ratio: after / before };
}

export function aggregate(rows) {
  let requests = 0;
  let errors = 0;
  let cost = 0;
  let costDays = 0;
  let costDaysExcluded = 0;
  let latencyWeight = 0;
  let latencySum = 0;

  for (const row of rows) {
    requests += row.requests;
    errors += row.errors;

    if (row.cost_usd === null) {
      costDaysExcluded += 1;
    } else {
      cost += row.cost_usd;
      costDays += 1;
    }

    if (row.p95_ms !== null) {
      latencySum += row.p95_ms * row.requests;
      latencyWeight += row.requests;
    }
  }

  // No rows is not a quiet day: a window with nothing recorded in it reports
  // nothing, so the page shows "—" and no delta instead of a 100% collapse.
  return {
    requests: rows.length ? requests : null,
    errors: rows.length ? errors : null,
    errorRate: requests > 0 ? (errors / requests) * 100 : null,
    p95: latencyWeight > 0 ? latencySum / latencyWeight : null,
    cost: costDays > 0 ? cost : null,
    costDaysExcluded,
  };
}

function groupByService(rows) {
  const byService = new Map();

  for (const row of rows) {
    const bucket = byService.get(row.service) ?? [];
    bucket.push(row);
    byService.set(row.service, bucket);
  }

  return byService;
}

function relativeDelta(current, previous) {
  if (current === null || previous === null || previous === 0) return null;
  const ratio = current / previous - 1;
  return { kind: 'relative', value: ratio * 100, direction: direction(ratio) };
}

function pointDelta(current, previous) {
  if (current === null || previous === null) return null;
  const change = current - previous;
  return { kind: 'points', value: change, direction: direction(change) };
}

function direction(value) {
  if (Math.abs(value) < 1e-9) return 'flat';
  return value > 0 ? 'up' : 'down';
}

function shiftBack(query, current) {
  const dates = [...new Set(current.map((row) => row.date))].sort();
  const from = query.from ?? dates[0];
  const to = query.to ?? dates.at(-1);
  if (!from || !to) return { service: query.service, from: null, to: null };

  const span = spanInDays(from, to);

  return {
    service: query.service,
    from: addDays(from, -span),
    to: addDays(from, -1),
  };
}

function countDays(rows) {
  return new Set(rows.map((row) => row.date)).size;
}

function describeRatio(ratio) {
  return ratio >= 2 ? `${ratio.toFixed(1)}x higher` : `up ${Math.round((ratio - 1) * 100)}%`;
}

function formatCount(value) {
  return value.toLocaleString('en-US');
}

function formatPercent(value) {
  return `${value.toFixed(2)}%`;
}

function formatCurrency(value) {
  return `$${value.toFixed(2)}`;
}
