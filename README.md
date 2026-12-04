# RadiusFillet Pro

RadiusFillet Pro is a zero-dependency, local-only parametric jig set for the MakerWorld Jigs Contest draft entry:

1. Four modular dual-radius corner template blocks: **R10/R15, R20/R25, R30/R35, R40/R45 mm**. Each block has concave quarter-circle reference profiles at diagonal corners plus raised perpendicular alignment rails.
2. A modular storage tray with four pockets, tray-to-tray keyed/socketed vertical dovetails, and low dovetail-profile pocket ribs.
3. A self-centering 90-degree board-edge center-finder/scribing gauge for nominal **10–60 mm** stock.

The repository contains both an editable OpenSCAD reference model and a pure JavaScript binary-STL generator. The calculator page is offline HTML/SVG/JavaScript and has no CDN, npm runtime package, network service, or external asset dependency.

## Repository layout

| Path | Purpose |
|---|---|
| `index.html` | Offline interactive chord/sagitta, router-bearing offset, and material-removal calculator with live SVG diagram |
| `openscad/radius_fillet_pro.scad` | Parametric OpenSCAD reference model; no external OpenSCAD libraries |
| `src/calculator.js` | Browser-compatible zero-dependency calculation engine |
| `src/calculator.mjs` | Node ES-module wrapper used by tests |
| `src/geometry.mjs` | Polygon triangulation, prism construction, manifold validation, binary STL encode/decode |
| `src/parts.mjs` | Parametric part dimensions and mesh construction |
| `src/generate-stl.mjs` | Deterministic STL generator |
| `src/audit.mjs` | Strict artifact audit for clearance, walls, radius accuracy, manifold topology, positive volume, and bed fit |
| `test/` | Deterministic `node --test` suite |
| `MAKERWORLD_LISTING.md` | Draft listing copy; not submission-ready until real print photos exist |

Generated artifacts are written to `stl/` and are intentionally gitignored so they can be regenerated deterministically.

## Requirements

- Node.js 18 or newer for generation, tests, and audit.
- No npm dependencies are required; there is no install step.
- OpenSCAD is optional and only needed if you want to inspect or modify the `.scad` reference model.

## Quick start

```sh
npm test
npm run build
npm run audit
```

Equivalent direct commands:

```sh
node --test
node src/generate-stl.mjs
node src/audit.mjs
```

The audit does not silently repair or regenerate artifacts when invoked directly. It parses the binary STL files, validates consistently oriented watertight manifold shells, positive volume, expected shell counts, bounding-box bed fit, declared minimum structural walls, corner-profile chordal deviation, tray/dovetail clearance, and center-finder capacity.

## Generated STL files

Running the generator produces:

- `corner-template-r10-r15.stl`
- `corner-template-r20-r25.stl`
- `corner-template-r30-r35.stl`
- `corner-template-r40-r45.stl`
- `storage-tray-dovetail.stl`
- `center-finder-90deg-scribing-gauge.stl`
- `manifest.json` with dimensions, validation metadata, and design constraints

All coordinates are millimetres. Every generated artifact fits within a 180 x 180 mm nominal bed area.

## Design notes and print-use cautions

- Nominal design clearance is **0.4 mm** where parts interlock; the audit floor is **0.35 mm**.
- Nominal minimum structural wall thickness is **2.6 mm**; the audit floor is **2.4 mm**.
- Template arcs are polygonal STL approximations. Segment counts are chosen so the maximum chordal radial deviation is no more than **0.05 mm**, verified by audit.
- The Node generator emits compound STL files whose constituent solids are independently closed, consistently oriented manifold shells. The OpenSCAD reference model uses constructive solid geometry unions and is the editable source for further refinement.
- The center-finder uses fixed perpendicular V-jaw faces; the 2 mm slot lies on the center bisector. It is intended as a scribing guide, not as a cutting tool.
- Router templates must be clamped or otherwise secured according to safe shop practice. Never rely on hand pressure alone near a rotating cutter.

## Offline calculator

Open `index.html` in a browser. It calculates:

- circular chord length from radius and included angle,
- sagitta from angle or chord,
- signed router-bearing template offset,
- material area, volume, and approximate mass removed when a square corner is replaced by a quarter-radius.

The calculator uses the same formulas tested in `test/calculator.test.mjs` and performs no network access.

## Contest status

This is a local draft project only. Nothing in this repository registers, uploads, submits, deploys, or publishes an entry. Before any manual MakerWorld upload, print the design, photograph at least three real printed results, verify the current official contest rules, and update `MAKERWORLD_LISTING.md` truthfully.
