import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGeometry, normalizeOverlay } from '../src/cone.js';
import { buildConeSVG } from '../src/svg.js';

test('normalizeOverlay returns a band for a valid earlier estimate', () => {
  const b = normalizeOverlay({ estimate: 12, phase: 'concept' });
  assert.ok(b);
  assert.equal(b.phaseId, 'concept');
  assert.equal(b.center, 12);
  assert.equal(b.high, 48); // 12 * 4
  assert.equal(b.low, 3); // 12 * 0.25
});

test('normalizeOverlay rejects missing/invalid input', () => {
  assert.equal(normalizeOverlay(null), null);
  assert.equal(normalizeOverlay(undefined), null);
  assert.equal(normalizeOverlay({ estimate: 0, phase: 'concept' }), null);
  assert.equal(normalizeOverlay({ estimate: -5, phase: 'concept' }), null);
  assert.equal(normalizeOverlay({ estimate: 10, phase: 'nope' }), null);
  assert.equal(normalizeOverlay({ estimate: NaN, phase: 'concept' }), null);
});

test('buildGeometry returns null overlay when none is supplied', () => {
  const g = buildGeometry(20, 'design');
  assert.equal(g.overlay, null);
});

test('buildGeometry projects an overlay onto the shared axis', () => {
  const g = buildGeometry(20, 'design', undefined, { estimate: 12, phase: 'concept' });
  assert.ok(g.overlay);
  assert.equal(g.overlay.band.phaseId, 'concept');
  // overlay x is the concept slot (leftmost) = 0.
  assert.equal(g.overlay.x, 0);
  // Every projected y stays inside the drawable [0,1] range (axis widened).
  for (const key of ['low', 'high', 'center']) {
    assert.ok(g.overlay[key] >= -0.01 && g.overlay[key] <= 1.01, `${key} in range`);
  }
});

test('a wider/older overlay widens maxRatio so it fits the viewport', () => {
  const base = buildGeometry(20, 'codecomplete');
  const withPrior = buildGeometry(20, 'codecomplete', undefined, {
    estimate: 40,
    phase: 'concept',
  });
  assert.ok(withPrior.maxRatio >= base.maxRatio);
});

test('a larger earlier estimate sits higher (smaller y) than the current center', () => {
  // Prior of 40 at concept vs current 20 at design: the old center is above.
  const g = buildGeometry(20, 'design', undefined, { estimate: 40, phase: 'concept' });
  assert.ok(g.overlay.center < g.centerY, 'older bigger estimate should sit above the center line');
});

test('buildConeSVG renders overlay markup when an overlay is passed', () => {
  const svg = buildConeSVG(20, 'design', 'weeks', { overlay: { estimate: 12, phase: 'concept' } });
  assert.ok(svg.includes('overlay-group'));
  assert.ok(svg.includes('overlay-marker'));
  assert.ok(svg.includes('overlay-delta'));
  assert.ok(svg.includes('>then<'));
  assert.ok(!svg.includes('NaN'));
});

test('buildConeSVG omits overlay markup without an overlay', () => {
  const svg = buildConeSVG(20, 'design', 'weeks');
  assert.ok(!svg.includes('overlay-group'));
});

test('overlay never introduces NaN/Infinity for hostile inputs', () => {
  for (const est of [0, 1e308, Infinity, NaN, -5]) {
    for (const pe of [0, 1e308, Infinity, NaN, -5, 12]) {
      const svg = buildConeSVG(est, 'design', 'weeks', {
        overlay: { estimate: pe, phase: 'concept' },
      });
      assert.ok(!/NaN/.test(svg), `NaN est=${est} pe=${pe}`);
      assert.ok(!/Infinity/.test(svg), `Infinity est=${est} pe=${pe}`);
    }
  }
});
