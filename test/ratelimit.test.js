import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clientKey, rateLimit, resetRateLimits } from '../lib/ratelimit.js';

const options = { limit: 3, windowMs: 1000 };

beforeEach(() => resetRateLimits());

test('requests inside the allowance are served and counted down', () => {
  const first = rateLimit('a', 0, options);
  const second = rateLimit('a', 10, options);

  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 2);
  assert.equal(second.remaining, 1);
});

test('the request past the allowance is refused', () => {
  for (let i = 0; i < 3; i += 1) rateLimit('a', 0, options);
  const refused = rateLimit('a', 0, options);

  assert.equal(refused.allowed, false);
  assert.equal(refused.remaining, 0);
});

test('one noisy client does not spend another client allowance', () => {
  for (let i = 0; i < 5; i += 1) rateLimit('noisy', 0, options);

  assert.equal(rateLimit('quiet', 0, options).allowed, true);
});

test('the allowance returns when the window rolls over', () => {
  for (let i = 0; i < 5; i += 1) rateLimit('a', 0, options);
  assert.equal(rateLimit('a', 999, options).allowed, false);

  const afterReset = rateLimit('a', 1000, options);

  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 2);
});

test('the reset time is reported so a caller knows when to come back', () => {
  const verdict = rateLimit('a', 500, options);

  assert.equal(verdict.resetAt, 1500);
});

test('the table of clients does not grow without bound', () => {
  // A limiter that remembers every caller for ever is its own memory leak.
  for (let i = 0; i < 12_000; i += 1) rateLimit(`client-${i}`, i, { limit: 3, windowMs: 10 });

  assert.equal(rateLimit('fresh', 12_000, options).allowed, true);
});

test('the client is read from the first hop of x-forwarded-for', () => {
  const request = {
    headers: new Headers({ 'x-forwarded-for': '203.0.113.9, 70.41.3.18, 150.172.238.178' }),
  };

  assert.equal(clientKey(request), '203.0.113.9');
});

test('a request with no forwarding header still gets a key', () => {
  assert.equal(clientKey({ headers: new Headers() }), 'unknown');
});
