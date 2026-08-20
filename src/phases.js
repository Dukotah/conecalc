// phases.js — the Cone of Uncertainty phase model. No DOM access.
//
// Steve McConnell's "Cone of Uncertainty" (Software Estimation: Demystifying
// the Black Art, 2006; Rapid Development, 1996) documents how the range of
// possible estimation error narrows as a project moves through its lifecycle.
//
// The multipliers below are the published figures. At each milestone the true
// outcome can fall between (estimate ÷ divisor) and (estimate × multiplier).
// McConnell publishes symmetric-in-ratio bands, e.g. at Initial Concept an
// estimate can be off by a factor of 4 high or 4 low (0.25× to 4×).
//
// Source: Steve McConnell, "Software Estimation: Demystifying the Black Art",
// Microsoft Press, 2006, Chapter 4, Figure 4-2.

/**
 * @typedef {Object} Phase
 * @property {string} id       stable identifier (used in deep links)
 * @property {string} name     short display name
 * @property {string} milestone longer milestone description
 * @property {number} low      low multiplier applied to the central estimate
 * @property {number} high     high multiplier applied to the central estimate
 * @property {number} order    position in the lifecycle, 0-based
 */

/**
 * The five published milestones of the cone, in lifecycle order.
 *
 * The `low`/`high` numbers are the *optimistic* and *pessimistic* multipliers.
 * For example Concept => an estimate of 20 spans 5 (20 × 0.25) to 80 (20 × 4).
 * @type {Phase[]}
 */
export const PHASES = [
  {
    id: 'concept',
    name: 'Initial Concept',
    milestone: 'Initial concept / feasibility',
    low: 0.25,
    high: 4.0,
    order: 0,
  },
  {
    id: 'requirements',
    name: 'Requirements Complete',
    milestone: 'Approved product definition / requirements complete',
    low: 0.5,
    high: 2.0,
    order: 1,
  },
  {
    id: 'design',
    name: 'Design Complete',
    milestone: 'Requirements complete / detailed design complete',
    low: 0.67,
    high: 1.5,
    order: 2,
  },
  {
    id: 'beta',
    name: 'Beta',
    milestone: 'Software mostly built / beta',
    low: 0.8,
    high: 1.25,
    order: 3,
  },
  {
    id: 'codecomplete',
    name: 'Code Complete',
    milestone: 'Code complete / ready to ship',
    low: 0.9,
    high: 1.1,
    order: 4,
  },
];

/** Fast id → phase lookup. */
export const PHASE_BY_ID = Object.freeze(
  PHASES.reduce((acc, p) => {
    acc[p.id] = p;
    return acc;
  }, {}),
);

/** The default phase id used when nothing is selected or an id is unknown. */
export const DEFAULT_PHASE_ID = 'concept';

/**
 * Resolve a phase by id, returning null for anything unknown.
 * @param {string} id
 * @returns {Phase|null}
 */
export function getPhase(id) {
  return PHASE_BY_ID[id] || null;
}

/**
 * True when `id` names a real phase.
 * @param {string} id
 * @returns {boolean}
 */
export function isPhaseId(id) {
  return Object.prototype.hasOwnProperty.call(PHASE_BY_ID, id);
}

// ── Custom / team-calibrated multipliers ─────────────────────────────────────
//
// The default bands above are McConnell's published symmetric figures. Teams
// whose historical accuracy differs (an agile shop that re-forecasts weekly, or
// a research group whose concept-stage guesses are wilder than 4×) can override
// the *pessimistic* high multiplier per phase. We keep the low multiplier the
// reciprocal of the high so the cone stays visually symmetric on the log axis,
// exactly like McConnell's own figure — this also means one number per phase is
// enough to describe a team's calibration.

/** Guardrail bounds on a custom high multiplier. */
export const MIN_HIGH_MULT = 1.01;
export const MAX_HIGH_MULT = 20;

/** The default high multipliers, in lifecycle order — the calibration baseline. */
export const DEFAULT_HIGH_MULTS = PHASES.map((p) => p.high);

/**
 * Sanitize one high multiplier into the valid, finite range. Non-finite or
 * out-of-range inputs clamp toward the nearest valid bound (never NaN/Infinity),
 * mirroring the defensive posture in cone.js.
 * @param {*} value
 * @param {number} fallback default to use when the value is unusable
 * @returns {number}
 */
export function normalizeHighMult(value, fallback) {
  const base = Number.isFinite(fallback) ? fallback : 2;
  // An empty / missing slot means "keep the default", not "0".
  if (value === '' || value === null || value === undefined) return base;
  if (typeof value === 'string' && value.trim() === '') return base;
  const n = Number(value);
  if (!Number.isFinite(n)) return base;
  if (n < MIN_HIGH_MULT) return MIN_HIGH_MULT;
  if (n > MAX_HIGH_MULT) return MAX_HIGH_MULT;
  return n;
}

/**
 * Build a phase set from an array of custom high multipliers (one per phase, in
 * lifecycle order). Missing/short arrays fall back to the McConnell default for
 * that phase. The returned phases are shaped exactly like the built-ins so every
 * downstream consumer (cone.js, svg.js) works unchanged.
 *
 * @param {number[]|null|undefined} highMults
 * @returns {Phase[]}
 */
export function buildPhases(highMults) {
  if (!Array.isArray(highMults)) return PHASES;
  return PHASES.map((p, i) => {
    const high = normalizeHighMult(highMults[i], p.high);
    return { ...p, high, low: 1 / high };
  });
}

/**
 * True when a custom-multiplier array is meaningfully different from the
 * published defaults (used to decide whether to encode it into the share link).
 * Tolerates tiny floating-point noise.
 * @param {number[]|null|undefined} highMults
 * @returns {boolean}
 */
export function isCustomMults(highMults) {
  if (!Array.isArray(highMults)) return false;
  return DEFAULT_HIGH_MULTS.some((def, i) => {
    const v = normalizeHighMult(highMults[i], def);
    return Math.abs(v - def) > 1e-9;
  });
}
