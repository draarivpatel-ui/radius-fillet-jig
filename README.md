# RadiusFillet Pro

RadiusFillet Pro is a parametric jig set for corner-radius layout, router-template work, storage, and board-edge center scribing. Its printable artifacts are boolean-unioned before export, so every physical printed part is one watertight manifold shell rather than a concatenation of overlapping solids.

## Kit contents

1. Four dual-radius corner templates, R10/R15, R20/R25, R30/R35, and R40/R45 mm. Raised alignment rails are unioned into the template bases with a 1 mm boolean embed.
2. A four-pocket storage tray with keyed and socketed tray-to-tray dovetails. The former fixed pocket ribs are removed because they intersected a normally seated template. Outward key undersides are tapered at 45 degrees, avoiding unsupported horizontal cantilevers.
3. A fixed 90 degree center-finder and scribing gauge for nominal 10 to 60 mm stock.

The repository also contains an editable OpenSCAD reference model and an offline HTML/SVG/JavaScript calculator with no CDN or network runtime dependency.

## Repository layout

| Path | Purpose |
|---|---|
| `index.html` | Offline chord, sagitta, bearing-offset, and material-removal calculator |
| `openscad/radius_fillet_pro.scad` | Parametric OpenSCAD inspection reference |
| `cad/generate_radius.py` | Canonical manifold3d boolean STL generator |
| `stl/*.stl` | Generated single-shell printable meshes |
| `stl/manifest.json` | Artifact metadata and validation envelope |
| `stl/dimensions.json` | Canonical byte-reproducible dimensional source |
| `src/calculator.js` | Browser-compatible calculation engine |
| `src/audit.mjs` | Audit wrapper for the independent CAD verifier |
| `test/verify_cad.py` | Independent STL topology, overhang, and assembly-interference verifier |
| `test/` | Non-browser Node and Python regression tests |
| `MAKERWORLD_LISTING.md` | Draft listing copy, not submission-ready until real print photos exist |

## Requirements

- Python 3.9 or newer with `numpy`, `manifold3d`, and `trimesh` available for STL generation and boolean verification
- Node.js 18 or newer for the test suite and calculator tests
- OpenSCAD only for inspecting or modifying the reference model

The browser calculator itself remains dependency-free. The Python packages are build-time CAD and verification tools, not browser or runtime dependencies.

## Generate, test, and audit

```sh
python3 cad/generate_radius.py
npm test
npm run audit
```

`npm test` regenerates the artifacts first and then runs the non-browser suite. Regression coverage includes binary STL structure, watertight consistently oriented single-shell topology, positive volume, zero degenerate or duplicate triangles, zero unsupported horizontal downward area above the bed, canonical dimensions, byte reproducibility, and zero interference for the largest template seated in the lower-left tray pocket. A deliberate lowered-template control must intersect, proving that the zero-interference result is not a dead boolean test.

## Printing notes

Print every STL in the orientation supplied by the file. The largest flat face is on the bed. Suggested starting points only, not physical-print claims, are PLA or PETG, 0.16 to 0.24 mm layers, four or more perimeters, and 30 to 50 percent infill. Measure printed template radii, pocket clearances, and dovetail fit before use.

## Image and physical-validation status

Repository images are CAD-render or diagram images only and are not physical-print photographs. No physical print, measurement, router use, or shop-use validation is claimed. At least three genuine printed photographs and measured fit results are mandatory before any MakerWorld upload.

## Contest status

This is draft project copy. Nothing in this repository registers, uploads, submits, deploys, or publishes a MakerWorld entry. Verify current contest rules and print and measure the design before any manual upload.
