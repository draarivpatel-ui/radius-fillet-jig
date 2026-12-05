import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN, chordalRadiusError, cornerTemplateDimensions, cornerTemplateSegments } from '../src/parts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'stl', 'manifest.json'), 'utf8'));
const dimensions = JSON.parse(fs.readFileSync(path.join(root, 'stl', 'dimensions.json'), 'utf8'));

test('artifact set contains exactly four templates plus tray and center finder', () => {
  assert.equal(manifest.parts.length, 6);
  assert.deepEqual(manifest.parts.slice(0, 4).map((part) => [part.radiusSmall, part.radiusLarge]), DESIGN.radiusPairs);
  assert.equal(manifest.parts[4].kind, 'storage-tray');
  assert.equal(manifest.parts[5].kind, 'center-finder');
  for (const part of manifest.parts) assert.equal(part.shellCount, 1, part.fileName);
});

test('canonical dimensions match template, tray, and dovetail design intent', () => {
  assert.deepEqual(dimensions.template.radiusPairs, DESIGN.radiusPairs);
  assert.equal(dimensions.template.baseThicknessMm, 8);
  assert.equal(dimensions.template.fenceEmbedMm, 1);
  assert.equal(dimensions.tray.pocketRibCount, 0);
  assert.equal(dimensions.tray.keyUndersideAngleDegrees, 43);
  assert.equal(dimensions.tray.socketMouthWidthMm, 8);
  assert.equal(dimensions.tray.keyRootWidthMm, 7.2);
  assert.deepEqual(cornerTemplateDimensions(40, 45), { radiusSmall: 40, radiusLarge: 45, size: 80, baseThickness: 8, fenceHeight: 5, fenceWidth: 5, totalHeight: 13 });
  assert.ok(chordalRadiusError(45, cornerTemplateSegments(45)) <= 0.05);
});

test('independent manifold verifier passes every STL and assembly invariant', () => {
  const result = spawnSync('python3', ['test/verify_cad.py'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.failed, 0);
  assert.equal(report.passed, 8);
  assert.equal(report.assembly.seatedIntersectionMm3, 0);
  assert.ok(report.assembly.loweredPositiveControlMm3 > 100);
  for (const part of Object.values(report.files)) {
    assert.equal(part.shells, 1);
    assert.equal(part.downHorizontalArea, 0);
    assert.equal(part.over45Area, 0);
  }
});

test('generated artifacts are byte reproducible', async () => {
  const files = fs.readdirSync(path.join(root, 'stl')).sort();
  const crypto = await import('node:crypto');
  const digests = () => Object.fromEntries(files.map((file) => [file, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'stl', file))).digest('hex')]));
  const before = digests();
  const generated = spawnSync('python3', ['cad/generate_radius.py'], { cwd: root, encoding: 'utf8' });
  assert.equal(generated.status, 0, generated.stderr);
  assert.deepEqual(digests(), before);
});
