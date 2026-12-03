import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMetrics, buildRoster, defaultWindow } from '../lib/metrics.js';
import { heatStep } from '../lib/health.js';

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

test('the opening window is the last fortnight, not the whole file', () => {
  const window = defaultWindow({ from: '2026-10-01', to: '2026-10-30' });

  assert.deepEqual(window, { from: '2026-10-17', to: '2026-10-30' });
});

test('the opening window never starts before the data does', () => {
  const window = defaultWindow({ from: '2026-10-25', to: '2026-10-30' });

  assert.deepEqual(window, { from: '2026-10-25', to: '2026-10-30' });
});

test('the opening window leaves an earlier period to compare against', () => {
  const rows = days(30).flatMap((date) => [row(date, 'auth-api')]);
  const metrics = buildMetrics(rows, { service: null, ...defaultWindow({ from: '2026-10-01', to: '2026-10-30' }) });

  // The point of not opening on the whole file: every headline has a direction.
  for (const kpi of metrics.kpis) {
    assert.notEqual(kpi.delta, null, `${kpi.key} has no delta to show`);
  }
});

test('the roster lists every service in the window, not just the filtered one', () => {
  const rows = days(8).flatMap((date) => [row(date, 'auth-api'), row(date, 'search', { requests: 50 })]);
  const metrics = buildMetrics(rows, { service: 'auth-api', from: null, to: null });

  assert.deepEqual(
    metrics.roster.map((entry) => entry.service),
    ['auth-api', 'search'],
  );
  assert.equal(metrics.breakdown.length, 1, 'the breakdown still follows the filter');
});

test('a roster entry carries one cell per day in the window, gaps included', () => {
  const rows = [
    ...days(6).map((date) => row(date, 'auth-api')),
    ...days(6).filter((date) => date !== '2026-10-03').map((date) => row(date, 'search')),
  ];

  const [, search] = buildRoster(rows).sort((a, b) => a.service.localeCompare(b.service));

  assert.equal(search.cells.length, 6);
  assert.deepEqual(
    search.cells[2],
    { date: '2026-10-03', requests: null, errorRate: null },
    'the missing day is a hole, not a zero',
  );
  assert.equal(search.cells[0].errorRate, 1, 'a reported day carries its own rate');
  assert.equal(search.days, 5);
  assert.equal(search.expected, 6);
});

test('the roster flags a service the page is already warning about', () => {
  const rows = days(12).flatMap((date, index) => [
    row(date, 'steady'),
    row(date, 'slipping', { p95_ms: index < 6 ? 120 : 240 }),
  ]);

  const roster = buildRoster(rows);

  assert.equal(roster.find((entry) => entry.service === 'slipping').status, 'warning');
  assert.equal(roster.find((entry) => entry.service === 'steady').status, null);
});

test('a cost excluded on several days is counted in the plural', () => {
  const rows = days(4).map((date, index) => row(date, 'auth-api', { cost_usd: index < 2 ? null : 5 }));
  const { kpis } = buildMetrics(rows, { service: null, from: null, to: null });

  assert.equal(kpis.find((kpi) => kpi.key === 'spend').note, '2 days left out');
});

test('traffic is reported without a good direction attached to it', () => {
  const rows = days(4).map((date) => row(date, 'auth-api'));
  const { kpis } = buildMetrics(rows, { service: null, from: null, to: null });

  // A quiet week is not a win and not a fault, so the page does not colour it.
  assert.equal(kpis.find((kpi) => kpi.key === 'requests').lowerIsBetter, null);
});

test('the heat scale is fixed, so a colour means the same from one day to the next', () => {
  // Relative scaling would make "worst on screen" the darkest cell even when
  // every service is healthy, and quietly redefine bad as the filter changed.
  assert.equal(heatStep(0.1), 0);
  assert.equal(heatStep(0.4), 1);
  assert.equal(heatStep(0.9), 2);
  assert.equal(heatStep(1.5), 3);
  assert.equal(heatStep(4), 4);
  assert.equal(heatStep(12), 5);
  assert.equal(heatStep(null), null, 'a day with no record has no colour');
});
