// cone.js — the pure cone-of-uncertainty math. No DOM access.
//
// Given a central estimate and a phase, compute the low/high bounds of the
// true-outcome range. Also builds the full data series needed to render the
// cone as an SVG: one band per phase across the whole lifecycle.

import { PHASES, getPhase, buildPhases } from './phases.js';

/**
 * @typedef {import('./phases.js').Phase} Phase
 */

/**
 * @typedef {Object} Band
 * @property {string} phaseId
 * @property {string} phaseName
 * @property {string} milestone
 * @property {number} order
 * @property {number} low       low bound of the true outcome
 * @property {number} high      high bound of the true outcome
 * @property {number} center    the central estimate (constant across phases)
 * @property {number} lowMult   the phase's low multiplier
 * @property {number} highMult  the phase's high multiplier
 * @property {number} spread    high − low, absolute width of the range
 * @property {number} ratio     high ÷ low, the "×N either way" factor
 * @property {boolean} current  true for the currently-selected phase
 */

// Upper bound on a central estimate. Chosen so that even the widest band
// (×4 at Concept) stays a finite, non-exponential number: 1e15 × 4 = 4e15,
// well under the 1e21 point where String() switches to exponential and far
// under Number.MAX_VALUE where multiplication overflows to Infinity. No real
// project estimate (days/weeks/months/hours/points/dollars) approaches this.
export const MAX_ESTIMATE = 1e15;

