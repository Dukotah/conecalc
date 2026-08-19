// units.js — estimate units and human-readable number formatting. No DOM.

/**
 * @typedef {Object} Unit
 * @property {string} id       stable identifier (used in deep links)
 * @property {string} label    dropdown label
 * @property {string} singular singular noun ("day")
 * @property {string} plural   plural noun ("days")
 * @property {boolean} currency true when the value is money, not a count
 * @property {string} [symbol] currency symbol, when currency
 */

/** @type {Unit[]} */
export const UNITS = [
  { id: 'days', label: 'Days', singular: 'day', plural: 'days', currency: false },
  { id: 'weeks', label: 'Weeks', singular: 'week', plural: 'weeks', currency: false },
  { id: 'months', label: 'Months', singular: 'month', plural: 'months', currency: false },
  { id: 'hours', label: 'Hours', singular: 'hour', plural: 'hours', currency: false },
  { id: 'points', label: 'Story points', singular: 'point', plural: 'points', currency: false },
  { id: 'dollars', label: 'Dollars', singular: 'dollar', plural: 'dollars', currency: true, symbol: '$' },
];

export const UNIT_BY_ID = Object.freeze(
  UNITS.reduce((acc, u) => {
    acc[u.id] = u;
    return acc;
  }, {}),
);

export const DEFAULT_UNIT_ID = 'weeks';

/**
 * Resolve a unit by id, falling back to null for unknown ids.
 * @param {string} id
 * @returns {Unit|null}
 */
export function getUnit(id) {
  return UNIT_BY_ID[id] || null;
}

/**
 * True when `id` names a real unit.
 * @param {string} id
 * @returns {boolean}
 */
export function isUnitId(id) {
  return Object.prototype.hasOwnProperty.call(UNIT_BY_ID, id);
}

/**
 * Round a number to a sensible precision for display: integers stay integers,
 * otherwise keep up to two significant-ish decimals but trim trailing zeros.
 * @param {number} n
 * @returns {number}
 */
export function roundNice(n) {
  if (!Number.isFinite(n)) return 0;
  const abs = Math.abs(n);
  let rounded;
  if (abs >= 100) rounded = Math.round(n);
  else if (abs >= 10) rounded = Math.round(n * 10) / 10;
  else rounded = Math.round(n * 100) / 100;
  // Kill negative zero.
  return rounded === 0 ? 0 : rounded;
}

/**
 * Format a value with thousands separators, trimming trailing decimal zeros.
 * @param {number} n
 * @returns {string}
 */
export function formatNumber(n) {
  const r = roundNice(n);
  const absStr = plainIntFractionString(Math.abs(r));
  const [intPart, decPart] = absStr.split('.');
  const withSep = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = r < 0 ? '-' : '';
  return sign + withSep + (decPart ? '.' + decPart : '');
}

/**
 * Render a non-negative finite number as a plain decimal string with no
 * exponential notation. String()/toFixed switch to exponential at magnitudes
 * >= 1e21, which the thousands-separator regex cannot parse; BigInt on the
 * integer part sidesteps that entirely.
 * @param {number} abs a non-negative number
 * @returns {string}
 */
function plainIntFractionString(abs) {
  const s = String(abs);
  if (!s.includes('e') && !s.includes('E')) return s;
  // Exponential form: reconstruct via BigInt of the (integer) value. Rounding
  // in roundNice already made large values integers, so no fraction is lost.
  return BigInt(Math.round(abs)).toString();
}

/**
 * Format a value together with its unit, e.g. "12 weeks" or "$4,000".
 * Currency units render as "$4,000"; count units render as "1 week" /
 * "2 weeks" with correct pluralisation.
 * @param {number} n
 * @param {Unit} unit
 * @returns {string}
 */
export function formatWithUnit(n, unit) {
  if (!unit) return formatNumber(n);
  const num = formatNumber(n);
  if (unit.currency) return (unit.symbol || '') + num;
  const noun = roundNice(n) === 1 ? unit.singular : unit.plural;
  return num + ' ' + noun;
}
