const EPSILON = 1e-12;

function positiveFinite(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number`);
  }
  return value;
}

function chordLength(radius, angleDegrees) {
  positiveFinite(radius, 'radius');
  if (!Number.isFinite(angleDegrees) || angleDegrees <= 0 || angleDegrees > 180) {
    throw new RangeError('angleDegrees must be in the range (0, 180]');
  }
  const theta = angleDegrees * Math.PI / 180;
  return 2 * radius * Math.sin(theta / 2);
}

function sagittaFromAngle(radius, angleDegrees) {
  positiveFinite(radius, 'radius');
  if (!Number.isFinite(angleDegrees) || angleDegrees <= 0 || angleDegrees > 180) {
    throw new RangeError('angleDegrees must be in the range (0, 180]');
  }
  const theta = angleDegrees * Math.PI / 180;
  return radius * (1 - Math.cos(theta / 2));
}

function sagittaFromChord(radius, chord) {
  positiveFinite(radius, 'radius');
  positiveFinite(chord, 'chord');
  if (chord > 2 * radius + EPSILON) {
    throw new RangeError('chord cannot exceed twice the radius');
  }
  return radius - Math.sqrt(Math.max(0, radius * radius - (chord / 2) ** 2));
}

function angleFromChord(radius, chord) {
  positiveFinite(radius, 'radius');
  positiveFinite(chord, 'chord');
  if (chord > 2 * radius + EPSILON) {
    throw new RangeError('chord cannot exceed twice the radius');
  }
  return 2 * Math.asin(Math.min(1, chord / (2 * radius))) * 180 / Math.PI;
}

function bearingOffset(cutterDiameter, bearingDiameter) {
  positiveFinite(cutterDiameter, 'cutterDiameter');
  positiveFinite(bearingDiameter, 'bearingDiameter');
  return (cutterDiameter - bearingDiameter) / 2;
}

function cornerRemovalArea(radius) {
  positiveFinite(radius, 'radius');
  return radius * radius * (1 - Math.PI / 4);
}

function cornerRemovalVolume(radius, stockThickness) {
  positiveFinite(stockThickness, 'stockThickness');
  return cornerRemovalArea(radius) * stockThickness;
}

function cornerRemovalMass(radius, stockThickness, densityGramsPerCubicCentimeter) {
  positiveFinite(densityGramsPerCubicCentimeter, 'densityGramsPerCubicCentimeter');
  return cornerRemovalVolume(radius, stockThickness) / 1000 * densityGramsPerCubicCentimeter;
}

function calculateAll({ radius, angleDegrees = 90, cutterDiameter, bearingDiameter, stockThickness, density = 0.7 }) {
  const chord = chordLength(radius, angleDegrees);
  return {
    chord,
    sagitta: sagittaFromAngle(radius, angleDegrees),
    sagittaChecked: sagittaFromChord(radius, chord),
    bearingOffset: bearingOffset(cutterDiameter, bearingDiameter),
    removalArea: cornerRemovalArea(radius),
    removalVolume: cornerRemovalVolume(radius, stockThickness),
    removalMassGrams: cornerRemovalMass(radius, stockThickness, density)
  };
}

globalThis.RadiusFilletCalc = Object.freeze({
  chordLength,
  sagittaFromAngle,
  sagittaFromChord,
  angleFromChord,
  bearingOffset,
  cornerRemovalArea,
  cornerRemovalVolume,
  cornerRemovalMass,
  calculateAll
});
