// svg.js — pure SVG-string generation for the cone chart. No DOM access.
//
// index.html injects this string via a sanitized path (all dynamic text is
// numeric or comes from the fixed phase table, never raw user input), so the
// module can build markup as strings safely and still be unit-tested in node.

import { buildGeometry } from './cone.js';
import { formatWithUnit, roundNice } from './units.js';
import { getUnit } from './units.js';
import { confidenceForRatio, confidenceSentence } from './confidence.js';

/** Escape the few characters that matter inside SVG/XML text nodes. */
export function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DEFAULTS = {
  width: 720,
  height: 420,
  padLeft: 64,
  padRight: 24,
  padTop: 28,
  padBottom: 56,
};

/**
 * Build the complete <svg> markup for the cone.
 * @param {number} estimate
 * @param {string} phaseId  the currently-selected phase
 * @param {string} unitId
 * @param {object} [opts]
 * @param {number[]} [opts.highMults] custom high multipliers (per phase)
 * @param {{estimate:number,phase:string}} [opts.overlay] an earlier estimate
 * @returns {string} SVG markup
 */
export function buildConeSVG(estimate, phaseId, unitId, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const unit = getUnit(unitId);
  const { bands, points, overlay } = buildGeometry(estimate, phaseId, o.highMults, o.overlay);

  const plotW = o.width - o.padLeft - o.padRight;
  const plotH = o.height - o.padTop - o.padBottom;

  // Map normalized coords (x,y in [0,1]) to pixel space.
  const px = (x) => o.padLeft + x * plotW;
  const py = (y) => o.padTop + y * plotH;

  // Upper edge = pessimistic (high) bound, lower edge = optimistic (low) bound.
  const upper = points.map((pt) => `${px(pt.x).toFixed(1)},${py(pt.high).toFixed(1)}`);
  const lower = points.map((pt) => `${px(pt.x).toFixed(1)},${py(pt.low).toFixed(1)}`);
  const conePoly = [...upper, ...lower.reverse()].join(' ');

  const centerLine = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${px(pt.x).toFixed(1)} ${py(pt.center).toFixed(1)}`)
    .join(' ');

  // A vertical marker + emphasized band at the current phase.
  const curIdx = bands.findIndex((b) => b.current);
  const curX = curIdx >= 0 ? px(points[curIdx].x) : px(0);
  const curHighY = curIdx >= 0 ? py(points[curIdx].high) : py(0);
  const curLowY = curIdx >= 0 ? py(points[curIdx].low) : py(1);

  // X-axis phase labels.
  const xLabels = bands
    .map((b, i) => {
      const x = px(points[i].x);
      const emphasis = b.current ? ' class="axis-label current"' : ' class="axis-label"';
      return `<text x="${x.toFixed(1)}" y="${(o.height - o.padBottom + 20).toFixed(
        1,
      )}" text-anchor="middle"${emphasis}>${escapeXml(b.phaseName)}</text>`;
    })
    .join('\n    ');

  // Grid ticks at the current-phase bounds (high, center, low).
  const cur = bands[curIdx] || bands[0];
  const yTick = (yNorm, value, cls) =>
    `<g class="${cls}">` +
    `<line x1="${o.padLeft}" y1="${py(yNorm).toFixed(1)}" x2="${(o.width - o.padRight).toFixed(
      1,
    )}" y2="${py(yNorm).toFixed(1)}" class="grid" />` +
    `<text x="${(o.padLeft - 8).toFixed(1)}" y="${(py(yNorm) + 4).toFixed(
      1,
    )}" text-anchor="end" class="ytick">${escapeXml(formatWithUnit(value, unit))}</text>` +
    `</g>`;

  const curPt = points[curIdx] || points[0];
  const yTicks = [
    yTick(curPt.high, cur.high, 'tick-high'),
    yTick(curPt.center, cur.center, 'tick-center'),
    yTick(curPt.low, cur.low, 'tick-low'),
  ].join('\n    ');

  // Optional overlay: an earlier, usually wider estimate the user recorded
  // before. Drawn as a translucent marker + delta line to the current center so
  // the "where you were → where you are" narrowing is visible at a glance.
  let overlayMarkup = '';
  if (overlay) {
    const ox = px(overlay.x);
    const oHigh = py(overlay.high);
    const oLow = py(overlay.low);
    const oCenter = py(overlay.center);
    overlayMarkup =
      `<g class="overlay-group">` +
      `<line x1="${ox.toFixed(1)}" y1="${oHigh.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oLow.toFixed(
        1,
      )}" class="overlay-marker" />` +
      `<line x1="${ox.toFixed(1)}" y1="${oCenter.toFixed(1)}" x2="${curX.toFixed(
        1,
      )}" y2="${py(curPt.center).toFixed(1)}" class="overlay-delta" />` +
      `<circle cx="${ox.toFixed(1)}" cy="${oCenter.toFixed(1)}" r="4" class="overlay-dot" />` +
      `<text x="${ox.toFixed(1)}" y="${(oHigh - 8).toFixed(
        1,
      )}" text-anchor="middle" class="overlay-label">then</text>` +
      `</g>`;
  }

  return `<svg viewBox="0 0 ${o.width} ${o.height}" width="100%" role="img" aria-label="Cone of uncertainty chart" class="cone-svg" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="coneFill" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="var(--cone-wide, #f0a500)" stop-opacity="0.30" />
      <stop offset="1" stop-color="var(--cone-narrow, #2b8a3e)" stop-opacity="0.30" />
    </linearGradient>
  </defs>
  <g class="grid-group">
    ${yTicks}
  </g>
  <polygon points="${conePoly}" fill="url(#coneFill)" stroke="none" class="cone-band" />
  <path d="${centerLine}" class="center-line" fill="none" />
  <line x1="${curX.toFixed(1)}" y1="${curHighY.toFixed(1)}" x2="${curX.toFixed(
    1,
  )}" y2="${curLowY.toFixed(1)}" class="current-marker" />
  <circle cx="${curX.toFixed(1)}" cy="${curHighY.toFixed(1)}" r="4" class="dot dot-high" />
  <circle cx="${curX.toFixed(1)}" cy="${curLowY.toFixed(1)}" r="4" class="dot dot-low" />
  ${overlayMarkup}
  <g class="x-axis">
    ${xLabels}
  </g>
</svg>`;
}

