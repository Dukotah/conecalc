import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPhases,
  normalizeHighMult,
  isCustomMults,
  DEFAULT_HIGH_MULTS,
  MIN_HIGH_MULT,
  MAX_HIGH_MULT,
  PHASES,
} from '../src/phases.js';
import { buildBands, buildGeometry, currentBand } from '../src/cone.js';

test('DEFAULT_HIGH_MULTS matches the published high multipliers', () => {
  assert.deepEqual(DEFAULT_HIGH_MULTS, [4, 2, 1.5, 1.25, 1.1]);
});

test('buildPhases without an override returns the default PHASES', () => {
  assert.equal(buildPhases(undefined), PHASES);
  assert.equal(buildPhases(null), PHASES);
  assert.equal(buildPhases('nope'), PHASES);
});

test('buildPhases applies overrides and keeps low as the reciprocal', () => {
  const phases = buildPhases([3, 2, 1.5, 1.25, 1.1]);
  assert.equal(phases[0].high, 3);
  assert.ok(Math.abs(phases[0].low - 1 / 3) < 1e-12);
  // Untouched entries keep their defaults.
  assert.equal(phases[4].high, 1.1);
});

test('buildPhases falls back per-slot for short/sparse arrays', () => {
  const phases = buildPhases([5]); // only first overridden
  assert.equal(phases[0].high, 5);
  assert.equal(phases[1].high, DEFAULT_HIGH_MULTS[1]);
});

test('normalizeHighMult clamps into the guarded range and never returns NaN', () => {
  assert.equal(normalizeHighMult(0.5, 2), MIN_HIGH_MULT);
  assert.equal(normalizeHighMult(999, 2), MAX_HIGH_MULT);
  assert.equal(normalizeHighMult(Infinity, 2), 2);
  assert.equal(normalizeHighMult(NaN, 2), 2);
  assert.equal(normalizeHighMult('abc', 3), 3);
  assert.equal(normalizeHighMult('3.5', 2), 3.5);
});

test('isCustomMults is false for the defaults and true for a real change', () => {
  assert.equal(isCustomMults(DEFAULT_HIGH_MULTS), false);
  assert.equal(isCustomMults([4, 2, 1.5, 1.25, 1.1]), false);
  assert.equal(isCustomMults([4, 2, 1.5, 1.25, 1.2]), true);
  assert.equal(isCustomMults(null), false);
});

test('isCustomMults tolerates floating-point noise', () => {
  assert.equal(isCustomMults([4 + 1e-12, 2, 1.5, 1.25, 1.1]), false);
});

test('buildBands honors custom multipliers', () => {
  const bands = buildBands(20, 'concept', [3, 2, 1.5, 1.25, 1.1]);
  const concept = bands.find((b) => b.phaseId === 'concept');
  assert.equal(concept.high, 60); // 20 * 3
  assert.ok(Math.abs(concept.low - 20 / 3) < 1e-9);
});

test('buildBands still narrows monotonically with sane custom bands', () => {
  const bands = buildBands(50, 'concept', [6, 3, 2, 1.4, 1.15]);
  for (let i = 1; i < bands.length; i++) {
    assert.ok(bands[i].spread < bands[i - 1].spread);
  }
});

test('custom multipliers never produce NaN/Infinity even at extremes', () => {
  const bands = buildBands(1e15, 'concept', [MAX_HIGH_MULT, 2, 1.5, 1.25, 1.1]);
  for (const b of bands) {
    assert.ok(Number.isFinite(b.low));
    assert.ok(Number.isFinite(b.high));
    assert.ok(b.high >= b.low);
  }
});

test('buildGeometry and currentBand accept custom multipliers', () => {
  const g = buildGeometry(20, 'concept', [3, 2, 1.5, 1.25, 1.1]);
  assert.equal(g.points.length, 5);
  assert.equal(g.maxRatio, 9); // 3 * 3
  const b = currentBand(20, 'concept', [3, 2, 1.5, 1.25, 1.1]);
  assert.equal(b.high, 60);
});
