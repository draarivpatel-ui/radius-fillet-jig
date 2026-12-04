import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function auditDirectory(directory = path.join(root, 'stl')) {
  const script = path.join(root, 'test', 'verify_cad.py');
  const result = spawnSync('python3', [script], { cwd: root, encoding: 'utf8' });
  if (result.error) throw result.error;
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch (error) {
    return { checks: 1, passed: 0, failed: 1, failures: [`verifier JSON parse failed: ${result.stderr || error.message}`], parts: [] };
  }
  return {
    checks: report.checks.length,
    passed: report.passed,
    failed: report.failed,
    failures: report.checks.filter((check) => !check.pass).map((check) => check.name),
    passedLabels: report.checks.filter((check) => check.pass).map((check) => check.name),
    filesAudited: Object.keys(report.files ?? {}).length,
    totalTriangles: Object.values(report.files ?? {}).reduce((sum, part) => sum + part.triangles, 0),
    totalVolumeMm3: Object.values(report.files ?? {}).reduce((sum, part) => sum + part.volume, 0),
    shellCount: Object.values(report.files ?? {}).reduce((sum, part) => sum + part.shells, 0),
    assembly: report.assembly,
    parts: report.files,
    verifierExitCode: result.status,
    verifierStderr: result.stderr
  };
}

export function formatAuditReport(results) {
  const lines = [
    `files audited: ${results.filesAudited}`,
    `checks passed: ${results.passed}`,
    `checks failed: ${results.failed}`,
    `total manifold shells: ${results.shellCount}`,
    `largest-template seated interference: ${results.assembly?.seatedIntersectionMm3 ?? 'missing'} mm^3`
  ];
  for (const failure of results.failures) lines.push(`- ${failure}`);
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const results = auditDirectory();
  fs.writeFileSync(path.join(root, 'audit-report.json'), `${JSON.stringify(results, null, 2)}\n`);
  console.log(formatAuditReport(results));
  if (results.failed > 0 || results.verifierExitCode !== 0) process.exitCode = 1;
}
