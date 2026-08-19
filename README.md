# ConeCalc

**Enter your current project phase and central estimate — ConeCalc renders your true uncertainty range as an interactive cone using McConnell's published multipliers, showing exactly how your confidence interval narrows as work progresses.**

🔗 **Live demo: https://dukotah.github.io/conecalc/**

Software teams chronically over-commit to early estimates because stakeholders treat a Day-1 guess as a commitment. Steve McConnell's *Cone of Uncertainty* is one of the most cited ideas in software estimation — a concept-stage estimate can be off by **4× in either direction** — yet there was no free interactive tool that takes your estimate and phase and draws the actual cone. ConeCalc is that tool.

## Features

- **Live cone chart.** A log-scaled SVG cone with a shaded uncertainty band, a dashed center line for your estimate, and a marker at your current phase.
- **The real multipliers.** McConnell's published figures, hard-coded: Concept ×4/÷4, Requirements ×2/÷2, Design ×1.5/÷1.5, Beta ×1.25/÷1.25, Code Complete ×1.1/÷1.1.
- **Every phase at a glance.** A table shows the optimistic / estimate / pessimistic range and the total span at every milestone, so you can show a stakeholder how re-estimating tightens the number.
- **Units that fit reality.** Days, weeks, months, hours, story points, or dollars — with correct pluralisation and currency formatting.
- **Shareable links.** Your inputs are encoded in the URL. Copy the link and whoever opens it sees the exact same cone. No account, no backend.
- **Private and static.** Runs entirely in your browser. No tracking, no external requests, no build step.

## How it works

The tool is a small static SPA with zero runtime dependencies:

- `index.html` — the full UI. It is the only file that touches the DOM and it imports every piece of logic from `src/` as ES modules.
- `src/phases.js` — McConnell's five milestones and their published multipliers.
- `src/units.js` — units plus human-readable number/currency formatting.
- `src/cone.js` — the pure math: turns an estimate + phase into low/high bounds and the geometry for the chart.
- `src/svg.js` — builds the cone as an SVG string (log-scaled so ×N and ÷N bands are visually symmetric, as in McConnell's own figure).
- `src/share.js` — encodes/decodes the whole state to and from the URL hash.
- `src/app.js` — thin DOM glue that wires the modules to the page.

Because all the logic lives in browser-global-free modules, the same code that runs the page also runs under Node for the test suite.

### The multipliers

| Phase | Optimistic | Pessimistic | Span |
| --- | --- | --- | --- |
| Initial Concept | ÷4 (0.25×) | ×4 | 16× |
| Requirements Complete | ÷2 (0.5×) | ×2 | 4× |
| Design Complete | ÷1.5 (0.67×) | ×1.5 | ~2.2× |
| Beta | ÷1.25 (0.8×) | ×1.25 | ~1.6× |
| Code Complete | ÷1.1 (0.9×) | ×1.1 | ~1.2× |

Source: Steve McConnell, *Software Estimation: Demystifying the Black Art* (Microsoft Press, 2006), Chapter 4. ConeCalc is an independent open-source project and is not affiliated with McConnell or Construx.

## Run tests locally

```
node --test
```

## License

MIT © 2026 Dukotah
