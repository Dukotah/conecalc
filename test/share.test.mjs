import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeState, decodeState, defaultState, normalizeState } from '../src/share.js';

test('defaultState is a sensible concept-phase default', () => {
  const s = defaultState();
  assert.equal(s.phase, 'concept');
  assert.equal(s.estimate, 20);
  assert.equal(s.label, '');
  assert.ok(s.unit);
});

test('encode then decode round-trips a full state', () => {
  const s = { estimate: 12, unit: 'weeks', phase: 'requirements', label: 'New app' };
  const back = decodeState('#' + encodeState(s));
  assert.deepEqual(back, s);
});

test('decodeState fills defaults for a missing hash', () => {
  assert.deepEqual(decodeState(''), defaultState());
  assert.deepEqual(decodeState('#'), defaultState());
});

test('decodeState tolerates a non-string argument', () => {
  assert.deepEqual(decodeState(undefined), defaultState());
  assert.deepEqual(decodeState(null), defaultState());
});

test('decodeState ignores unknown phase/unit ids, keeping defaults', () => {
  const s = decodeState('#e=10&u=bogus&p=bogus');
  assert.equal(s.estimate, 10);
  assert.equal(s.unit, defaultState().unit);
  assert.equal(s.phase, 'concept');
});

test('decodeState clamps negative estimate to zero', () => {
  const s = decodeState('#e=-40&p=design');
  assert.equal(s.estimate, 0);
  assert.equal(s.phase, 'design');
});

test('decodeState ignores non-numeric estimate', () => {
  const s = decodeState('#e=abc');
  assert.equal(s.estimate, defaultState().estimate);
});

test('encodeState leaves out an empty label', () => {
  const s = encodeState({ estimate: 5, unit: 'days', phase: 'beta', label: '   ' });
  assert.ok(!s.includes('l='));
});

test('encodeState includes a non-empty label', () => {
  const s = encodeState({ estimate: 5, unit: 'days', phase: 'beta', label: 'Hi' });
  assert.ok(s.includes('l=Hi'));
});

test('label is length-capped to 120 chars on decode', () => {
  const long = 'x'.repeat(400);
  const s = decodeState('#l=' + long + '&p=concept');
  assert.equal(s.label.length, 120);
});

test('encodeState falls back to defaults for invalid unit/phase', () => {
  const s = encodeState({ estimate: 3, unit: 'nope', phase: 'nope', label: '' });
  const params = new URLSearchParams(s);
  assert.equal(params.get('u'), defaultState().unit);
  assert.equal(params.get('p'), 'concept');
});

test('label with special characters survives a round-trip', () => {
  const label = 'A & B <project> "v2"';
  const back = decodeState('#' + encodeState({ estimate: 1, unit: 'days', phase: 'beta', label }));
  assert.equal(back.label, label);
});

test('normalizeState cleans a partial input', () => {
  const s = normalizeState({ estimate: '1,500', phase: 'design' });
  assert.equal(s.estimate, 1500);
  assert.equal(s.phase, 'design');
  assert.equal(s.unit, defaultState().unit);
});

test('decodeState handles hash without leading number keys gracefully', () => {
  const s = decodeState('#p=codecomplete');
  assert.equal(s.phase, 'codecomplete');
  assert.equal(s.estimate, defaultState().estimate);
});
