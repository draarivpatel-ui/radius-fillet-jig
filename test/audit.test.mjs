import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditDirectory, formatAuditReport } from '../src/audit.mjs';
import { validateMesh, writeBinarySTL } from '../src/geometry.mjs';
import { makeAllParts } from '../src/parts.mjs';

function writeDeterministicArtifactSet(directory) {
  fs.mkdirSync(directory, { recursive: true });
  const manifest = {
    generator: 'RadiusFillet Pro pure-Node geometry generator',
    units: 'millimetres',
    generatedDeterministically: true,
    parts: []
  };
  for (const part of makeAllParts()) {
    const validation = validateMesh(part.mesh);
    assert.equal(validation.valid, true, validation.errors.join('; '));
    fs.writeFileSync(path.join(directory, part.fileName), writeBinarySTL(part.mesh, part.id));
    manifest.parts.push({
      id: part.id,
      fileName: part.fileName,
      kind: part.kind,
      triangles: validation.triangleCount,
      volumeMm3: validation.volume,
      shellCount: validation.shellCount,
      bboxMm: validation.bbox,
      spec: part.spec,
      radiusSmall: part.radiusSmall,
      radiusLarge: part.radiusLarge
    });
  }
  fs.writeFileSync(path.join(directory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

test('strict audit passes a freshly generated deterministic artifact set', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'radius-fillet-audit-'));
  writeDeterministicArtifactSet(directory);
  const results = auditDirectory(directory);
  assert.equal(results.failed, 0, formatAuditReport(results));
  assert.equal(results.checks, 63);
  assert.equal(results.passed, 63);
  assert.equal(results.filesAudited, 6);
  assert.equal(results.totalTriangles, 2260);
  assert.equal(results.shellCount, 35);
  assert.ok(results.totalVolumeMm3 > 500000);
  const report = formatAuditReport(results);
  assert.match(report, /checks passed: 63/);
  assert.match(report, /checks failed: 0/);
});

test('audit rejects a missing manifest instead of regenerating artifacts', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'radius-fillet-empty-'));
  const results = auditDirectory(directory);
  assert.equal(results.failed, 1);
  assert.match(results.failures[0], /manifest exists/);
});
