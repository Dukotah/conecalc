// share.js — pure serialization of ConeCalc state to/from a URL hash string.
// No DOM access: takes and returns plain strings so it runs under node tests.

import { isPhaseId, DEFAULT_PHASE_ID } from './phases.js';
import { isUnitId, DEFAULT_UNIT_ID } from './units.js';
import { normalizeEstimate } from './cone.js';

/**
 * @typedef {Object} State
 * @property {number} estimate  central estimate
 * @property {string} unit      unit id
 * @property {string} phase     phase id
 * @property {string} label     optional project label
 */

/** The canonical default state. */
export function defaultState() {
  return { estimate: 20, unit: DEFAULT_UNIT_ID, phase: DEFAULT_PHASE_ID, label: '' };
}

/**
 * Encode state into a URLSearchParams-style hash body (no leading '#').
 * @param {State} state
 * @returns {string}
 */
export function encodeState(state) {
  const p = new URLSearchParams();
  const est = normalizeEstimate(state.estimate);
  p.set('e', Number.isFinite(est) ? String(est) : '');
  p.set('u', isUnitId(state.unit) ? state.unit : DEFAULT_UNIT_ID);
  p.set('p', isPhaseId(state.phase) ? state.phase : DEFAULT_PHASE_ID);
  if (state.label && String(state.label).trim()) {
    p.set('l', String(state.label).slice(0, 120));
  }
  return p.toString();
}

/**
 * Decode a hash body (with or without leading '#') into a full State, filling
 * unknown/missing fields from defaults. Never throws.
 * @param {string} hash
 * @returns {State}
 */
export function decodeState(hash) {
  const base = defaultState();
  if (typeof hash !== 'string') return base;
  const body = hash.replace(/^#/, '');
  let p;
  try {
    p = new URLSearchParams(body);
  } catch {
    return base;
  }

  if (p.has('e')) {
    const est = normalizeEstimate(p.get('e'));
    if (Number.isFinite(est)) base.estimate = est;
  }
  if (p.has('u') && isUnitId(p.get('u'))) base.unit = p.get('u');
  if (p.has('p') && isPhaseId(p.get('p'))) base.phase = p.get('p');
  if (p.has('l')) base.label = String(p.get('l')).slice(0, 120);

  return base;
}

/**
 * Round-trip helper: normalize any partial state into a clean full State by
 * encoding then decoding it. Useful for validating user input in one place.
 * @param {Partial<State>} partial
 * @returns {State}
 */
export function normalizeState(partial) {
  const merged = { ...defaultState(), ...partial };
  return decodeState(encodeState(merged));
}
