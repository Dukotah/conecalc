import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConeSVG, bandSentence, escapeXml } from '../src/svg.js';
import { currentBand } from '../src/cone.js';
import { EXAMPLES } from '../data/examples.js';

test('buildConeSVG returns a well-formed svg root', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.trimEnd().endsWith('</svg>'));
  assert.ok(svg.includes('viewBox'));
});

test('buildConeSVG includes a filled cone polygon and center line', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  assert.ok(svg.includes('<polygon'));
  assert.ok(svg.includes('class="cone-band"'));
  assert.ok(svg.includes('class="center-line"'));
});

test('buildConeSVG labels every phase on the x-axis', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  for (const name of ['Initial Concept', 'Requirements Complete', 'Design Complete', 'Beta', 'Code Complete']) {
    assert.ok(svg.includes(name), `missing axis label ${name}`);
  }
});

test('buildConeSVG marks the current phase label', () => {
  const svg = buildConeSVG(20, 'beta', 'weeks');
  assert.ok(svg.includes('class="axis-label current"'));
});

test('buildConeSVG renders currency ytick labels for dollars', () => {
  const svg = buildConeSVG(250000, 'concept', 'dollars');
  assert.ok(svg.includes('$'));
});

test('buildConeSVG has an accessible role and label', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes('aria-label='));
});

test('buildConeSVG produces finite numeric coordinates', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  // no NaN should leak into the markup
  assert.ok(!svg.includes('NaN'));
});

test('buildConeSVG handles a zero estimate without NaN', () => {
  const svg = buildConeSVG(0, 'concept', 'weeks');
  assert.ok(!svg.includes('NaN'));
  assert.ok(svg.includes('<svg'));
});

test('escapeXml neutralises markup characters', () => {
  assert.equal(escapeXml('<a>&"\''), '&lt;a&gt;&amp;&quot;&#39;');
});

test('bandSentence describes the current concept band', () => {
  const band = currentBand(20, 'concept');
  const s = bandSentence(band, 'weeks');
  assert.ok(s.includes('Initial Concept'));
  assert.ok(s.includes('20 weeks'));
  assert.ok(s.includes('5 weeks'));
  assert.ok(s.includes('80 weeks'));
  assert.ok(s.includes('16'));
});

test('bandSentence formats a currency estimate', () => {
  const band = currentBand(250000, 'requirements');
  const s = bandSentence(band, 'dollars');
  assert.ok(s.includes('$250,000'));
  assert.ok(s.includes('$125,000')); // 250000 * 0.5
  assert.ok(s.includes('$500,000')); // 250000 * 2
});

test('bandSentence returns empty string for null band', () => {
  assert.equal(bandSentence(null, 'weeks'), '');
});

test('every bundled example renders a valid svg', () => {
  for (const ex of EXAMPLES) {
    const svg = buildConeSVG(ex.estimate, ex.phase, ex.unit);
    assert.ok(svg.startsWith('<svg'), ex.title);
    assert.ok(!svg.includes('NaN'), ex.title);
  }
});
