// app.js — thin DOM glue. All logic lives in the pure modules it imports.
// User input (the label) is only ever inserted via textContent or the XML
// escaper in svg.js, so there is no XSS surface.

import { PHASES, getPhase, DEFAULT_HIGH_MULTS, normalizeHighMult, isCustomMults } from './phases.js';
import { UNITS, getUnit } from './units.js';
import { buildBands, currentBand, normalizeEstimate } from './cone.js';
import { formatWithUnit, roundNice } from './units.js';
import { buildConeSVG, bandSentence, confidenceBandSentence } from './svg.js';
import { encodeState, decodeState, defaultState } from './share.js';
import { downloadPNG, downloadSVG, copyPNGToClipboard } from './export.js';
import { EXAMPLES } from '../data/examples.js';

const $ = (id) => document.getElementById(id);

/** @type {import('./share.js').State} */
let state = defaultState();

// ── Populate selects ─────────────────────────────────────────────────────────
function fillPhaseSelect() {
  const sel = $('phase');
  sel.textContent = '';
  for (const p of PHASES) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (×${p.high} / ÷${round(1 / p.low)})`;
    sel.appendChild(opt);
  }
}

function fillUnitSelect() {
  const sel = $('unit');
  sel.textContent = '';
  for (const u of UNITS) {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = u.label;
    sel.appendChild(opt);
  }
}

function fillPriorPhaseSelect() {
  const sel = $('priorPhase');
  if (!sel) return;
  sel.textContent = '';
  for (const p of PHASES) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    sel.appendChild(opt);
  }
}

// One number input per phase for the team-calibrated pessimistic multiplier.
function fillMultGrid() {
  const grid = $('multGrid');
  if (!grid) return;
  grid.textContent = '';
  for (let i = 0; i < PHASES.length; i++) {
    const p = PHASES[i];
    const field = document.createElement('div');
    field.className = 'mult-field';
    const label = document.createElement('label');
    const inputId = 'mult-' + p.id;
    label.setAttribute('for', inputId);
    label.textContent = p.name + ' (×high)';
    const input = document.createElement('input');
    input.id = inputId;
    input.type = 'number';
    input.min = '1.01';
    input.step = 'any';
    input.dataset.phaseIndex = String(i);
    input.value = String(DEFAULT_HIGH_MULTS[i]);
    field.appendChild(label);
    field.appendChild(input);
    grid.appendChild(field);
  }
}

function round(n) {
  return roundNice(n);
}

// ── Sync form <-> state ──────────────────────────────────────────────────────
function readForm() {
  const est = normalizeEstimate($('estimate').value);
  state.estimate = Number.isFinite(est) ? est : 0;
  state.unit = $('unit').value;
  state.phase = $('phase').value;
  state.label = $('label').value;
  readMults();
  readPrior();
}

// Read the custom-multiplier inputs into state.mults, or null when they equal
// the defaults (keeps the share link and render on the fast/default path).
function readMults() {
  const grid = $('multGrid');
  if (!grid) return;
  const inputs = grid.querySelectorAll('input[data-phase-index]');
  if (!inputs.length) return;
  const mults = DEFAULT_HIGH_MULTS.slice();
  inputs.forEach((inp) => {
    const i = Number(inp.dataset.phaseIndex);
    if (Number.isInteger(i) && i >= 0 && i < mults.length) {
      const raw = inp.value.trim();
      mults[i] = raw === '' ? DEFAULT_HIGH_MULTS[i] : normalizeHighMult(raw, DEFAULT_HIGH_MULTS[i]);
    }
  });
  state.mults = isCustomMults(mults) ? mults : null;
}

function readPrior() {
  const estEl = $('priorEstimate');
  const phEl = $('priorPhase');
  if (!estEl || !phEl) return;
  const pe = normalizeEstimate(estEl.value);
  if (Number.isFinite(pe) && pe > 0) {
    state.prior = { estimate: pe, phase: phEl.value };
  } else {
    state.prior = null;
  }
}

function writeForm() {
  $('estimate').value = state.estimate;
  $('unit').value = state.unit;
  $('phase').value = state.phase;
  $('label').value = state.label;
  writeMults();
  writePrior();
}

function writeMults() {
  const grid = $('multGrid');
  if (!grid) return;
  const inputs = grid.querySelectorAll('input[data-phase-index]');
  inputs.forEach((inp) => {
    const i = Number(inp.dataset.phaseIndex);
    const val = state.mults && Number.isFinite(state.mults[i]) ? state.mults[i] : DEFAULT_HIGH_MULTS[i];
    inp.value = String(roundNice(val));
  });
}

function writePrior() {
  const estEl = $('priorEstimate');
  const phEl = $('priorPhase');
  if (!estEl || !phEl) return;
  if (state.prior && Number.isFinite(state.prior.estimate)) {
    estEl.value = state.prior.estimate;
    phEl.value = state.prior.phase;
  } else {
    estEl.value = '';
    phEl.value = state.phase;
  }
}

// ── Render ───────────────────────────────────────────────────────────────────
function render() {
  const unit = getUnit(state.unit);
  const phase = getPhase(state.phase);
  const mults = state.mults || undefined;
  const overlay = state.prior || undefined;

  // Chart.
  $('chart').innerHTML = buildConeSVG(state.estimate, state.phase, state.unit, {
    highMults: mults,
    overlay,
  });

  // Headline sentence.
  const band = currentBand(state.estimate, state.phase, mults);
  $('summary').textContent = band ? bandSentence(band, state.unit) : '';

  // Probability-framed restatement (confidence language).
  const confEl = $('confidence');
  if (confEl) confEl.textContent = band ? confidenceBandSentence(band, state.unit) : '';

  // Label chip.
  const chip = $('labelChip');
  if (state.label && state.label.trim()) {
    chip.textContent = state.label.trim();
    chip.hidden = false;
  } else {
    chip.hidden = true;
  }

  // Big numbers.
  if (band) {
    $('outLow').textContent = formatWithUnit(band.low, unit);
    $('outCenter').textContent = formatWithUnit(band.center, unit);
    $('outHigh').textContent = formatWithUnit(band.high, unit);
    $('outMilestone').textContent = phase ? phase.milestone : '';
  }

  // Per-phase table.
  renderTable();

  // Deep link.
  const hash = '#' + encodeState(state);
  history.replaceState(null, '', hash);
  $('shareUrl').value = location.origin + location.pathname + hash;
}

function renderTable() {
  const unit = getUnit(state.unit);
  const bands = buildBands(state.estimate, state.phase, state.mults || undefined);
  const tbody = $('phaseTableBody');
  tbody.textContent = '';
  for (const b of bands) {
    const tr = document.createElement('tr');
    if (b.current) tr.className = 'current';

    const cells = [
      b.phaseName,
      `×${round(b.highMult)} / ÷${round(1 / b.lowMult)}`,
      formatWithUnit(b.low, unit),
      formatWithUnit(b.center, unit),
      formatWithUnit(b.high, unit),
      `${round(b.ratio)}×`,
    ];
    for (let i = 0; i < cells.length; i++) {
      const td = document.createElement('td');
      td.textContent = cells[i];
      if (i >= 2) td.className = 'num';
      tr.appendChild(td);
    }
    // Clicking a row jumps the current phase there.
    tr.tabIndex = 0;
    tr.setAttribute('role', 'button');
    tr.title = 'Show this phase on the cone';
    const jump = () => {
      state.phase = b.phaseId;
      writeForm();
      render();
    };
    tr.addEventListener('click', jump);
    tr.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        jump();
      }
    });
    tbody.appendChild(tr);
  }
}

// ── Examples ─────────────────────────────────────────────────────────────────
function renderExamples() {
  const wrap = $('examples');
  wrap.textContent = '';
  for (const ex of EXAMPLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'example';
    const t = document.createElement('strong');
    t.textContent = ex.title;
    const b = document.createElement('span');
    b.textContent = ex.blurb;
    btn.appendChild(t);
    btn.appendChild(b);
    btn.addEventListener('click', () => {
      state = { estimate: ex.estimate, unit: ex.unit, phase: ex.phase, label: ex.label };
      writeForm();
      render();
      $('chart').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    wrap.appendChild(btn);
  }
}

// ── Copy share link ──────────────────────────────────────────────────────────
function wireCopy() {
  $('copyBtn').addEventListener('click', async () => {
    const url = $('shareUrl').value;
    try {
      await navigator.clipboard.writeText(url);
      flash('copyBtn', 'Copied!');
    } catch {
      $('shareUrl').select();
      flash('copyBtn', 'Press Ctrl+C');
    }
  });
}

function flash(id, text) {
  const el = $(id);
  const prev = el.textContent;
  el.textContent = text;
  setTimeout(() => {
    el.textContent = prev;
  }, 1400);
}

// ── Image export ─────────────────────────────────────────────────────────────
// Rebuild the SVG standalone from current state each time so the exported file
// matches exactly what's on screen (including overlay + custom bands).
function currentSVG() {
  return buildConeSVG(state.estimate, state.phase, state.unit, {
    highMults: state.mults || undefined,
    overlay: state.prior || undefined,
  });
}

function wireExport() {
  const svg = () => currentSVG();
  const label = () => state.label;

  $('dlSvgBtn').addEventListener('click', () => {
    try {
      downloadSVG(svg(), label());
      flash('dlSvgBtn', 'Saved!');
    } catch {
      flash('dlSvgBtn', 'Failed');
    }
  });

  $('dlPngBtn').addEventListener('click', async () => {
    try {
      await downloadPNG(svg(), label());
      flash('dlPngBtn', 'Saved!');
    } catch {
      flash('dlPngBtn', 'Failed');
    }
  });

  $('copyImgBtn').addEventListener('click', async () => {
    try {
      const how = await copyPNGToClipboard(svg(), label());
      flash('copyImgBtn', how === 'copied' ? 'Copied!' : 'Downloaded');
    } catch {
      flash('copyImgBtn', 'Failed');
    }
  });
}

function wireAdvanced() {
  const grid = $('multGrid');
  if (grid) {
    grid.addEventListener('input', () => {
      readForm();
      render();
    });
  }
  const reset = $('resetMults');
  if (reset) {
    reset.addEventListener('click', () => {
      state.mults = null;
      writeMults();
      render();
    });
  }
  for (const id of ['priorEstimate', 'priorPhase']) {
    const el = $(id);
    if (!el) continue;
    const ev = id === 'priorEstimate' ? 'input' : 'change';
    el.addEventListener(ev, () => {
      readForm();
      render();
    });
  }
}

// ── Boot ─────────────────────────────────────────────────────────────────────
function boot() {
  fillPhaseSelect();
  fillUnitSelect();
  fillPriorPhaseSelect();
  fillMultGrid();
  renderExamples();
  wireCopy();
  wireExport();
  wireAdvanced();

  // Hydrate from URL if present.
  if (location.hash.length > 1) {
    state = decodeState(location.hash);
  }
  writeForm();

  // Auto-open the advanced panel when the shared link carried advanced state,
  // so the recipient immediately sees the overlay / calibrated bands controls.
  const adv = document.querySelector('.advanced');
  if (adv && (state.mults || state.prior)) adv.open = true;

  for (const id of ['estimate', 'unit', 'phase', 'label']) {
    const ev = id === 'estimate' || id === 'label' ? 'input' : 'change';
    $(id).addEventListener(ev, () => {
      readForm();
      render();
    });
  }

  render();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
