import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditDirectory, formatAuditReport } from '../src/audit.mjs';

test('strict independent CAD audit passes current artifacts deterministically', () => {
  const first = auditDirectory();
  const second = auditDirectory();
  assert.equal(first.failed, 0, formatAuditReport(first));
  assert.equal(first.checks, 8);
  assert.equal(first.passed, 8);
  assert.equal(first.filesAudited, 6);
  assert.equal(first.shellCount, 6);
  assert.equal(first.assembly.seatedIntersectionMm3, 0);
  assert.deepEqual(second.passedLabels, first.passedLabels);
});

test('audit exposes useful artifact metrics', () => {
  const results = auditDirectory();
  assert.ok(results.totalTriangles > 1000);
  assert.ok(results.totalVolumeMm3 > 100000);
  assert.equal(results.verifierExitCode, 0);
  assert.match(formatAuditReport(results), /largest-template seated interference: 0 mm\^3/);
});
