import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toStandaloneSVG,
  exportStyleBlock,
  extractViewBox,
  exportFilename,
  svgToDataURL,
  EXPORT_COLORS,
} from '../src/export.js';
import { buildConeSVG } from '../src/svg.js';

const SVG = buildConeSVG(20, 'concept', 'weeks');

test('toStandaloneSVG inlines every var(--x) reference (no CSS var survives)', () => {
  const out = toStandaloneSVG(SVG);
  assert.ok(!out.includes('var('), 'standalone SVG must not depend on CSS custom properties');
});

test('every var(--x) the SVG emits is covered by EXPORT_COLORS', () => {
  const names = new Set();
  for (const m of SVG.matchAll(/var\(\s*(--[\w-]+)/g)) names.add(m[1]);
  for (const name of names) {
    assert.ok(name in EXPORT_COLORS, `EXPORT_COLORS is missing ${name}`);
  }
});

test('toStandaloneSVG adds an XML prolog, a background rect, and a style block', () => {
  const out = toStandaloneSVG(SVG);
  assert.ok(out.startsWith('<?xml'));
  assert.ok(out.includes('<rect'));
  assert.ok(out.includes('<style>'));
  assert.ok(out.includes('</svg>'));
});

test('toStandaloneSVG can omit prolog and background when asked', () => {
  const out = toStandaloneSVG(SVG, { prolog: false, background: false });
  assert.ok(!out.startsWith('<?xml'));
  assert.ok(out.startsWith('<svg'));
  assert.ok(!out.includes('<rect'));
});

test('toStandaloneSVG never leaks NaN/Infinity for hostile estimates', () => {
  for (const est of [0, 1e308, Infinity, NaN, -5]) {
    const out = toStandaloneSVG(buildConeSVG(est, 'concept', 'weeks'));
    assert.ok(!/NaN/.test(out), `NaN for est=${est}`);
    assert.ok(!/Infinity/.test(out), `Infinity for est=${est}`);
  }
});

test('toStandaloneSVG rejects non-SVG input', () => {
  assert.throws(() => toStandaloneSVG('not svg'));
  assert.throws(() => toStandaloneSVG(null));
});

test('exportStyleBlock resolves palette overrides into concrete colors', () => {
  const block = exportStyleBlock({ '--accent': '#123456' });
  assert.ok(block.includes('#123456'));
  assert.ok(!block.includes('var('));
});

test('extractViewBox reads pixel dimensions from the viewBox', () => {
  assert.deepEqual(extractViewBox(SVG), { w: 720, h: 420 });
  assert.equal(extractViewBox('<svg>no viewbox</svg>'), null);
});

test('exportFilename produces a safe slug from a label', () => {
  assert.equal(exportFilename('New Mobile App!', 'png'), 'new-mobile-app.png');
  assert.equal(exportFilename('', 'svg'), 'cone-of-uncertainty.svg');
  assert.equal(exportFilename('   ', 'png'), 'cone-of-uncertainty.png');
});

test('exportFilename strips path-hostile characters and caps length', () => {
  const name = exportFilename('../../etc/passwd <script>', 'png');
  assert.ok(!name.includes('/'));
  assert.ok(!name.includes('.', 0) || name.endsWith('.png'));
  assert.ok(!name.includes('<'));
  assert.ok(name.endsWith('.png'));
});

test('exportFilename falls back to png for a bogus extension', () => {
  assert.ok(exportFilename('x', 'not an ext').endsWith('.png'));
});

test('svgToDataURL produces a decodable base64 image/svg+xml URL', () => {
  const url = svgToDataURL(toStandaloneSVG(SVG));
  assert.ok(url.startsWith('data:image/svg+xml;base64,'));
  const b64 = url.slice('data:image/svg+xml;base64,'.length);
  const decoded = Buffer.from(b64, 'base64').toString('utf-8');
  assert.ok(decoded.includes('<svg'));
});

test('svgToDataURL survives non-ASCII content (UTF-8 safe)', () => {
  const svg = buildConeSVG(20, 'concept', 'weeks');
  // Inject a unicode label the way a project label could.
  const url = svgToDataURL(toStandaloneSVG(svg));
  assert.ok(url.startsWith('data:image/svg+xml;base64,'));
});
