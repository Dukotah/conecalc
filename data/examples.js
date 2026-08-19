// examples.js — a few one-click starting points. Pure data, no DOM.

/**
 * @typedef {Object} Example
 * @property {string} title
 * @property {string} blurb
 * @property {number} estimate
 * @property {string} unit
 * @property {string} phase
 * @property {string} label
 */

/** @type {Example[]} */
export const EXAMPLES = [
  {
    title: 'Day-one pitch',
    blurb: 'A rough "about a quarter" guess given before anything is scoped.',
    estimate: 12,
    unit: 'weeks',
    phase: 'concept',
    label: 'New mobile app',
  },
  {
    title: 'Post-requirements',
    blurb: 'The same project once requirements are signed off — the range halves.',
    estimate: 12,
    unit: 'weeks',
    phase: 'requirements',
    label: 'New mobile app',
  },
  {
    title: 'Budget ask',
    blurb: 'A dollar figure taken to finance at the concept stage.',
    estimate: 250000,
    unit: 'dollars',
    phase: 'concept',
    label: 'Platform migration',
  },
  {
    title: 'Sprint sizing',
    blurb: 'Story points estimated after design is complete.',
    estimate: 40,
    unit: 'points',
    phase: 'design',
    label: 'Checkout revamp',
  },
  {
    title: 'Near the finish',
    blurb: 'Code complete — the estimate is finally tight.',
    estimate: 6,
    unit: 'months',
    phase: 'codecomplete',
    label: 'ERP rollout',
  },
];
