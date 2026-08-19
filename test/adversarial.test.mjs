// adversarial.test.mjs — hostile / boundary inputs that exposed real bugs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEstimate, buildBands, buildGeometry, currentBand, MAX_ESTIMATE } from '../src/cone.js';
import { buildConeSVG, bandSentence, escapeXml } from '../src/svg.js';
import { formatNumber, formatWithUnit, getUnit, roundNice } from '../src/units.js';
import { encodeState, decodeState } from '../src/share.js';

// ── Overflow / huge inputs ────────────────────────────────────────────────
test('normalizeEstimate caps absurdly large finite values at MAX_ESTIMATE', () => {
  assert.equal(normalizeEstimate(1e308), MAX_ESTIMATE);
  assert.equal(normalizeEstimate('999999999999999999999999'), MAX_ESTIMATE);
  assert.equal(normalizeEstimate(MAX_ESTIMATE + 1), MAX_ESTIMATE);
});

test('normalizeEstimate rejects Infinity and overflow literals', () => {
  assert.ok(Number.isNaN(normalizeEstimate(Infinity)));
  assert.ok(Number.isNaN(normalizeEstimate('Infinity')));
  assert.ok(Number.isNaN(normalizeEstimate('1e309'))); // overflows to Infinity
});

test('bands never overflow to Infinity even at the cap', () => {
  const bands = buildBands(MAX_ESTIMATE, 'concept');
  for (const b of bands) {
    assert.ok(Number.isFinite(b.low), 'low finite');
    assert.ok(Number.isFinite(b.high), 'high finite');
    assert.ok(b.high >= b.low, 'pessimistic >= optimistic');
  }
});

test('buildBands clamps a raw Infinity caller to zero, not NaN bands', () => {
  const bands = buildBands(Infinity, 'concept');
  assert.equal(bands[0].center, 0);
  assert.ok(Number.isFinite(bands[0].high));
});

test('SVG output never contains NaN, Infinity, or exponential notation', () => {
  for (const est of [0, 20, 1e6, 1e15, 1e308, Infinity, NaN, -5]) {
    for (const phase of ['concept', 'codecomplete', 'bogus']) {
      const svg = buildConeSVG(est, phase, 'weeks');
      assert.ok(!/NaN/.test(svg), `NaN in SVG for est=${est} phase=${phase}`);
      assert.ok(!/Infinity/.test(svg), `Infinity in SVG for est=${est} phase=${phase}`);
      assert.ok(!/e\+\d/.test(svg), `exponential in SVG for est=${est} phase=${phase}`);
    }
  }
});

test('pessimistic tick is never rendered smaller than optimistic (the 0-vs-2.5e307 bug)', () => {
  // Before the cap, 1e308 concept gave high=Infinity -> formatted "0 weeks",
  // producing "spans <big> to 0 weeks". Guard against regression.
  const sentence = bandSentence(currentBand(1e308, 'concept'), 'weeks');
  assert.ok(!/ to 0 weeks/.test(sentence), sentence);
});

// ── Number formatting ─────────────────────────────────────────────────────
test('formatNumber never emits exponential notation', () => {
  assert.ok(!/e\+/.test(formatNumber(1e21)));
  assert.ok(!/e\+/.test(formatNumber(1e30)));
  assert.equal(formatNumber(1e21), '1,000,000,000,000,000,000,000');
});

test('formatNumber handles non-finite gracefully', () => {
  assert.equal(formatNumber(Infinity), '0');
  assert.equal(formatNumber(NaN), '0');
});

// ── XSS / escaping ────────────────────────────────────────────────────────
test('escapeXml neutralizes HTML-significant characters', () => {
  const out = escapeXml('<img src=x onerror="alert(1)">&\'');
  assert.ok(!out.includes('<'));
  assert.ok(!out.includes('>'));
  assert.ok(out.includes('&lt;') && out.includes('&gt;') && out.includes('&amp;'));
});

test('a label round-trips through share encoding without corrupting the URL', () => {
  const evil = '<script>alert(1)</script>';
  const enc = encodeState({ estimate: 1, unit: 'weeks', phase: 'concept', label: evil });
  assert.ok(!enc.includes('<'), 'raw < must be percent-encoded in the hash');
  const dec = decodeState('#' + enc);
  assert.equal(dec.label, evil); // preserved as data, escaped only at render
});

// ── Malformed share hashes ────────────────────────────────────────────────
test('decodeState never throws on hostile hashes and falls back to defaults', () => {
  for (const h of ['', '#', '#####', '#e=&u=&p=', '#e=NaN&p=bogus&u=zzz', '#=%%%', '#l=' + 'x'.repeat(9999)]) {
    const s = decodeState(h);
    assert.ok(Number.isFinite(s.estimate));
    assert.ok(typeof s.label === 'string');
    assert.ok(s.label.length <= 120);
  }
});

test('decodeState rejects unknown phase/unit ids', () => {
  const s = decodeState('#e=10&u=furlongs&p=shipit');
  assert.equal(s.unit, 'weeks'); // default
  assert.equal(s.phase, 'concept'); // default
  assert.equal(s.estimate, 10);
});

// ── Unicode / weird numerics ──────────────────────────────────────────────
test('normalizeEstimate rejects fullwidth and non-ASCII digits', () => {
  assert.ok(Number.isNaN(normalizeEstimate('１２３')));
  assert.ok(Number.isNaN(normalizeEstimate('🔥')));
});
