# Underfloor Heating Designer — house fork

A fork of [Underfloor Heating Designer](https://github.com/ArendJanKramer/underfloor-heating-designer)
by Arend Jan Kramer, extended for planning our own house: import a floorplan image,
calibrate it to real-world scale, trace the rooms, and generate a counterflow-spiral
pipe circuit per room — with real pipe lengths, circuit-length budgets (supply/return
leads included), and installable output.

Everything runs client-side. Nothing is uploaded anywhere.

## Status

Actively being built. See the [milestones](../../milestones) and
[issues](../../issues) for the roadmap:

- **M1 — Fork, CI & foundation**: CI, Playwright smoke E2E, undo/redo, project settings + heat-pump preset
- **M2 — Exclusion zones & openings**: no-pipe areas (bathtub, kitchen island), door marking
- **M3 — Auto lead routing & auto-split**: A* leader routing to the manifold, splitting oversized rooms
- **M4 — Outputs**: circuits table, pipe shopping list, vector PDF export at print scale
- **M5 — E2E depth & polish**: full E2E flows, visual regression, user guide

## Getting started

```bash
npm install
npm run dev      # development server
npm run build    # production build
npm test         # unit tests (Vitest)
npm run lint     # ESLint
```

## How it works

- **Import** a floorplan (PNG/JPG/WEBP/GIF or DXF) as the background layer.
- **Calibrate**: click two points with a known real-world distance.
- **Trace** rooms as polygon zones; set per-zone pipe spacing and wall padding.
- **Place the manifold** and route each zone's supply/return leader to it.
- Each zone gets a **counterflow spiral** (supply spirals inward, return weaves back
  out between the supply runs) with bend-radius-aware corners and computed length.

All geometry is in millimetres internally; pixels only exist at the canvas edge.

## Tech

Vite + React + TypeScript, Konva/react-konva (canvas), zustand (state),
Vitest (unit tests), Playwright (E2E).

## Attribution

Forked from [underfloor-heating-designer](https://github.com/ArendJanKramer/underfloor-heating-designer)
by Arend Jan Kramer ([ufhdesigner.com](https://ufhdesigner.com)), licensed under the
[Apache License 2.0](LICENSE) — including its rectilinear counterflow-spiral generator,
zone editor and manifold-routing foundation. This fork adapts it for a specific house
project; the license and copyright notices are retained.
