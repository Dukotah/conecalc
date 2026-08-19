import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  UNITS,
  getUnit,
  isUnitId,
  DEFAULT_UNIT_ID,
  roundNice,
  formatNumber,
  formatWithUnit,
} from '../src/units.js';

test('DEFAULT_UNIT_ID is a real unit', () => {
  assert.ok(isUnitId(DEFAULT_UNIT_ID));
});

test('getUnit resolves and rejects', () => {
  assert.equal(getUnit('weeks').id, 'weeks');
  assert.equal(getUnit('nope'), null);
});

test('dollars unit is flagged as currency with a symbol', () => {
  const d = getUnit('dollars');
  assert.equal(d.currency, true);
  assert.equal(d.symbol, '$');
});

test('roundNice keeps integers whole', () => {
  assert.equal(roundNice(80), 80);
  assert.equal(roundNice(5), 5);
});

test('roundNice rounds large numbers to integers', () => {
  assert.equal(roundNice(250000.4), 250000);
  assert.equal(roundNice(123.6), 124);
});

test('roundNice keeps small decimals', () => {
  assert.equal(roundNice(1.2345), 1.23);
  assert.equal(roundNice(12.34), 12.3);
});

test('roundNice avoids negative zero', () => {
  assert.equal(roundNice(-0), 0);
  assert.ok(!Object.is(roundNice(0), -0));
});

test('roundNice handles non-finite input', () => {
  assert.equal(roundNice(NaN), 0);
  assert.equal(roundNice(Infinity), 0);
});

test('formatNumber inserts thousands separators', () => {
  assert.equal(formatNumber(1000), '1,000');
  assert.equal(formatNumber(250000), '250,000');
  assert.equal(formatNumber(1234567), '1,234,567');
});

test('formatNumber keeps trimmed decimals', () => {
  assert.equal(formatNumber(12.5), '12.5');
  assert.equal(formatNumber(5), '5');
});

test('formatWithUnit pluralises count units', () => {
  assert.equal(formatWithUnit(1, getUnit('weeks')), '1 week');
  assert.equal(formatWithUnit(2, getUnit('weeks')), '2 weeks');
  assert.equal(formatWithUnit(0, getUnit('days')), '0 days');
});

test('formatWithUnit renders currency with symbol and no noun', () => {
  assert.equal(formatWithUnit(250000, getUnit('dollars')), '$250,000');
  assert.equal(formatWithUnit(1, getUnit('dollars')), '$1');
});

test('formatWithUnit handles story points singular/plural', () => {
  assert.equal(formatWithUnit(1, getUnit('points')), '1 point');
  assert.equal(formatWithUnit(40, getUnit('points')), '40 points');
});

test('formatWithUnit without a unit falls back to plain number', () => {
  assert.equal(formatWithUnit(1000, null), '1,000');
});

test('all units have unique ids', () => {
  const ids = UNITS.map((u) => u.id);
  assert.equal(new Set(ids).size, ids.length);
});
