# Draft MakerWorld Listing — RadiusFillet Pro

> **MANDATORY BEFORE ANY MANUAL UPLOAD:** Add at least **three real photographs of actually printed parts**. These must be genuine photos of the physical print made for this project. Do not use renders as substitutes, do not use stock imagery, and do not claim the design has been printed until it has actually been printed. This draft currently makes **zero print-success claims** and includes no photographs.
>
> This file is only local draft copy. It does not upload, register, submit, or publish anything. Verify the current official MakerWorld Jigs Contest rules, deadlines, licenses, and eligibility requirements immediately before manual submission. The working deadline recorded for this draft is **January 11, 2027 23:59 UTC**.

## Draft title

RadiusFillet Pro — Modular Corner-Radius Router/Scribing Template & Center-Finder Jig

## Draft short description

A zero-hardware printable workshop jig set with four modular dual-radius corner templates, a compact dovetail-profile storage tray, and a fixed 90-degree self-centering board-edge scribing gauge. Includes an offline calculator for chord, sagitta, router-bearing offset, and material removal.

## Draft long description

RadiusFillet Pro is a compact layout-and-template system for rounding, checking, and marking consistent corner radii on small woodworking and sheet-goods projects.

The set includes:

- Four modular dual-radius template blocks covering R10/R15, R20/R25, R30/R35, and R40/R45 mm.
- Raised perpendicular alignment rails on every template block.
- A four-pocket storage tray with tray-to-tray keyed/socketed vertical dovetails and low dovetail-profile pocket ribs.
- A fixed 90-degree center-finder/scribing gauge intended for nominal 10–60 mm stock.
- A parametric OpenSCAD reference model.
- A deterministic, dependency-free JavaScript STL generator.
- An offline browser calculator for radius chord/sagitta, router-bearing offset, and material removal.

The corner templates are intended for layout, scribing, sanding guidance, and appropriately secured router-template work. Always clamp the template and workpiece safely. Do not rely on hand pressure alone near rotating tools.

The center finder uses two fixed perpendicular V-jaw faces. The center slot lies on the jaw-angle bisector, helping mark the centerline of square-edged stock without screws, pins, magnets, or other hardware.

## Design intent

I wanted a small-radius template system that was easy to print without hardware, simple to store, and useful for both marking and controlled material removal. The radii are paired diagonally on each block so eight useful radii fit in four compact pieces. The tray keeps the set together in a small footprint, while the center finder handles common board-edge layout tasks.

## Draft print instructions

**These settings are a starting point only. Replace this section with measured results after the required real test print.**

- Material: PLA, PETG, or another dimensionally stable rigid filament suitable for workshop templates.
- Suggested layer height: 0.16–0.24 mm.
- Suggested perimeter count: 4 or more.
- Suggested top/bottom layers: 5 or more.
- Suggested infill: 30–50% for template blocks; use a dense enough pattern to resist crushing when clamped.
- No hardware is required by the design.
- No adhesive assembly is required by the design.
- Print orientation: use the orientation in the supplied STL files unless your slicer analysis indicates otherwise.
- Check fit and dimensional accuracy on the first print before production use.

## Accuracy and safety notes

- Template curves are STL chordal approximations; the generator targets a maximum radial chordal deviation of 0.05 mm before printer tolerance.
- Actual printer calibration, filament shrinkage, slicing mode, and wear will affect final accuracy.
- For precision work, measure the printed template and use the included calculator to verify the resulting layout dimensions.
- The jig does not replace safe clamping, correct router-bit selection, eye protection, hearing protection, dust control, or machine-specific safety procedures.

## Files intended for upload

Upload only regenerated, current STL files plus any license/source files permitted by the contest. Do not upload local audit logs or machine-specific files.

## Photo checklist before publication

- [ ] Real printed photo 1: complete set arranged together
- [ ] Real printed photo 2: corner template in use or positioned on real stock
- [ ] Real printed photo 3: storage tray and center-finder details
- [ ] Optional additional real process photos
- [ ] Replace all untested print-setting language with measured, truthful results
- [ ] Verify license choice and attribution requirements
- [ ] Re-read and comply with current official contest rules

## Draft tags

`jig` `woodworking` `router-template` `corner-radius` `center-finder` `scribing` `workshop` `parametric` `zero-hardware`

## Compliance notes for this draft

- No personal identifying information is intentionally included.
- No local filesystem paths are included.
- No fake print claims are made.
- No submission, registration, deployment, or upload has been performed from this repository.
