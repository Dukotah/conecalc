import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  confidenceForRatio,
  confidenceSentence,
  oddsPhrase,
} from '../src/confidence.js';
import { buildBands } from '../src/cone.js';

test('confidenceForRatio maps the widest concept band to the lowest confidence', () => {
  const c = confidenceForRatio(16); // concept ×4/÷4
  assert.equal(c.pct, 68);
  assert.equal(c.band, '~68%');
});

test('confidenceForRatio maps the tightest code-complete band to the highest confidence', () => {
  const c = confidenceForRatio(1.222); // ~×1.1/÷1.1
  assert.equal(c.pct, 95);
  assert.equal(c.band, '~95%');
});

test('confidenceForRatio is monotonic: tighter ratio never lowers confidence', () => {
  const ratios = [16, 4, 2.24, 1.56, 1.22];
  const pcts = ratios.map((r) => confidenceForRatio(r).pct);
  for (let i = 1; i < pcts.length; i++) {
    assert.ok(pcts[i] >= pcts[i - 1], `pct should not drop: ${pcts}`);
  }
});

test('confidenceForRatio handles degenerate ratios with the cautious widest framing', () => {
  for (const bad of [Infinity, NaN, 0, -3, 1]) {
    const c = confidenceForRatio(bad);
    assert.equal(c.pct, 68, `ratio ${bad}`);
  }
});

test('confidenceForRatio tail + band always sum to 100', () => {
  for (const r of [16, 4, 2, 1.5, 1.1, Infinity]) {
    const c = confidenceForRatio(r);
    const tailPct = 100 - c.pct;
    assert.equal(oddsPhrase(tailPct), c.tail);
  }
});

test('oddsPhrase returns plain human odds for the canonical percentages', () => {
  assert.equal(oddsPhrase(90), 'about 9 in 10');
  assert.equal(oddsPhrase(10), 'about 1 in 10');
  assert.equal(oddsPhrase(95), 'about 19 in 20');
  assert.equal(oddsPhrase(68), 'about 2 in 3');
});

test('oddsPhrase clamps out-of-range percentages', () => {
  assert.equal(oddsPhrase(0), 'almost none');
  assert.equal(oddsPhrase(100), 'nearly all');
  assert.equal(oddsPhrase(-50), 'almost none');
  assert.equal(oddsPhrase(150), 'nearly all');
});

test('confidenceSentence embeds phase, both bounds, and residual risk', () => {
  const s = confidenceSentence({
    phaseName: 'Design Complete',
    lowText: '30 weeks',
    highText: '45 weeks',
    ratio: 2.24,
  });
  assert.ok(s.includes('Design Complete'));
  assert.ok(s.includes('30 weeks'));
  assert.ok(s.includes('45 weeks'));
  assert.ok(s.includes('~90%'));
  assert.ok(/outside it\.$/.test(s));
});

test('confidence framing lines up with the real per-phase bands', () => {
  // Sanity: each successive milestone should be at least as confident.
  const bands = buildBands(20, 'concept');
  const pcts = bands.map((b) => confidenceForRatio(b.ratio).pct);
  for (let i = 1; i < pcts.length; i++) {
    assert.ok(pcts[i] >= pcts[i - 1]);
  }
  // Concept is the least confident, code complete the most.
  assert.ok(pcts[0] < pcts[pcts.length - 1]);
});