/**
 * A short caption sentence for the current band, e.g.
 * "At Requirements Complete, a 20-week estimate spans 10 to 40 weeks."
 * @param {import('./cone.js').Band} band
 * @param {string} unitId
 * @returns {string}
 */
export function bandSentence(band, unitId) {
  if (!band) return '';
  const unit = getUnit(unitId);
  const est = formatWithUnit(band.center, unit);
  const lo = formatWithUnit(band.low, unit);
  const hi = formatWithUnit(band.high, unit);
  const ratio = Number.isFinite(band.ratio) ? roundNice(band.ratio) : '∞';
  return `At ${band.phaseName}, a ${est} estimate spans ${lo} to ${hi} (${ratio}× either way).`;
}

/**
 * A probability-framed restatement of the current band that stakeholders can
 * act on, e.g. "At Design Complete, ~90% of comparable projects land between
 * 30 weeks and 45 weeks — that leaves about 1 in 10 outside it."
 *
 * See confidence.js for the honesty caveat: McConnell's cone is a range of
 * observed estimation error, framed here as informal confidence, not a formal
 * statistical CI.
 * @param {import('./cone.js').Band} band
 * @param {string} unitId
 * @returns {string}
 */
export function confidenceBandSentence(band, unitId) {
  if (!band) return '';
  const unit = getUnit(unitId);
  return confidenceSentence({
    phaseName: band.phaseName,
    lowText: formatWithUnit(band.low, unit),
    highText: formatWithUnit(band.high, unit),
    ratio: band.ratio,
  });
}

/**
 * The coarse confidence label ("~90%") for a band — handy for chips/annotations.
 * @param {import('./cone.js').Band} band
 * @returns {string}
 */
export function bandConfidenceLabel(band) {
  if (!band) return '';
  return confidenceForRatio(band.ratio).band;
}
