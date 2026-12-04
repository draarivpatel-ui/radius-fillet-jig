import test from 'node:test';
import assert from 'node:assert/strict';
import { signedArea2D, triangulatePolygon, validateMesh } from '../src/geometry.mjs';
import { DESIGN, cornerTemplateDimensions, makeAllParts, makeCenterFinder, makeStorageTray, socketedLeftWallOutline, cornerTemplateOutline } from '../src/parts.mjs';

test('part set contains exactly four dual-radius templates plus tray and center finder', () => {
  const parts = makeAllParts();
  assert.equal(parts.length, 6);
  assert.deepEqual(parts.slice(0, 4).map((part) => [part.radiusSmall, part.radiusLarge]), DESIGN.radiusPairs);
  assert.equal(parts[4].kind, 'storage-tray');
  assert.equal(parts[5].kind, 'center-finder');
});

test('all generated printable parts are manifold positive-volume and fit a 180 mm square bed', () => {
  for (const part of makeAllParts()) {
    const validation = validateMesh(part.mesh);
    assert.equal(validation.valid, true, `${part.fileName}: ${validation.errors.join('; ')}`);
    assert.ok(validation.volume > 0, part.fileName);
    assert.ok(validation.bbox.size[0] <= 180, `${part.fileName} x size ${validation.bbox.size[0]}`);
    assert.ok(validation.bbox.size[1] <= 180, `${part.fileName} y size ${validation.bbox.size[1]}`);
    assert.equal(validation.shellCount, part.spec.manifoldShellsExpected, part.fileName);
    assert.ok(part.spec.minimumWallMm >= 2.4, part.fileName);
  }
});

test('dual-radius template arcs are concave corner-centered fillet references', () => {
  for (const [radiusSmall, radiusLarge] of DESIGN.radiusPairs) {
    const size = radiusLarge + 35;
    const { outline, segments } = cornerTemplateOutline(radiusSmall, radiusLarge);
    const smallArc = outline.filter(([x, y]) => x > 1e-7 && y > 1e-7 && Math.abs(Math.hypot(x, y) - radiusSmall) < 1e-7);
    const largeArc = outline.filter(([x, y]) => x < size - 1e-7 && y < size - 1e-7 && Math.abs(Math.hypot(size - x, size - y) - radiusLarge) < 1e-7);
    assert.equal(smallArc.length, segments - 1, `R${radiusSmall} arc must be centered on the lower-left corner`);
    assert.equal(largeArc.length, segments - 1, `R${radiusLarge} arc must be centered on the upper-right corner`);
  }
});

test('dual-radius template dimensions and fences satisfy design envelopes', () => {
  assert.deepEqual(cornerTemplateDimensions(40, 45), {
    radiusSmall: 40,
    radiusLarge: 45,
    size: 80,
    baseThickness: 8,
    fenceHeight: 5,
    fenceWidth: 5,
    totalHeight: 13
  });
  for (const part of makeAllParts().filter((item) => item.kind === 'corner-template')) {
    assert.equal(part.spec.alignmentFenceCount, 4);
    assert.ok(part.spec.raisedFenceHeightMm >= 4);
    assert.ok(part.spec.fenceEmbedMm >= 0.2, `${part.fileName}: rails must overlap the base volume`);
    assert.ok(part.spec.maxRadialDeviationMm <= 0.05, `${part.fileName}: ${part.spec.maxRadialDeviationMm}`);
    assert.ok(part.spec.dimensions.size <= 80);
  }
});

test('storage tray pocket and dovetail clearances meet strict FDM limits', () => {
  const tray = makeStorageTray();
  assert.equal(tray.spec.dimensions.size, 176);
  assert.equal(tray.spec.pocketInsideMm, 81.5);
  assert.equal(tray.spec.largestTemplateMm, 80);
  assert.equal(tray.spec.pocketClearancePerSideMm, 0.75);
  assert.ok(tray.spec.pocketClearancePerSideMm >= 0.35);
  assert.ok(tray.spec.dovetailClearanceMm >= 0.35);
  assert.equal(tray.spec.dovetailRibCount, 4);
  assert.equal(tray.spec.dovetailSocketCount, 2);
  assert.equal(tray.spec.dovetailKeyCount, 2);
});

test('socketed tray wall is a simple positive-area dovetail outline', () => {
  const outline = socketedLeftWallOutline();
  assert.equal(outline.length, 12);
  assert.ok(signedArea2D(outline) > 0);
  assert.doesNotThrow(() => triangulatePolygon(outline));
  assert.deepEqual(outline.slice(4, 8), [[0, 135], [4, 138], [4, 124], [0, 127]]);
  assert.deepEqual(outline.slice(8, 12), [[0, 49], [4, 52], [4, 38], [0, 41]]);
});

test('center finder covers nominal 10-60 mm stock with a printable scribing slot', () => {
  const finder = makeCenterFinder();
  assert.deepEqual(finder.spec.stockRangeMm, [10, 60]);
  assert.equal(finder.spec.jawAngleDegrees, 90);
  assert.equal(finder.spec.scribeSlotWidthMm, 2);
  assert.ok(finder.spec.jawContactLengthMm > 69);
  assert.ok(finder.spec.jawCapacityMarginMm > 9);
  assert.equal(finder.spec.manifoldShellsExpected, 1);
});
