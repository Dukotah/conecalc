# ConeCalc

**Enter your current project phase and central estimate — ConeCalc renders your true uncertainty range as an interactive cone using McConnell's published multipliers, showing exactly how your confidence interval narrows as work progresses.**

![ConeCalc — a Cone of Uncertainty chart. A 20-week estimate at Design Complete is shown against an earlier, wider concept-stage estimate overlaid on the same cone, with optimistic/pessimistic bounds and per-phase axis labels.](assets/hero.png)

🔗 **Live demo: https://dukotah.github.io/conecalc/**

Software teams chronically over-commit to early estimates because stakeholders treat a Day-1 guess as a commitment. Steve McConnell's *Cone of Uncertainty* is one of the most cited ideas in software estimation — a concept-stage estimate can be off by **4× in either direction** — yet there was no free interactive tool that takes your estimate and phase and draws the actual cone. ConeCalc is that tool.

## Features

- **Live cone chart.** A log-scaled SVG cone with a shaded uncertainty band, a dashed center line for your estimate, and a marker at your current phase.
- **One-click image export.** Download the cone as **PNG** or **SVG**, or **copy the image** straight to your clipboard and paste it into Slack, a Jira ticket, or a slide. The exported file is fully self-contained (theme colors inlined), so it renders standalone outside the page.
- **Confidence language stakeholders can act on.** Every band is restated in probability terms — e.g. *"At Design Complete, ~90% of comparable projects land between 30 and 45 weeks — that leaves about 1 in 10 outside it."* — not just a bare multiplier. (Honestly framed as an interpretation of McConnell's observed error range, not a formal statistical interval.)
- **Tell your own re-estimation story.** Add the earlier, wider estimate you gave at a prior phase and ConeCalc overlays it on the same cone — a *"where you were vs where you are"* delta that makes the tightening personal to your project. It's part of the shareable link too.
- **Team-calibrated multipliers.** Defaults are McConnell's published bands, but if your team's historical accuracy differs you can override the ×high multiplier per phase (the ÷low is kept as its reciprocal). Overrides are guarded (finite, clamped) and encoded in the share link.
- **The real multipliers.** McConnell's published figures, hard-coded: Concept ×4/÷4, Requirements ×2/÷2, Design ×1.5/÷1.5, Beta ×1.25/÷1.25, Code Complete ×1.1/÷1.1.
- **Every phase at a glance.** A table shows the optimistic / estimate / pessimistic range and the total span at every milestone, so you can show a stakeholder how re-estimating tightens the number.
- **Units that fit reality.** Days, weeks, months, hours, story points, or dollars — with correct pluralisation and currency formatting.
- **Self-selling shared links.** Your inputs are encoded in the URL, and an Open Graph / Twitter card means a pasted link previews as a cone image in Slack/HN/Twitter instead of bare text. No account, no backend.
- **Private and static.** Runs entirely in your browser. No tracking, no external requests, no build step.

## How it works

The tool is a small static SPA with zero runtime dependencies:

- `index.html` — the full UI. It is the only file that touches the DOM and it imports every piece of logic from `src/` as ES modules.
- `src/phases.js` — McConnell's five milestones and their published multipliers.
- `src/units.js` — units plus human-readable number/currency formatting.
- `src/cone.js` — the pure math: turns an estimate + phase into low/high bounds and the geometry for the chart.
- `src/svg.js` — builds the cone as an SVG string (log-scaled so ×N and ÷N bands are visually symmetric, as in McConnell's own figure), plus the confidence-framed headline sentence.
- `src/confidence.js` — maps a band's ×N/÷N ratio to plain-English confidence language (the interpretation caveat lives here).
- `src/export.js` — turns the live SVG into a paste-anywhere artifact: inlines the theme colors, produces a standalone SVG/PNG, and copies to the clipboard. The string transforms are pure and unit-tested; the download/canvas/clipboard calls are thin browser-only wrappers.
- `src/share.js` — encodes/decodes the whole state (including custom multipliers and an earlier-estimate overlay) to and from the URL hash, backward-compatible with v1.0 links.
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

## Changelog

### v1.1 — from "a link I explain" to "an artifact I paste"

- **Image export.** Download PNG / Download SVG / Copy image, right next to Copy link. The exported file inlines the theme colors so it renders standalone anywhere you paste it.
- **Confidence framing.** The headline sentence is now restated in probability terms (~68% → ~95% across the lifecycle), with a visible caveat that this interprets McConnell's observed error range rather than claiming a formal statistical interval.
- **Earlier-estimate overlay.** Record the wider estimate you gave at a prior phase and see it overlaid on the same cone as a *where-you-were-vs-where-you-are* delta. Deep-linkable.
- **Team-calibrated multipliers.** Override the per-phase ×high band (guarded and clamped) when your team's historical accuracy differs from the textbook defaults. Deep-linkable.
- **Distribution polish.** A README hero image (generated from the real export path) and an Open Graph / Twitter card so pasted links preview as a cone.
- All existing behavior and share links are preserved; the added URL state is fully backward-compatible.

## Run tests locally

```
node --test
```

## License

MIT © 2026 Dukotah
