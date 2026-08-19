import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHASES, PHASE_BY_ID, DEFAULT_PHASE_ID, getPhase, isPhaseId } from '../src/phases.js';

test('exports exactly the five published phases in lifecycle order', () => {
  assert.equal(PHASES.length, 5);
  assert.deepEqual(
    PHASES.map((p) => p.id),
    ['concept', 'requirements', 'design', 'beta', 'codecomplete'],
  );
  PHASES.forEach((p, i) => assert.equal(p.order, i));
});

test('Concept phase uses McConnell 4x / 0.25x multipliers', () => {
  const c = getPhase('concept');
  assert.equal(c.high, 4.0);
  assert.equal(c.low, 0.25);
  // 4x and 1/4x are reciprocals => 16x span.
  assert.equal(c.high / c.low, 16);
});

test('Requirements phase is 2x / 0.5x', () => {
  const r = getPhase('requirements');
  assert.equal(r.high, 2.0);
  assert.equal(r.low, 0.5);
  assert.equal(r.high / r.low, 4);
});

test('Design phase is 1.5x / ~0.67x', () => {
  const d = getPhase('design');
  assert.equal(d.high, 1.5);
  assert.equal(d.low, 0.67);
});

test('Beta phase is 1.25x / 0.8x (exact reciprocals)', () => {
  const b = getPhase('beta');
  assert.equal(b.high, 1.25);
  assert.equal(b.low, 0.8);
  assert.equal(b.high * b.low, 1);
});

test('Code Complete phase is the tightest band', () => {
  const cc = getPhase('codecomplete');
  assert.equal(cc.high, 1.1);
  assert.equal(cc.low, 0.9);
});

test('bands strictly narrow across the lifecycle', () => {
  for (let i = 1; i < PHASES.length; i++) {
    const prev = PHASES[i - 1].high / PHASES[i - 1].low;
    const cur = PHASES[i].high / PHASES[i].low;
    assert.ok(cur < prev, `phase ${PHASES[i].id} should be tighter than ${PHASES[i - 1].id}`);
  }
});

test('every low multiplier < 1 and high > 1', () => {
  for (const p of PHASES) {
    assert.ok(p.low < 1, `${p.id} low`);
    assert.ok(p.high > 1, `${p.id} high`);
  }
});

test('getPhase returns null for unknown id', () => {
  assert.equal(getPhase('nope'), null);
  assert.equal(getPhase(''), null);
  assert.equal(getPhase(undefined), null);
});

test('isPhaseId distinguishes real ids', () => {
  assert.ok(isPhaseId('concept'));
  assert.ok(isPhaseId('codecomplete'));
  assert.ok(!isPhaseId('CONCEPT'));
  assert.ok(!isPhaseId('toString'));
});

test('DEFAULT_PHASE_ID is a real phase', () => {
  assert.ok(isPhaseId(DEFAULT_PHASE_ID));
  assert.equal(DEFAULT_PHASE_ID, 'concept');
});

test('PHASE_BY_ID is frozen and complete', () => {
  assert.ok(Object.isFrozen(PHASE_BY_ID));
  assert.equal(Object.keys(PHASE_BY_ID).length, 5);
});
