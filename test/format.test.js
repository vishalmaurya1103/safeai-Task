import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatAxis, formatParts, formatValue } from '../lib/format.js';

test('a figure carries its unit, and a percentage keeps its sign tight', () => {
  assert.equal(formatValue(1204, 'count'), '1,204');
  assert.equal(formatValue(1.2345, 'percent'), '1.23%');
  assert.equal(formatValue(431.7, 'ms'), '432 ms');
  assert.equal(formatValue(81.4, 'currency'), '$81.40');
});

test('nothing recorded reads as nothing, never as zero', () => {
  for (const format of ['count', 'percent', 'ms', 'currency']) {
    assert.equal(formatValue(null, format), '—', `${format} should not invent a zero`);
    assert.equal(formatValue(undefined, format), '—');
    assert.deepEqual(formatParts(null, format), { prefix: '', figure: '—', unit: '' });
  }
});

test('the split form and the joined form describe the same number', () => {
  const { prefix, figure, unit } = formatParts(2500, 'currency');

  assert.equal(prefix, '$');
  assert.equal(figure, '2,500.00');
  assert.equal(unit, '');
  assert.equal(formatValue(2500, 'currency'), `${prefix}${figure}${unit}`);
});

test('axis labels are compact, because the axis is read at a glance', () => {
  assert.equal(formatAxis(1_500_000, 'count'), '1.5M');
  assert.equal(formatAxis(2500, 'count'), '2.5k');
  assert.equal(formatAxis(250, 'ms'), '250');
  assert.equal(formatAxis(0, 'currency'), '$0');
});
