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
