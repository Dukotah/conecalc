import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeEstimate,
  boundsFor,
  buildBands,
  buildGeometry,
  currentBand,
} from '../src/cone.js';

test('normalizeEstimate parses numbers and numeric strings', () => {
  assert.equal(normalizeEstimate(20), 20);
  assert.equal(normalizeEstimate('20'), 20);
  assert.equal(normalizeEstimate('12.5'), 12.5);
});

test('normalizeEstimate strips thousands commas', () => {
  assert.equal(normalizeEstimate('1,000'), 1000);
  assert.equal(normalizeEstimate('250,000'), 250000);
});

test('normalizeEstimate clamps negatives to zero', () => {
  assert.equal(normalizeEstimate(-5), 0);
  assert.equal(normalizeEstimate('-100'), 0);
});

test('normalizeEstimate returns NaN for garbage', () => {
  assert.ok(Number.isNaN(normalizeEstimate('abc')));
  assert.ok(Number.isNaN(normalizeEstimate('')));
});

test('boundsFor computes concept range correctly', () => {
  const b = boundsFor(20, 'concept');
  assert.equal(b.low, 5); // 20 * 0.25
  assert.equal(b.high, 80); // 20 * 4
});

test('boundsFor works with a phase object too', () => {
  const b = boundsFor(10, { low: 0.5, high: 2 });
  assert.equal(b.low, 5);
  assert.equal(b.high, 20);
});

test('boundsFor returns null for unknown phase id', () => {
  assert.equal(boundsFor(20, 'bogus'), null);
});

test('boundsFor returns null for non-finite estimate', () => {
  assert.equal(boundsFor(NaN, 'concept'), null);
});

test('boundsFor on zero estimate yields zero range', () => {
  const b = boundsFor(0, 'concept');
  assert.equal(b.low, 0);
  assert.equal(b.high, 0);
});

test('buildBands returns one band per phase, marks the current one', () => {
  const bands = buildBands(20, 'requirements');
  assert.equal(bands.length, 5);
  const cur = bands.filter((b) => b.current);
  assert.equal(cur.length, 1);
  assert.equal(cur[0].phaseId, 'requirements');
});

test('buildBands center is constant across phases', () => {
  const bands = buildBands(42, 'design');
  for (const b of bands) assert.equal(b.center, 42);
});

test('buildBands ratio equals high/low multiplier ratio', () => {
  const bands = buildBands(100, 'concept');
  const concept = bands.find((b) => b.phaseId === 'concept');
  assert.equal(concept.ratio, 16);
  const cc = bands.find((b) => b.phaseId === 'codecomplete');
  assert.ok(Math.abs(cc.ratio - 1.1 / 0.9) < 1e-9);
});

test('buildBands spread narrows monotonically for a fixed estimate', () => {
  const bands = buildBands(50, 'concept');
  for (let i = 1; i < bands.length; i++) {
    assert.ok(bands[i].spread < bands[i - 1].spread);
  }
});

test('buildBands with no valid estimate treats center as 0', () => {
  const bands = buildBands(NaN, 'concept');
  assert.equal(bands[0].center, 0);
  assert.equal(bands[0].low, 0);
  assert.equal(bands[0].high, 0);
});

test('buildGeometry returns normalized points across the lifecycle', () => {
  const g = buildGeometry(20, 'concept');
  assert.equal(g.points.length, 5);
  assert.equal(g.points[0].x, 0);
  assert.equal(g.points[4].x, 1);
});

test('buildGeometry high edge sits above center (smaller y)', () => {
  const g = buildGeometry(20, 'concept');
  for (const pt of g.points) {
    assert.ok(pt.high <= pt.center + 1e-9, 'pessimistic bound should be at or above center');
    assert.ok(pt.low >= pt.center - 1e-9, 'optimistic bound should be at or below center');
  }
});

test('buildGeometry center line is flat at 0.5', () => {
  const g = buildGeometry(33, 'beta');
  for (const pt of g.points) assert.equal(pt.center, 0.5);
});

test('buildGeometry maxRatio is the widest (concept) band', () => {
  const g = buildGeometry(20, 'design');
  assert.equal(g.maxRatio, 16);
});

test('buildGeometry cone narrows toward the right', () => {
  const g = buildGeometry(20, 'concept');
  const widthAt = (i) => g.points[i].low - g.points[i].high;
  assert.ok(widthAt(0) > widthAt(4), 'left edge should be wider than right edge');
});

test('currentBand returns the selected phase band', () => {
  const b = currentBand(20, 'beta');
  assert.equal(b.phaseId, 'beta');
  assert.equal(b.low, 16); // 20 * 0.8
  assert.equal(b.high, 25); // 20 * 1.25
});

test('currentBand returns null-ish for unknown phase', () => {
  const b = currentBand(20, 'nope');
  assert.equal(b, null);
});
