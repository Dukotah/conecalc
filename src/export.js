// export.js — turn the live cone SVG into a paste-anywhere artifact.
//
// The SVG produced by svg.js is styled by the page stylesheet (CSS classes +
// `var(--…)` custom properties). That renders perfectly *inside* the page but a
// downloaded/copied file has no stylesheet, so it would come out unstyled. This
// module inlines the handful of theme colors and the class-driven styling into
// the SVG string so the exported file stands alone.
//
// The string transforms here are pure and node-testable. The actual
// download/clipboard/canvas calls live in tiny browser-only wrappers at the
// bottom, guarded so importing the module under node never touches a DOM global.

/**
 * The theme colors the exported SVG needs, matching styles/main.css :root.
 * Kept here (not imported from CSS) so export stays dependency-free; if the
 * palette changes in one place, update the other. A test asserts every
 * `var(--x)` the SVG emits is covered here.
 */
export const EXPORT_COLORS = {
  '--cone-wide': '#f0a500',
  '--cone-narrow': '#2b8a3e',
  '--ink': '#e8eaed',
  '--muted': '#9aa1ac',
  '--line': '#2a2f3a',
  '--accent': '#f0a500',
  '--accent-2': '#2b8a3e',
  '--bg': '#0f1115',
};

/**
 * The standalone stylesheet embedded into the exported SVG. It mirrors the
 * `.cone-svg …` rules in styles/main.css but with concrete colors, so the file
 * renders identically outside the page. Overlay + confidence rules included.
 */
export function exportStyleBlock(colors = EXPORT_COLORS) {
  const c = { ...EXPORT_COLORS, ...colors };
  return `<style>
    .cone-band { }
    .center-line { stroke: ${c['--ink']}; stroke-width: 2; stroke-dasharray: 6 5; fill: none; }
    .current-marker { stroke: ${c['--accent']}; stroke-width: 2; }
    .dot-high { fill: ${c['--accent']}; }
    .dot-low { fill: ${c['--accent-2']}; }
    .grid { stroke: ${c['--line']}; stroke-width: 1; }
    .tick-center .grid { stroke: ${c['--muted']}; stroke-dasharray: 2 3; }
    .ytick { fill: ${c['--muted']}; font-size: 12px; font-family: system-ui, sans-serif; }
    .axis-label { fill: ${c['--muted']}; font-size: 11px; font-family: system-ui, sans-serif; }
    .axis-label.current { fill: ${c['--accent']}; font-weight: 700; }
    .overlay-marker { stroke: ${c['--muted']}; stroke-width: 2; stroke-dasharray: 3 3; }
    .overlay-delta { stroke: ${c['--muted']}; stroke-width: 1.5; stroke-dasharray: 1 4; }
    .overlay-dot { fill: ${c['--muted']}; }
    .overlay-label { fill: ${c['--muted']}; font-size: 10px; font-family: system-ui, sans-serif; }
  </style>`;
}

/**
 * Produce a fully standalone SVG string from the page-styled SVG that svg.js
 * emits: adds an XML prolog, a solid background rect (so it isn't transparent on
 * light surfaces), inlines the theme colors used by the gradient stops, and
 * embeds the standalone stylesheet.
 *
 * @param {string} svg  the SVG markup from buildConeSVG()
 * @param {object} [opts]
 * @param {Record<string,string>} [opts.colors] palette override
 * @param {boolean} [opts.background] draw a solid background (default true)
 * @param {boolean} [opts.prolog] include the <?xml …?> prolog (default true)
 * @returns {string}
 */
export function toStandaloneSVG(svg, opts = {}) {
  if (typeof svg !== 'string' || !svg.startsWith('<svg')) {
    throw new TypeError('toStandaloneSVG expects an <svg> string');
  }
  const colors = { ...EXPORT_COLORS, ...(opts.colors || {}) };
  const withBackground = opts.background !== false;
  const withProlog = opts.prolog !== false;

  // Inline every var(--x, fallback) reference to its concrete color. We replace
  // the whole `var(--name, #fallback)` token with the mapped color (falling back
  // to the CSS-declared fallback, then to the palette).
  let out = svg.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_m, name, fallback) => {
    return colors[name] || (fallback ? fallback.trim() : 'currentColor');
  });

  // Inject the standalone stylesheet right after <defs> (or after the opening
  // tag if there is no defs block).
  const styleBlock = '\n  ' + exportStyleBlock(colors);
  if (out.includes('</defs>')) {
    out = out.replace('</defs>', `</defs>${styleBlock}`);
  } else {
    out = out.replace(/(<svg[^>]*>)/, `$1${styleBlock}`);
  }

  // Solid background rect just inside the root element.
  if (withBackground) {
    const viewBox = extractViewBox(out) || { w: 720, h: 420 };
    const rect = `\n  <rect x="0" y="0" width="${viewBox.w}" height="${viewBox.h}" fill="${colors['--bg']}" />`;
    out = out.replace(/(<svg[^>]*>)/, `$1${rect}`);
  }

  if (withProlog) {
    out = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + out;
  }
  return out;
}

