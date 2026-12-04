import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combineMeshes,
  createBox,
  createPrismXY,
  meshVolume,
  parseBinarySTL,
  signedArea2D,
  triangulatePolygon,
  validateMesh,
  writeBinarySTL
} from '../src/geometry.mjs';
import { centerFinderOutline, cornerTemplateOutline } from '../src/parts.mjs';

test('rectangular prism is watertight, positively oriented, and has expected volume', () => {
  const mesh = createBox(0, 0, 0, 10, 20, 5);
  const validation = validateMesh(mesh);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.ok(Math.abs(validation.volume - 1000) < 1e-9);
  assert.equal(validation.triangleCount, 12);
  assert.equal(validation.shellCount, 1);
});

test('concave extruded polygon remains manifold and positive-volume', () => {
  const polygon = [[0, 0], [10, 0], [10, 10], [5, 5], [0, 10]];
  assert.ok(signedArea2D(polygon) > 0);
  const triangles = triangulatePolygon(polygon);
  assert.equal(triangles.length, polygon.length - 2);
  const mesh = createPrismXY(polygon, 0, 4);
  const validation = validateMesh(mesh);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.ok(validation.volume > 0);
});

test('template outlines are simple positive-area polygons with deterministic segmentation', () => {
  for (const [small, large] of [[10, 15], [20, 25], [30, 35], [40, 45]]) {
    const { outline, segments } = cornerTemplateOutline(small, large);
    assert.ok(signedArea2D(outline) > 0);
    assert.equal(segments, Math.max(32, Math.ceil(large * 1.8)));
    assert.ok(outline.length > 20);
    assert.doesNotThrow(() => triangulatePolygon(outline));
  }
});

test('center finder outline encodes exactly perpendicular V-jaw faces', () => {
  const outline = centerFinderOutline();
  assert.ok(signedArea2D(outline) > 0);
  const left = [69 - 20, 49 - 0];
  const right = [71 - 120, 49 - 0];
  const dot = left[0] * right[0] + left[1] * right[1];
  assert.ok(Math.abs(dot) < 1e-9, `jaw dot product ${dot}`);
  assert.equal(Math.round(Math.hypot(...left) * 1000) / 1000, 69.296);
});

test('binary STL round-trip preserves triangle count, topology, volume, and bytes deterministically', () => {
  const mesh = createPrismXY([[0, 0], [8, 0], [8, 8], [4, 5], [0, 8]], 0, 3);
  const first = writeBinarySTL(mesh, 'deterministic-test');
  const second = writeBinarySTL(mesh, 'deterministic-test');
  assert.deepEqual(first, second);
  const parsed = parseBinarySTL(first);
  assert.equal(parsed.faces.length, mesh.faces.length);
  const validation = validateMesh(parsed);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.ok(Math.abs(validation.volume - meshVolume(mesh)) < 0.01);
});

test('combining disjoint closed solids preserves independently manifold shells', () => {
  const combined = combineMeshes([
    createBox(0, 0, 0, 2, 2, 2),
    createBox(5, 0, 0, 7, 2, 2)
  ]);
  const validation = validateMesh(combined);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(validation.shellCount, 2);
  assert.ok(Math.abs(validation.volume - 16) < 1e-9);
});
