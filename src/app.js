// app.js — thin DOM glue. All logic lives in the pure modules it imports.
// User input (the label) is only ever inserted via textContent or the XML
// escaper in svg.js, so there is no XSS surface.

import { PHASES, getPhase } from './phases.js';
import { UNITS, getUnit } from './units.js';
import { buildBands, currentBand, normalizeEstimate } from './cone.js';
import { formatWithUnit, roundNice } from './units.js';
import { buildConeSVG, bandSentence } from './svg.js';
import { encodeState, decodeState, defaultState } from './share.js';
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
}

function writeForm() {
  $('estimate').value = state.estimate;
  $('unit').value = state.unit;
  $('phase').value = state.phase;
  $('label').value = state.label;
}

// ── Render ───────────────────────────────────────────────────────────────────
function render() {
  const unit = getUnit(state.unit);
  const phase = getPhase(state.phase);

  // Chart.
  $('chart').innerHTML = buildConeSVG(state.estimate, state.phase, state.unit);

  // Headline sentence.
  const band = currentBand(state.estimate, state.phase);
  $('summary').textContent = band ? bandSentence(band, state.unit) : '';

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
  const bands = buildBands(state.estimate, state.phase);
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

// ── Boot ─────────────────────────────────────────────────────────────────────
function boot() {
  fillPhaseSelect();
  fillUnitSelect();
  renderExamples();
  wireCopy();

  // Hydrate from URL if present.
  if (location.hash.length > 1) {
    state = decodeState(location.hash);
  }
  writeForm();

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
