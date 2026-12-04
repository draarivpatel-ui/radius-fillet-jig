import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBinarySTL, validateMesh } from './geometry.mjs';
import { DESIGN } from './parts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stlDirectory = path.join(root, 'stl');
const manifestPath = path.join(stlDirectory, 'manifest.json');

function check(results, passed, label, details = '') {
  results.checks += 1;
  if (passed) {
    results.passed += 1;
    results.passedLabels.push(label);
  } else {
    results.failed += 1;
    results.failures.push(details ? `${label}: ${details}` : label);
  }
}

export function auditDirectory(directory = stlDirectory) {
  const results = {
    checks: 0,
    passed: 0,
    failed: 0,
    failures: [],
    passedLabels: [],
    filesAudited: 0,
    totalTriangles: 0,
    totalVolumeMm3: 0,
    shellCount: 0,
    parts: []
  };
  if (!fs.existsSync(path.join(directory, 'manifest.json'))) {
    check(results, false, 'manifest exists', path.join(directory, 'manifest.json'));
    return results;
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  check(results, manifest.units === 'millimetres', 'manifest uses millimetres');
  check(results, Array.isArray(manifest.parts) && manifest.parts.length === 6, 'six printable parts are present', `got ${manifest.parts?.length}`);

  const templateParts = manifest.parts.filter((part) => part.kind === 'corner-template');
  const pairs = templateParts.map((part) => [part.radiusSmall, part.radiusLarge]);
  check(results, JSON.stringify(pairs) === JSON.stringify(DESIGN.radiusPairs), 'template set covers R10/R15, R20/R25, R30/R35, R40/R45');

  for (const part of manifest.parts) {
    const filePath = path.join(directory, part.fileName);
    if (!fs.existsSync(filePath)) {
      check(results, false, `${part.fileName} exists`);
      continue;
    }
    results.filesAudited += 1;
    let mesh;
    try {
      mesh = parseBinarySTL(fs.readFileSync(filePath));
    } catch (error) {
      check(results, false, `${part.fileName} is a well-formed binary STL`, error.message);
      continue;
    }
    const validation = validateMesh(mesh);
    results.totalTriangles += validation.triangleCount;
    results.totalVolumeMm3 += validation.volume;
    results.shellCount += validation.shellCount;
    check(results, validation.triangleCount === part.triangles, `${part.fileName} triangle count matches manifest`);
    check(results, validation.errors.length === 0, `${part.fileName} watertight consistently oriented manifold`, validation.errors.join('; '));
    check(results, validation.volume > 0, `${part.fileName} positive volume`, `${validation.volume}`);
    check(results, validation.bbox.size[0] <= DESIGN.bedLimitMm[0] && validation.bbox.size[1] <= DESIGN.bedLimitMm[1], `${part.fileName} fits 180 x 180 mm bed`, `${validation.bbox.size[0].toFixed(3)} x ${validation.bbox.size[1].toFixed(3)} mm`);
    check(results, validation.shellCount === part.spec.manifoldShellsExpected, `${part.fileName} expected manifold shell count`, `${validation.shellCount} vs ${part.spec.manifoldShellsExpected}`);
    check(results, part.spec.minimumWallMm >= DESIGN.requiredMinimumWallMm, `${part.fileName} structural wall >= 2.4 mm`, `${part.spec.minimumWallMm} mm`);

    if (part.kind === 'corner-template') {
      check(results, part.spec.alignmentFenceCount >= 2, `${part.fileName} has raised dual alignment fences`, `${part.spec.alignmentFenceCount} fence rails`);
      check(results, part.spec.raisedFenceHeightMm >= 4, `${part.fileName} fence height is raised and printable`, `${part.spec.raisedFenceHeightMm} mm`);
      check(results, part.spec.maxRadialDeviationMm <= 0.05, `${part.fileName} corner-radius chordal accuracy <= 0.05 mm`, `${part.spec.maxRadialDeviationMm.toFixed(5)} mm`);
      check(results, part.spec.dimensions.size >= Math.max(part.radiusSmall, part.radiusLarge) + 30, `${part.fileName} has working margin around radius profiles`);
    }
    if (part.kind === 'storage-tray') {
      check(results, part.spec.pocketClearancePerSideMm >= DESIGN.minimumRequiredClearanceMm, `${part.fileName} storage pocket clearance >= 0.35 mm`, `${part.spec.pocketClearancePerSideMm} mm per side`);
      check(results, part.spec.dovetailClearanceMm >= DESIGN.minimumRequiredClearanceMm, `${part.fileName} dovetail interlock clearance >= 0.35 mm`, `${part.spec.dovetailClearanceMm} mm`);
      check(results, part.spec.dovetailRibCount >= 4, `${part.fileName} includes dovetail interlock geometry`, `${part.spec.dovetailRibCount} ribs`);
      check(results, part.spec.dovetailSocketCount === 2 && part.spec.dovetailKeyCount === 2, `${part.fileName} includes keyed and socketed tray-to-tray dovetails`, `${part.spec.dovetailKeyCount} keys / ${part.spec.dovetailSocketCount} sockets`);
    }
    if (part.kind === 'center-finder') {
      check(results, part.spec.jawAngleDegrees === 90, `${part.fileName} uses a 90-degree self-centering jaw`);
      check(results, part.spec.stockRangeMm[0] <= 10 && part.spec.stockRangeMm[1] >= 60, `${part.fileName} covers 10-60 mm stock`, `${part.spec.stockRangeMm.join('-')} mm`);
      check(results, part.spec.scribeSlotWidthMm >= 1.8 && part.spec.scribeSlotWidthMm <= 2.4, `${part.fileName} scribing slot is printable and pencil-compatible`, `${part.spec.scribeSlotWidthMm} mm`);
      check(results, part.spec.jawCapacityMarginMm >= 5, `${part.fileName} jaw contact length has capacity margin`, `${part.spec.jawCapacityMarginMm.toFixed(2)} mm`);
    }
    results.parts.push({
      fileName: part.fileName,
      triangles: validation.triangleCount,
      volumeMm3: validation.volume,
      shells: validation.shellCount,
      bboxMm: validation.bbox.size
    });
  }
  return results;
}

export function formatAuditReport(results) {
  const lines = [
    `files audited: ${results.filesAudited}`,
    `checks passed: ${results.passed}`,
    `checks failed: ${results.failed}`,
    `total triangles: ${results.totalTriangles}`,
    `total manifold shells: ${results.shellCount}`,
    `total positive volume: ${results.totalVolumeMm3.toFixed(2)} mm^3`
  ];
  if (results.failures.length > 0) {
    lines.push('failures:');
    for (const failure of results.failures) lines.push(`- ${failure}`);
  }
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const results = auditDirectory(stlDirectory);
  fs.writeFileSync(path.join(root, 'audit-report.json'), `${JSON.stringify(results, null, 2)}\n`);
  console.log(formatAuditReport(results));
  if (results.failed > 0) process.exitCode = 1;
}
