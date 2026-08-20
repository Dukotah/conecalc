// confidence.js — maps a phase's uncertainty band to plain-English confidence
// language. Pure, no DOM access, so it runs under node tests.
//
// HONESTY NOTE: McConnell's cone gives a *range of estimation error* at each
// milestone, not a formal statistical confidence interval. His figures describe
// the observed high/low bounds of outcomes for projects at that milestone — i.e.
// essentially all similar projects that were re-estimated at that point landed
// inside the band. We therefore label each band as an approximate "~X in Y
// projects land in this range" spread and keep the caveat visible in the UI.
// This is an interpretation aid, not a claim of a 95% Gaussian CI.

/**
 * @typedef {Object} ConfidenceLabel
 * @property {number} pct       coarse confidence percentage (68/90/95…)
 * @property {string} band      e.g. "~90%"
 * @property {string} odds      plain-odds phrasing, e.g. "about 9 in 10"
 * @property {string} tail      the residual-risk phrasing, e.g. "roughly 1 in 10"
 */

/**
 * Map a phase's high/low ratio (high ÷ low, the "×N either way" factor) to a
 * coarse confidence framing. Tighter bands correspond to milestones where more
 * is known, so we describe them with higher informal confidence. The mapping is
 * monotonic in the ratio and source-anchored to McConnell's five milestones:
 *
 *   Concept        ratio 16    → widest, ~68% framing
 *   Requirements   ratio 4     → ~80%
 *   Design         ratio ~2.24 → ~90%
 *   Beta           ratio ~1.56 → ~90%
 *   Code Complete  ratio ~1.22 → ~95%
 *
 * @param {number} ratio  high ÷ low for the phase
 * @returns {ConfidenceLabel}
 */
export function confidenceForRatio(ratio) {
  const r = Number(ratio);
  // Non-finite / degenerate ratios (e.g. a divide-by-zero band) get the widest,
  // most cautious framing rather than a bogus high-confidence claim.
  if (!Number.isFinite(r) || r <= 1) {
    return label(68);
  }
  if (r >= 8) return label(68);
  if (r >= 3) return label(80);
  if (r >= 2) return label(90);
  if (r >= 1.4) return label(90);
  return label(95);
}

/** Build a ConfidenceLabel from a coarse percentage. */
function label(pct) {
  const tailPct = 100 - pct;
  return {
    pct,
    band: `~${pct}%`,
    odds: oddsPhrase(pct),
    tail: oddsPhrase(tailPct),
  };
}

/**
 * Turn a percentage into a plain "about N in M" phrase people can act on.
 * @param {number} pct
 * @returns {string}
 */
export function oddsPhrase(pct) {
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const table = {
    5: 'about 1 in 20',
    10: 'about 1 in 10',
    20: 'about 1 in 5',
    32: 'about 1 in 3',
    68: 'about 2 in 3',
    80: 'about 4 in 5',
    90: 'about 9 in 10',
    95: 'about 19 in 20',
  };
  if (table[p]) return table[p];
  // Fall back to a reduced fraction out of 100 → nearest simple "n in m".
  if (p === 0) return 'almost none';
  if (p === 100) return 'nearly all';
  return `about ${p} in 100`;
}

/**
 * A probability-framed restatement of a band, suitable as a headline sentence:
 * "At Design Complete, ~90% of similar projects land between 30 and 45 weeks —
 * that leaves roughly 1 in 10 outside it."
 *
 * Numeric formatting is injected by the caller (so this stays unit-agnostic and
 * pure): pass already-formatted low/high strings.
 *
 * @param {Object} args
 * @param {string} args.phaseName
 * @param {string} args.lowText   formatted optimistic bound, e.g. "30 weeks"
 * @param {string} args.highText  formatted pessimistic bound, e.g. "45 weeks"
 * @param {number} args.ratio     high ÷ low for the phase
 * @returns {string}
 */
export function confidenceSentence({ phaseName, lowText, highText, ratio }) {
  const c = confidenceForRatio(ratio);
  return (
    `At ${phaseName}, ${c.band} of comparable projects land between ` +
    `${lowText} and ${highText} — that leaves ${c.tail} outside it.`
  );
}
