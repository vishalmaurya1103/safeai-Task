import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clean } from '../lib/clean.js';

const dataset = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));

function row(overrides = {}) {
  return {
    date: '2026-10-01',
    service: 'auth-api',
    region: 'ap-south-1',
    requests: 1000,
    errors: 10,
    p95_ms: 100,
    cost_usd: 5,
    ...overrides,
  };
}

function issuesOfType(report, type) {
  return report.issues.filter((issue) => issue.type === type);
}

test('an identical record appearing twice is counted once', () => {
  const duplicate = row();
  const { rows, report } = clean([duplicate, { ...duplicate }]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].requests, 1000);
  assert.equal(issuesOfType(report, 'duplicate').length, 1);
});

test('a null p95 leaves the row in place and stays out of latency averages', () => {
  const { rows, report } = clean([row({ p95_ms: null })]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].p95_ms, null);
  assert.equal(rows[0].requests, 1000);
  assert.equal(issuesOfType(report, 'missing-latency').length, 1);
});

test('a negative cost is excluded rather than flipped to positive', () => {
  const { rows, report } = clean([row({ cost_usd: -130.28 })]);

  assert.equal(rows[0].cost_usd, null);

  const [issue] = issuesOfType(report, 'negative-cost');
  assert.ok(issue, 'expected a negative-cost issue');
  assert.equal(issue.severity, 'warning');
});

test('a differently cased name folds into the dominant spelling', () => {
  const { rows, report } = clean([
    row({ date: '2026-10-01' }),
    row({ date: '2026-10-02' }),
    row({ date: '2026-10-03', service: 'Auth-API' }),
  ]);

  assert.equal(rows.length, 3);
  assert.deepEqual([...new Set(rows.map((entry) => entry.service))], ['auth-api']);
  assert.equal(issuesOfType(report, 'service-alias').length, 1);
});

test('a cased name is not folded in when that day is already taken', () => {
  const { rows, quarantined, report } = clean([
    row({ date: '2026-10-01', requests: 1000 }),
    row({ date: '2026-10-02', requests: 1100 }),
    row({ date: '2026-10-03', requests: 1050 }),
    row({ date: '2026-10-03', service: 'Auth-API', requests: 900_000 }),
  ]);

  assert.equal(rows.length, 3);
  assert.equal(quarantined.length, 1);
  assert.equal(quarantined[0].service, 'Auth-API');
  assert.equal(rows.reduce((total, entry) => total + entry.requests, 0), 3150);

  const [conflict] = issuesOfType(report, 'conflict');
  assert.equal(conflict.severity, 'critical');
});

test('a service missing a day is reported without anything being interpolated', () => {
  const dates = ['2026-10-01', '2026-10-02', '2026-10-03'];
  const input = dates.flatMap((date) => [
    row({ date, service: 'auth-api' }),
    ...(date === '2026-10-02' ? [] : [row({ date, service: 'ledger' })]),
  ]);

  const { rows, report } = clean(input);
  const ledger = report.coverage.services.find((entry) => entry.service === 'ledger');

  assert.equal(ledger.days, 2);
  assert.equal(ledger.expected, 3);
  assert.deepEqual(ledger.missing, ['2026-10-02']);
  assert.equal(rows.filter((entry) => entry.service === 'ledger').length, 2);
});

test('records that cannot be read are rejected and named', () => {
  const { rows, report } = clean([
    row(),
    row({ date: '2026-13-45' }),
    row({ requests: 'many' }),
    row({ service: '  ' }),
    null,
    { date: '2026-10-02', service: 'auth-api' },
  ]);

  assert.equal(rows.length, 1);
  assert.equal(issuesOfType(report, 'rejected').length, 5);
});

test('more errors than requests is flagged but kept as recorded', () => {
  const { rows, report } = clean([row({ requests: 100, errors: 150 })]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].errors, 150);
  assert.equal(issuesOfType(report, 'implausible').length, 1);
});

test('input that is not an array is refused', () => {
  assert.throws(() => clean({ date: '2026-10-01' }), TypeError);
});

test('the supplied dataset resolves to one record per service per day', () => {
  const { rows, report } = clean(dataset);

  assert.equal(report.received, 241);
  assert.equal(rows.length, 239);
  assert.equal(report.quarantined, 1);

  const keys = rows.map((entry) => `${entry.date}|${entry.service}`);
  assert.equal(new Set(keys).size, keys.length);
});

test('the mislabelled record in the supplied dataset is traced to the service it fits', () => {
  const { quarantined, rows } = clean(dataset);

  assert.equal(quarantined.length, 1);
  assert.equal(quarantined[0].service, 'Payments-API');
  assert.equal(quarantined[0].canonical, 'payments-api');
  assert.equal(quarantined[0].resembles, 'web-gateway');

  const payments = rows.filter((entry) => entry.service === 'payments-api');
  assert.equal(payments.length, 30);
  assert.ok(Math.max(...payments.map((entry) => entry.requests)) < 100_000);
});