/** Sanitize an arbitrary value into a finite, non-negative, capped estimate. */
export function normalizeEstimate(value) {
  if (typeof value === 'string') {
    const trimmed = value.replace(/,/g, '').trim();
    if (trimmed === '') return NaN; // an empty field is not an estimate
    const n = Number(trimmed);
    return Number.isFinite(n) ? clampEstimate(n) : NaN;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return NaN;
  return clampEstimate(n);
}

/** Clamp a finite number into the valid estimate range [0, MAX_ESTIMATE]. */
function clampEstimate(n) {
  if (n < 0) return 0;
  if (n > MAX_ESTIMATE) return MAX_ESTIMATE;
  return n;
}

/**
 * Compute the low/high true-outcome bounds for a single phase.
 * @param {number} estimate central estimate (already numeric)
 * @param {Phase|string} phaseOrId
 * @returns {{low:number,high:number}|null} null if the phase is unknown
 */
export function boundsFor(estimate, phaseOrId) {
  const phase = typeof phaseOrId === 'string' ? getPhase(phaseOrId) : phaseOrId;
  if (!phase) return null;
  const e = Number(estimate);
  if (!Number.isFinite(e)) return null;
  return { low: e * phase.low, high: e * phase.high };
}

/**
 * Build the full band series: one entry per phase, in lifecycle order.
 * @param {number} estimate
 * @param {string} currentPhaseId
 * @param {number[]} [highMults] optional custom high multipliers, one per phase
 *   in lifecycle order; omit for McConnell's published defaults.
 * @returns {Band[]}
 */
export function buildBands(estimate, currentPhaseId, highMults) {
  const e = Number(estimate);
  // Clamp to the valid range so bands stay finite even if a caller passes a
  // huge or Infinite value that never went through normalizeEstimate.
  const center = !Number.isFinite(e) ? 0 : e < 0 ? 0 : e > MAX_ESTIMATE ? MAX_ESTIMATE : e;
  const phases = highMults ? buildPhases(highMults) : PHASES;
  return phases.map((phase) => {
    const low = center * phase.low;
    const high = center * phase.high;
    return {
      phaseId: phase.id,
      phaseName: phase.name,
      milestone: phase.milestone,
      order: phase.order,
      low,
      high,
      center,
      lowMult: phase.low,
      highMult: phase.high,
      spread: high - low,
      ratio: phase.low === 0 ? Infinity : phase.high / phase.low,
      current: phase.id === currentPhaseId,
    };
  });
}

/**
 * Compute the geometry needed to render an SVG cone.
 *
 * The cone is drawn left→right across the lifecycle. The vertical axis is
 * log-scaled around the central estimate so the ×N / ÷N bands are symmetric
 * on screen (a ×4 band is as far above the centre line as the ÷4 band is
 * below it), which is how McConnell's own figure is drawn.
 *
 * Returns normalized coordinates in [0,1]: x=0 is the earliest phase, x=1 the
 * latest; y=0 is the top (most pessimistic), y=1 the bottom (most optimistic).
 * The caller maps these onto whatever pixel viewbox it likes.
 *
 * An optional `overlay` (an earlier {estimate, phase} the user recorded before)
 * is projected onto the *same* vertical axis so the two are directly comparable
 * — "where you were vs where you are". Its bounds are expressed as ratios to the
 * current central estimate, so a bigger/older number sits higher and a wider
 * old phase spans further, exactly telling the re-estimation story.
 *
 * @param {number} estimate
 * @param {string} currentPhaseId
 * @param {number[]} [highMults]
 * @param {{estimate:number, phase:string}|null} [overlay]
 * @returns {{
 *   bands: Band[],
 *   points: {x:number, low:number, high:number, center:number}[],
 *   maxRatio: number,
 *   centerY: number,
 *   overlay: null | {x:number, low:number, high:number, center:number, band:Band}
 * }}
 */
export function buildGeometry(estimate, currentPhaseId, highMults, overlay) {
  const bands = buildBands(estimate, currentPhaseId, highMults);
  const center = bands.length ? bands[0].center : 0;

  // Collect every ratio that must fit on the axis: the phase bands themselves,
  // plus (if an overlay is present) the overlay's bounds relative to the current
  // center so an older/bigger estimate still lands inside the drawn viewport.
  const overlayBand = normalizeOverlay(overlay, highMults);
  let maxRatio = bands.reduce((m, b) => (Number.isFinite(b.ratio) && b.ratio > m ? b.ratio : m), 1);
  if (overlayBand && center > 0) {
    // How far, as a factor, the overlay's extremes sit from the current center.
    const factors = [overlayBand.high / center, overlayBand.low / center].filter(
      (f) => Number.isFinite(f) && f > 0,
    );
    for (const f of factors) {
      const away = f >= 1 ? f * f : 1 / (f * f); // square so it's a full ×N/÷N span
      if (Number.isFinite(away) && away > maxRatio) maxRatio = away;
    }
  }

  // Half the log-span, so the centre line sits exactly in the middle.
  const halfSpan = Math.log(Math.sqrt(maxRatio)) || 1;
  const centerY = 0.5;

  // Map a value's ratio-to-center onto the y axis. ratio=1 → centerY.
  const ratioToY = (ratio) => {
    if (!Number.isFinite(ratio) || ratio <= 0) return centerY;
    const off = Math.log(ratio) / (2 * halfSpan);
    return centerY - off; // larger ratio (pessimistic) => toward top (smaller y)
  };

  const n = bands.length;
  const points = bands.map((b, i) => {
    const x = n === 1 ? 0 : i / (n - 1);
    return {
      x,
      low: ratioToY(b.lowMult), // optimistic bound sits low on screen (larger y)
      high: ratioToY(b.highMult), // pessimistic bound sits high on screen (smaller y)
      center: centerY,
    };
  });

  let overlayOut = null;
  if (overlayBand && center > 0) {
    const oi = bands.findIndex((b) => b.phaseId === overlayBand.phaseId);
    const x = oi >= 0 && n > 1 ? oi / (n - 1) : 0;
    overlayOut = {
      x,
      low: ratioToY(overlayBand.low / center),
      high: ratioToY(overlayBand.high / center),
      center: ratioToY(overlayBand.center / center),
      band: overlayBand,
    };
  }

  return { bands, points, maxRatio, centerY, overlay: overlayOut };
}

/**
 * Resolve an overlay descriptor into a full Band (or null). Uses the same
 * custom-multiplier calibration as the main cone so the comparison is apples to
 * apples. Silently returns null for missing/invalid input — the overlay is
 * always optional and must never break the primary render.
 * @param {{estimate:number, phase:string}|null|undefined} overlay
 * @param {number[]} [highMults]
 * @returns {Band|null}
 */
export function normalizeOverlay(overlay, highMults) {
  if (!overlay || typeof overlay !== 'object') return null;
  const est = normalizeEstimate(overlay.estimate);
  if (!Number.isFinite(est) || est <= 0) return null;
  const phase = getPhase(overlay.phase);
  if (!phase) return null;
  const bands = buildBands(est, overlay.phase, highMults);
  return bands.find((b) => b.phaseId === overlay.phase) || null;
}

/**
 * A compact human summary for the current phase, e.g.
 * "At Initial Concept, a 20-week estimate spans 5 to 80 weeks (16× either way)."
 * The numeric formatting is left to the caller; this returns raw numbers.
 * @param {number} estimate
 * @param {string} currentPhaseId
 * @returns {Band|null}
 */
export function currentBand(estimate, currentPhaseId, highMults) {
  const bands = buildBands(estimate, currentPhaseId, highMults);
  return bands.find((b) => b.current) || null;
}
