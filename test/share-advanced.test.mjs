import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeState, decodeState, defaultState, parseMults } from '../src/share.js';

test('a plain single-estimate state stays byte-identical to v1.0 (no m/pe/pp keys)', () => {
  const s = encodeState({ estimate: 12, unit: 'weeks', phase: 'requirements', label: 'App' });
  assert.ok(!s.includes('m='));
  assert.ok(!s.includes('pe='));
  assert.ok(!s.includes('pp='));
});

test('default multipliers are not encoded', () => {
  const s = encodeState({
    estimate: 12,
    unit: 'weeks',
    phase: 'concept',
    label: '',
    mults: [4, 2, 1.5, 1.25, 1.1],
  });
  assert.ok(!s.includes('m='));
});

test('custom multipliers round-trip through encode/decode', () => {
  const mults = [3, 2, 1.5, 1.25, 1.1];
  const enc = encodeState({ estimate: 20, unit: 'weeks', phase: 'concept', label: '', mults });
  assert.ok(enc.includes('m='));
  const back = decodeState('#' + enc);
  assert.deepEqual(back.mults, mults);
});

test('decodeState ignores a malformed multiplier list', () => {
  const s = decodeState('#e=20&p=concept&m=abc,,,,');
  assert.ok(!s.mults); // parses to defaults -> treated as absent
});

test('decodeState clamps out-of-range custom multipliers', () => {
  const s = decodeState('#e=20&p=concept&m=999,2,1.5,1.25,1.1');
  assert.ok(s.mults);
  assert.equal(s.mults[0], 20); // MAX_HIGH_MULT
});

test('parseMults returns null for defaults or empty', () => {
  assert.equal(parseMults(''), null);
  assert.equal(parseMults('4,2,1.5,1.25,1.1'), null);
  assert.equal(parseMults(null), null);
  assert.deepEqual(parseMults('3,2,1.5,1.25,1.1'), [3, 2, 1.5, 1.25, 1.1]);
});

test('earlier-estimate overlay round-trips through encode/decode', () => {
  const prior = { estimate: 12, phase: 'concept' };
  const enc = encodeState({ estimate: 20, unit: 'weeks', phase: 'design', label: '', prior });
  assert.ok(enc.includes('pe=12'));
  assert.ok(enc.includes('pp=concept'));
  const back = decodeState('#' + enc);
  assert.deepEqual(back.prior, prior);
});

test('an invalid prior is dropped, not encoded', () => {
  const enc = encodeState({
    estimate: 20,
    unit: 'weeks',
    phase: 'design',
    label: '',
    prior: { estimate: 0, phase: 'concept' },
  });
  assert.ok(!enc.includes('pe='));
});

test('decodeState ignores a prior with an unknown phase', () => {
  const s = decodeState('#e=20&p=design&pe=12&pp=bogus');
  assert.ok(!s.prior);
});

test('decodeState never throws on hostile advanced hashes', () => {
  for (const h of [
    '#m=' + 'x'.repeat(9999),
    '#pe=NaN&pp=concept',
    '#m=,,,,,,,,&pe=&pp=',
    '#m=Infinity,-1,1e999,,,',
  ]) {
    const s = decodeState(h);
    assert.ok(Number.isFinite(s.estimate));
    if (s.mults) {
      for (const m of s.mults) assert.ok(Number.isFinite(m));
    }
  }
});

test('full advanced state round-trips together', () => {
  const state = {
    estimate: 20,
    unit: 'weeks',
    phase: 'design',
    label: 'Checkout',
    mults: [6, 3, 2, 1.4, 1.15],
    prior: { estimate: 40, phase: 'concept' },
  };
  const back = decodeState('#' + encodeState(state));
  assert.equal(back.estimate, 20);
  assert.equal(back.phase, 'design');
  assert.equal(back.label, 'Checkout');
  assert.deepEqual(back.mults, state.mults);
  assert.deepEqual(back.prior, state.prior);
});
