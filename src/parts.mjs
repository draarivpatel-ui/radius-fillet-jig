export const DESIGN = Object.freeze({
  clearanceMm: 0.4,
  minimumRequiredClearanceMm: 0.35,
  minimumWallMm: 2.6,
  requiredMinimumWallMm: 2.4,
  bedLimitMm: [180, 180],
  templateBaseThicknessMm: 8,
  templateFenceHeightMm: 5,
  templateFenceWidthMm: 5,
  radiusPairs: [[10, 15], [20, 25], [30, 35], [40, 45]],
  traySizeMm: 176,
  trayBaseThicknessMm: 6,
  trayWallThicknessMm: 3,
  trayWallHeightMm: 12,
  centerGauge: Object.freeze({ widthMm: 140, depthMm: 95, heightMm: 16, scribeSlotWidthMm: 2, minStockMm: 10, maxStockMm: 60 })
});

export function cornerTemplateDimensions(radiusSmall, radiusLarge) {
  if (!(radiusSmall > 0 && radiusLarge > radiusSmall)) throw new RangeError('radius pair must be positive and ascending');
  return {
    radiusSmall,
    radiusLarge,
    size: radiusLarge + 35,
    baseThickness: DESIGN.templateBaseThicknessMm,
    fenceHeight: DESIGN.templateFenceHeightMm,
    fenceWidth: DESIGN.templateFenceWidthMm,
    totalHeight: DESIGN.templateBaseThicknessMm + DESIGN.templateFenceHeightMm
  };
}

export function chordalRadiusError(radius, segments) {
  return radius * (1 - Math.cos(Math.PI / (4 * segments)));
}

export function cornerTemplateSegments(radiusLarge) {
  return Math.max(32, Math.ceil(radiusLarge * 1.8));
}

function arcIntermediatePoints(cx, cy, radius, startAngle, endAngle, segments) {
  const points = [];
  for (let i = 1; i < segments; i += 1) {
    const angle = startAngle + (endAngle - startAngle) * i / segments;
    points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return points;
}

export function cornerTemplateOutline(radiusSmall, radiusLarge) {
  const { size } = cornerTemplateDimensions(radiusSmall, radiusLarge);
  const segments = cornerTemplateSegments(radiusLarge);
  const outline = [
    [radiusSmall, 0],
    [size, 0],
    [size, size - radiusLarge],
    ...arcIntermediatePoints(size, size, radiusLarge, 1.5 * Math.PI, Math.PI, segments),
    [size - radiusLarge, size],
    [0, size],
    [0, radiusSmall],
    ...arcIntermediatePoints(0, 0, radiusSmall, Math.PI / 2, 0, segments)
  ];
  return { outline, segments };
}

export function centerFinderOutline() {
  return [
    [0, 0], [20, 0], [69, 49], [69, 82], [71, 82], [71, 49], [120, 0], [140, 0], [140, 95], [0, 95]
  ];
}
