import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confidenceBandSentence, bandConfidenceLabel } from '../src/svg.js';
import { currentBand } from '../src/cone.js';

test('confidenceBandSentence frames the concept band with the widest confidence', () => {
  const s = confidenceBandSentence(currentBand(20, 'concept'), 'weeks');
  assert.ok(s.includes('Initial Concept'));
  assert.ok(s.includes('~68%'));
  assert.ok(s.includes('5 weeks'));
  assert.ok(s.includes('80 weeks'));
});

test('confidenceBandSentence frames the code-complete band with the tightest confidence', () => {
  const s = confidenceBandSentence(currentBand(20, 'codecomplete'), 'weeks');
  assert.ok(s.includes('Code Complete'));
  assert.ok(s.includes('~95%'));
});

test('confidenceBandSentence formats currency bounds', () => {
  const s = confidenceBandSentence(currentBand(250000, 'requirements'), 'dollars');
  assert.ok(s.includes('$125,000'));
  assert.ok(s.includes('$500,000'));
});

test('confidenceBandSentence returns empty string for a null band', () => {
  assert.equal(confidenceBandSentence(null, 'weeks'), '');
});

test('bandConfidenceLabel gives a coarse percentage chip', () => {
  assert.equal(bandConfidenceLabel(currentBand(20, 'concept')), '~68%');
  assert.equal(bandConfidenceLabel(currentBand(20, 'codecomplete')), '~95%');
  assert.equal(bandConfidenceLabel(null), '');
});

test('confidence sentence honors custom multipliers via the band ratio', () => {
  // A team with a much tighter concept band should read as higher confidence.
  const tight = currentBand(20, 'concept', [1.3, 1.2, 1.15, 1.1, 1.05]);
  const s = confidenceBandSentence(tight, 'weeks');
  assert.ok(/~9\d%|~95%/.test(s), s);
});