/**
 * Read the pixel dimensions out of an SVG's viewBox attribute.
 * @param {string} svg
 * @returns {{w:number,h:number}|null}
 */
export function extractViewBox(svg) {
  const m = /viewBox="([\d.\-\s]+)"/.exec(svg);
  if (!m) return null;
  const parts = m[1].trim().split(/\s+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  return { w: parts[2], h: parts[3] };
}

/**
 * A filesystem-safe slug for a download filename, derived from an optional
 * project label. Falls back to "cone-of-uncertainty".
 * @param {string} label
 * @returns {string}
 */
export function exportFilename(label, ext = 'png') {
  const base = String(label || '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
  const stem = base || 'cone-of-uncertainty';
  const safeExt = /^[a-z0-9]{1,5}$/i.test(ext) ? ext : 'png';
  return `${stem}.${safeExt}`;
}

/**
 * Serialize a standalone SVG string to a data: URL, base64-encoded so it can be
 * fed to an <img> for canvas rasterization. Uses btoa in the browser and a
 * Buffer fallback under node (so it's still unit-testable). UTF-8 safe.
 * @param {string} standaloneSvg
 * @returns {string}
 */
export function svgToDataURL(standaloneSvg) {
  const bytes = utf8ToBinary(standaloneSvg);
  let b64;
  if (typeof btoa === 'function') {
    b64 = btoa(bytes);
  } else if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(standaloneSvg, 'utf-8').toString('base64');
  } else {
    throw new Error('no base64 encoder available');
  }
  return 'data:image/svg+xml;base64,' + b64;
}

/** Encode a UTF-8 string to a binary (Latin-1) string btoa can consume. */
function utf8ToBinary(str) {
  if (typeof TextEncoder !== 'undefined') {
    const enc = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < enc.length; i++) bin += String.fromCharCode(enc[i]);
    return bin;
  }
  // Fallback: unescape(encodeURIComponent()) is the classic UTF-8 → binary trick.
  return unescape(encodeURIComponent(str));
}

// ── Browser-only wrappers ────────────────────────────────────────────────────
// These touch DOM/Blob/canvas APIs and are only ever called from app.js in the
// browser. They are plain functions (not run at import time) so importing the
// module under node is side-effect free.

/**
 * Trigger a download of a Blob with the given filename (browser only).
 * @param {Blob} blob
 * @param {string} filename
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next tick so the download has a chance to start.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Download the cone as a standalone .svg file (browser only).
 * @param {string} svg      markup from buildConeSVG()
 * @param {string} [label]  project label for the filename
 */
export function downloadSVG(svg, label) {
  const standalone = toStandaloneSVG(svg);
  const blob = new Blob([standalone], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, exportFilename(label, 'svg'));
}

/**
 * Rasterize the cone SVG into a PNG Blob at a given pixel scale (browser only).
 * Draws the standalone SVG into an offscreen canvas via an Image/data-URL.
 * @param {string} svg
 * @param {object} [opts]
 * @param {number} [opts.scale] device-pixel multiplier (default 2 for retina)
 * @returns {Promise<Blob>}
 */
export function svgToPngBlob(svg, opts = {}) {
  const scale = Number.isFinite(opts.scale) && opts.scale > 0 ? opts.scale : 2;
  const standalone = toStandaloneSVG(svg);
  const { w, h } = extractViewBox(standalone) || { w: 720, h: 420 };
  const dataUrl = svgToDataURL(standalone);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('canvas.toBlob returned null'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('failed to rasterize SVG'));
    img.src = dataUrl;
  });
}

/**
 * Download the cone as a PNG (browser only).
 * @param {string} svg
 * @param {string} [label]
 * @param {object} [opts]
 * @returns {Promise<void>}
 */
export async function downloadPNG(svg, label, opts) {
  const blob = await svgToPngBlob(svg, opts);
  downloadBlob(blob, exportFilename(label, 'png'));
}

/**
 * Copy the cone PNG to the clipboard, falling back to a download when the
 * Clipboard image API is unavailable (browser only). Mirrors wireCopy()'s
 * try/catch fallback pattern.
 * @param {string} svg
 * @param {string} [label]
 * @returns {Promise<'copied'|'downloaded'>}
 */
export async function copyPNGToClipboard(svg, label) {
  const blob = await svgToPngBlob(svg);
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard || !navigator.clipboard.write) {
      throw new Error('clipboard image API unavailable');
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  } catch {
    downloadBlob(blob, exportFilename(label, 'png'));
    return 'downloaded';
  }
}
