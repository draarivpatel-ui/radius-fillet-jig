import test from 'node:test';
import assert from 'node:assert/strict';
import {
  angleFromChord,
  bearingOffset,
  calculateAll,
  chordLength,
  cornerRemovalArea,
  cornerRemovalMass,
  cornerRemovalVolume,
  sagittaFromAngle,
  sagittaFromChord
} from '../src/calculator.mjs';

const nearly = (actual, expected, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('chord and sagitta match quarter-circle reference values', () => {
  nearly(chordLength(10, 90), Math.SQRT2 * 10);
  nearly(sagittaFromAngle(10, 90), 10 - Math.sqrt(50));
  nearly(sagittaFromChord(10, Math.SQRT2 * 10), 10 - Math.sqrt(50));
  nearly(angleFromChord(10, Math.SQRT2 * 10), 90);
});

test('semicircular chord and sagitta hit exact limits', () => {
  nearly(chordLength(12, 180), 24);
  nearly(sagittaFromAngle(12, 180), 12);
  nearly(sagittaFromChord(12, 24), 12);
});

test('bearing offset uses signed cutter minus bearing radius difference', () => {
  nearly(bearingOffset(12.7, 9.5), 1.6);
  nearly(bearingOffset(9.5, 12.7), -1.6);
  nearly(bearingOffset(12, 12), 0);
});

test('corner material removal equations are exact for radius ten', () => {
  const area = 100 * (1 - Math.PI / 4);
  nearly(cornerRemovalArea(10), area);
  nearly(cornerRemovalVolume(10, 18), area * 18);
  nearly(cornerRemovalMass(10, 18, 0.7), area * 18 / 1000 * 0.7);
});

test('calculateAll returns internally consistent chord and sagitta', () => {
  const result = calculateAll({
    radius: 25,
    angleDegrees: 90,
    cutterDiameter: 12.7,
    bearingDiameter: 9.5,
    stockThickness: 18,
    density: 0.7
  });
  nearly(result.sagitta, result.sagittaChecked, 1e-9);
  nearly(result.chord, 25 * Math.SQRT2);
  nearly(result.bearingOffset, 1.6);
  assert.ok(result.removalVolume > 0);
  assert.ok(result.removalMassGrams > 0);
});

test('invalid inputs are rejected deterministically', () => {
  assert.throws(() => chordLength(0, 90), /radius/);
  assert.throws(() => chordLength(10, 0), /angleDegrees/);
  assert.throws(() => chordLength(10, 181), /angleDegrees/);
  assert.throws(() => sagittaFromChord(10, 20.1), /chord/);
  assert.throws(() => bearingOffset(0, 10), /cutterDiameter/);
  assert.throws(() => cornerRemovalVolume(10, -1), /stockThickness/);
});
