import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, buildMetrics, buildSeries, findInsights, selectRows } from '../lib/metrics.js';

function row(date, service, overrides = {}) {
  return {
    date,
    service,
    region: 'ap-south-1',
    requests: 1000,
    errors: 10,
    p95_ms: 100,
    cost_usd: 5,
    ...overrides,
  };
}

function days(count, start = 1) {
  return Array.from({ length: count }, (_, index) => `2026-10-${String(start + index).padStart(2, '0')}`);
}

test('a null latency is skipped instead of being treated as zero', () => {
  const { p95 } = aggregate([
    row('2026-10-01', 'auth-api', { p95_ms: 100 }),
    row('2026-10-02', 'auth-api', { p95_ms: null }),
  ]);

  assert.equal(p95, 100);
});

test('latency is weighted by request volume', () => {
  const { p95 } = aggregate([
    row('2026-10-01', 'a', { requests: 900, p95_ms: 100 }),
    row('2026-10-02', 'b', { requests: 100, p95_ms: 1100 }),
  ]);

  assert.equal(p95, 200);
});

test('a null cost is left out of the total and counted', () => {
  const { cost, costDaysExcluded } = aggregate([
    row('2026-10-01', 'auth-api', { cost_usd: 10 }),
    row('2026-10-02', 'auth-api', { cost_usd: null }),
  ]);

  assert.equal(cost, 10);
  assert.equal(costDaysExcluded, 1);
});

test('aggregates over no rows report nothing rather than zero', () => {
  const totals = aggregate([]);

  assert.equal(totals.requests, null);
  assert.equal(totals.errorRate, null);
  assert.equal(totals.p95, null);
  assert.equal(totals.cost, null);
});

test('a window with nothing recorded in it is not a collapse in traffic', () => {
  const rows = days(10).map((date) => row(date, 'auth-api'));
  const metrics = buildMetrics(rows, { service: null, from: '2026-10-11', to: '2026-10-13' });
  const requests = metrics.kpis.find((kpi) => kpi.key === 'requests');

  // The period before this one does have traffic, so a zero here would read as
  // "-100%" — an outage the data never reported.
  assert.equal(requests.value, null);
  assert.equal(requests.delta, null);
  assert.deepEqual(metrics.series, []);
});

test('filters narrow by service and by date range', () => {
  const rows = [
    row('2026-10-01', 'auth-api'),
    row('2026-10-05', 'auth-api'),
    row('2026-10-05', 'ledger'),
    row('2026-10-09', 'auth-api'),
  ];

  assert.equal(selectRows(rows, { service: 'auth-api', from: null, to: null }).length, 3);
  assert.equal(selectRows(rows, { service: null, from: '2026-10-05', to: '2026-10-05' }).length, 2);
  assert.equal(selectRows(rows, { service: 'ledger', from: '2026-10-01', to: '2026-10-04' }).length, 0);
});

test('a day with no record simply does not appear in the series', () => {
  const series = buildSeries([row('2026-10-01', 'auth-api'), row('2026-10-03', 'auth-api')]);

  assert.deepEqual(series.map((point) => point.date), ['2026-10-01', '2026-10-03']);
  assert.equal(series[0].services, 1);
});

test('each day in the series counts the services that reported', () => {
  const series = buildSeries([
    row('2026-10-01', 'auth-api'),
    row('2026-10-01', 'ledger'),
    row('2026-10-02', 'auth-api'),
  ]);

  assert.deepEqual(series.map((point) => point.services), [2, 1]);
});

test('a rising error rate is reported as a worsening service', () => {
  const rows = [
    ...days(5).map((date) => row(date, 'search', { errors: 10 })),
    ...days(5, 6).map((date) => row(date, 'search', { errors: 100 })),
  ];

  const [insight] = findInsights(rows);

  assert.equal(insight.service, 'search');
  assert.equal(insight.metric, 'errorRate');
  assert.equal(insight.severity, 'critical');
});

test('a steadily slow service is separated from one that is degrading', () => {
  const rows = [
    ...days(10).map((date) => row(date, 'reports', { p95_ms: 950 })),
    ...days(5).map((date) => row(date, 'search', { p95_ms: 200 })),
    ...days(5, 6).map((date) => row(date, 'search', { p95_ms: 800 })),
  ];

  const insights = findInsights(rows);
  const reports = insights.find((insight) => insight.service === 'reports');
  const search = insights.find((insight) => insight.service === 'search');

  assert.equal(reports.severity, 'info');
  assert.match(reports.headline, /consistently slow/);
  assert.equal(search.severity, 'critical');
  assert.match(search.headline, /getting slower/);
});

test('a flat service raises nothing', () => {
  const rows = days(10).map((date) => row(date, 'ledger'));

  assert.deepEqual(findInsights(rows), []);
});

test('too short a window produces no trend claims', () => {
  const rows = days(4).map((date) => row(date, 'ledger', { errors: 500 }));

  assert.deepEqual(findInsights(rows), []);
});

test('deltas compare against the period immediately before the window', () => {
  const rows = [
    ...days(5).map((date) => row(date, 'auth-api', { requests: 1000 })),
    ...days(5, 6).map((date) => row(date, 'auth-api', { requests: 2000 })),
  ];

  const metrics = buildMetrics(rows, { service: null, from: '2026-10-06', to: '2026-10-10' });
  const requests = metrics.kpis.find((kpi) => kpi.key === 'requests');

  assert.equal(requests.value, 10_000);
  assert.equal(requests.delta.kind, 'relative');
  assert.equal(Math.round(requests.delta.value), 100);
  assert.equal(requests.delta.direction, 'up');
});

test('with no earlier period there is no delta to show', () => {
  const rows = days(5).map((date) => row(date, 'auth-api'));
  const metrics = buildMetrics(rows, { service: null, from: '2026-10-01', to: '2026-10-05' });

  assert.equal(metrics.kpis.find((kpi) => kpi.key === 'requests').delta, null);
});

test('the breakdown is ordered by traffic and reports partial coverage', () => {
  const rows = [
    ...days(3).map((date) => row(date, 'web-gateway', { requests: 50_000 })),
    ...days(2).map((date) => row(date, 'ledger', { requests: 100 })),
  ];

  const metrics = buildMetrics(rows, { service: null, from: '2026-10-01', to: '2026-10-03' });

  assert.deepEqual(metrics.breakdown.map((entry) => entry.service), ['web-gateway', 'ledger']);
  assert.equal(metrics.breakdown[1].days, 2);
  assert.equal(metrics.window.days, 3);
});
