import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequest, parseQuery } from '../lib/query.js';

const catalogue = { services: ['auth-api', 'search'] };

function parse(search) {
  return parseQuery(new URLSearchParams(search), catalogue);
}

/** Runs a query that must be refused and hands back the refusal itself. */
function refusal(search) {
  try {
    parse(search);
  } catch (error) {
    assert.ok(error instanceof BadRequest, `expected a BadRequest, got ${error}`);
    return error;
  }

  assert.fail(`"${search}" was accepted when it should have been refused`);
}

test('an empty query selects everything rather than nothing', () => {
  assert.deepEqual(parse(''), { service: null, from: null, to: null });
});

test('"all" and an empty service both mean every service', () => {
  assert.equal(parse('service=all').service, null);
  assert.equal(parse('service=').service, null);
});

test('a known service is accepted and an unknown one is named back', () => {
  assert.equal(parse('service=search').service, 'search');
  assert.match(refusal('service=payments').message, /Unknown service "payments"/);
});

test('an over-long service name is clipped before it is echoed', () => {
  const error = refusal(`service=${'x'.repeat(400)}`);

  assert.ok(error.message.length < 80, 'the reply quotes back a trimmed value');
  assert.match(error.message, /…/);
});

test('dates must be real calendar days in ISO form', () => {
  assert.equal(parse('from=2026-10-01').from, '2026-10-01');
  assert.match(refusal('from=01/10/2026').message, /YYYY-MM-DD/);
  assert.match(refusal('from=2026-13-01').message, /not a real date/);
  assert.match(refusal('to=2026-02-30').message, /not a real date/);
});

test('a range that runs backwards is refused', () => {
  assert.match(refusal('from=2026-10-30&to=2026-10-01').message, /later than/);
});

test('an absurdly long range is refused rather than served', () => {
  assert.match(refusal('from=2020-01-01&to=2026-10-30').message, /longer than 400 days/);
});

test('an unknown parameter is rejected rather than quietly ignored', () => {
  // Ignoring it would let a typo in `service` silently return every service.
  assert.match(refusal('servce=search').message, /Unknown parameter "servce"/);
});

test('every refusal is a 400 and not a crash', () => {
  assert.equal(refusal('service=nope').status, 400);
});
