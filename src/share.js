// share.js — pure serialization of ConeCalc state to/from a URL hash string.
// No DOM access: takes and returns plain strings so it runs under node tests.

import {
  isPhaseId,
  DEFAULT_PHASE_ID,
  DEFAULT_HIGH_MULTS,
  normalizeHighMult,
  isCustomMults,
} from './phases.js';
import { isUnitId, DEFAULT_UNIT_ID } from './units.js';
import { normalizeEstimate } from './cone.js';

/**
 * @typedef {Object} State
 * @property {number} estimate  central estimate
 * @property {string} unit      unit id
 * @property {string} phase     phase id
 * @property {string} label     optional project label
 * @property {number[]|null} mults  optional custom high multipliers per phase
 * @property {{estimate:number,phase:string}|null} prior  optional earlier estimate
 */

/**
 * The canonical default state. `mults` and `prior` are intentionally absent (not
 * set to null) so a plain single-estimate state stays byte-identical to v1.0 and
 * round-trips through deepEqual unchanged.
 */
export function defaultState() {
  return { estimate: 20, unit: DEFAULT_UNIT_ID, phase: DEFAULT_PHASE_ID, label: '' };
}

/**
 * Encode state into a URLSearchParams-style hash body (no leading '#').
 * Custom multipliers (`m`) and an earlier estimate (`pe`/`pp`) are only written
 * when meaningfully present, so unchanged single-estimate links stay identical
 * to v1.0 — full backward compatibility.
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
  // Custom multipliers: only when they differ from the McConnell defaults.
  if (isCustomMults(state.mults)) {
    const clean = DEFAULT_HIGH_MULTS.map((def, i) => normalizeHighMult(state.mults[i], def));
    p.set('m', clean.map((v) => roundMult(v)).join(','));
  }
  // Earlier estimate overlay.
  if (state.prior && typeof state.prior === 'object') {
    const pe = normalizeEstimate(state.prior.estimate);
    if (Number.isFinite(pe) && pe > 0 && isPhaseId(state.prior.phase)) {
      p.set('pe', String(pe));
      p.set('pp', state.prior.phase);
    }
  }
  return p.toString();
}

/** Round a multiplier to at most 3 decimals for a compact, stable hash. */
function roundMult(v) {
  return Math.round(Number(v) * 1000) / 1000;
}

/**
 * Parse the compact `m` multiplier list into a normalized per-phase array, or
 * null when absent/unusable. Never throws.
 * @param {string|null} raw
 * @returns {number[]|null}
 */
export function parseMults(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const parts = raw.split(',');
  const out = DEFAULT_HIGH_MULTS.map((def, i) => normalizeHighMult(parts[i], def));
  return isCustomMults(out) ? out : null;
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

  if (p.has('m')) {
    const mults = parseMults(p.get('m'));
    if (mults) base.mults = mults;
  }

  if (p.has('pe') && p.has('pp')) {
    const pe = normalizeEstimate(p.get('pe'));
    const pp = p.get('pp');
    if (Number.isFinite(pe) && pe > 0 && isPhaseId(pp)) {
      base.prior = { estimate: pe, phase: pp };
    }
  }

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
