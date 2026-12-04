import { combineMeshes, createBox, createPrismXY, createPrismXZ } from './geometry.mjs';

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

function arcIntermediatePoints(cx, cy, radius, startAngle, endAngle, segments) {
  const points = [];
  for (let i = 1; i < segments; i += 1) {
    const angle = startAngle + (endAngle - startAngle) * i / segments;
    points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return points;
}

export function chordalRadiusError(radius, segments) {
  return radius * (1 - Math.cos(Math.PI / (4 * segments)));
}

export function cornerTemplateDimensions(radiusSmall, radiusLarge) {
  if (!(radiusSmall > 0 && radiusLarge > radiusSmall)) throw new RangeError('radius pair must be positive and ascending');
  const size = radiusLarge + 35;
  return {
    radiusSmall,
    radiusLarge,
    size,
    baseThickness: DESIGN.templateBaseThicknessMm,
    fenceHeight: DESIGN.templateFenceHeightMm,
    fenceWidth: DESIGN.templateFenceWidthMm,
    totalHeight: DESIGN.templateBaseThicknessMm + DESIGN.templateFenceHeightMm
  };
}

export function cornerTemplateOutline(radiusSmall, radiusLarge) {
  const { size } = cornerTemplateDimensions(radiusSmall, radiusLarge);
  const segments = Math.max(32, Math.ceil(radiusLarge * 1.8));
  const halfPi = Math.PI / 2;
  const outline = [
    [radiusSmall, 0],
    [size, 0],
    [size, size - radiusLarge],
    ...arcIntermediatePoints(size, size, radiusLarge, 1.5 * Math.PI, Math.PI, segments),
    [size - radiusLarge, size],
    [0, size],
    [0, radiusSmall],
    ...arcIntermediatePoints(0, 0, radiusSmall, halfPi, 0, segments)
  ];
  return { outline, segments };
}

export function makeCornerTemplate(radiusSmall, radiusLarge) {
  const dims = cornerTemplateDimensions(radiusSmall, radiusLarge);
  const { size, baseThickness, fenceHeight, fenceWidth } = dims;
  const { outline, segments } = cornerTemplateOutline(radiusSmall, radiusLarge);
  const zTop = baseThickness;
  const zFenceTop = baseThickness + fenceHeight;
  const zFenceBase = zTop - 0.4;
  const margin = 2;
  const meshes = [createPrismXY(outline, 0, baseThickness)];
  meshes.push(createBox(radiusSmall + margin, 0, zFenceBase, size - fenceWidth - margin, fenceWidth, zFenceTop));
  meshes.push(createBox(0, radiusSmall + margin, zFenceBase, fenceWidth, size - fenceWidth - margin, zFenceTop));
  meshes.push(createBox(margin, size - fenceWidth, zFenceBase, size - radiusLarge - margin, size, zFenceTop));
  meshes.push(createBox(size - fenceWidth, margin, zFenceBase, size, size - radiusLarge - margin, zFenceTop));
  const mesh = combineMeshes(meshes);
  const radialErrorSmall = chordalRadiusError(radiusSmall, segments);
  const radialErrorLarge = chordalRadiusError(radiusLarge, segments);
  return {
    id: `corner-template-r${radiusSmall}-r${radiusLarge}`,
    fileName: `corner-template-r${radiusSmall}-r${radiusLarge}.stl`,
    kind: 'corner-template',
    radiusSmall,
    radiusLarge,
    mesh,
    spec: {
      dimensions: dims,
      radialSegments: segments,
      maxRadialDeviationMm: Math.max(radialErrorSmall, radialErrorLarge),
      minimumWallMm: Math.min(baseThickness, fenceWidth),
      manifoldShellsExpected: meshes.length,
      alignmentFenceCount: 4,
      raisedFenceHeightMm: fenceHeight,
      fenceEmbedMm: zTop - zFenceBase
    }
  };
}

function createDovetailRib(xCenter, y0, y1, z0, height, rootWidth, crownWidth) {
  const xLeftRoot = xCenter - rootWidth / 2;
  const xRightRoot = xCenter + rootWidth / 2;
  const xLeftCrown = xCenter - crownWidth / 2;
  const xRightCrown = xCenter + crownWidth / 2;
  return createPrismXZ([
    [xLeftRoot, z0],
    [xRightRoot, z0],
    [xRightCrown, z0 + height],
    [xLeftCrown, z0 + height]
  ], y0, y1);
}

export function socketedLeftWallOutline({ x0 = 0, x1 = 7, y0 = 2.8, y1 = 173.2, centers = [131, 45], socketDepth = 4, mouthWidth = 8, innerWidth = 14 } = {}) {
  const points = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  for (const center of centers) {
    points.push(
      [x0, center + mouthWidth / 2],
      [x0 + socketDepth, center + innerWidth / 2],
      [x0 + socketDepth, center - innerWidth / 2],
      [x0, center - mouthWidth / 2]
    );
  }
  return points;
}

function dovetailKeyOutline(xSurface, center, embed = 0.2) {
  const rootHalfWidth = 3.6;
  const tipHalfWidth = 6.6;
  const xRootEmbedded = xSurface - embed;
  const xTip = xSurface + 3.6;
  return [
    [xRootEmbedded, center - rootHalfWidth],
    [xSurface, center - rootHalfWidth],
    [xTip, center - tipHalfWidth],
    [xTip, center + tipHalfWidth],
    [xSurface, center + rootHalfWidth],
    [xRootEmbedded, center + rootHalfWidth]
  ];
}

export function makeStorageTray() {
  const size = DESIGN.traySizeMm;
  const base = DESIGN.trayBaseThicknessMm;
  const wall = DESIGN.trayWallThicknessMm;
  const leftWall = 7;
  const divider = 3;
  const wallHeight = DESIGN.trayWallHeightMm;
  const wallTop = base + wallHeight;
  const overlap = 0.2;
  const xInterior0 = leftWall;
  const xInterior1 = size - wall;
  const xDividerCenter = (xInterior0 + xInterior1) / 2;
  const xDiv0 = xDividerCenter - divider / 2;
  const xDiv1 = xDividerCenter + divider / 2;
  const yInterior0 = wall;
  const yInterior1 = size - wall;
  const yDividerCenter = (yInterior0 + yInterior1) / 2;
  const yDiv0 = yDividerCenter - divider / 2;
  const yDiv1 = yDividerCenter + divider / 2;
  const connectorCenters = [45, 131];
  const meshes = [
    createBox(0, 0, 0, size, size, base),
    createBox(0, 0, base - overlap, size, wall, wallTop),
    createBox(0, size - wall, base - overlap, size, size, wallTop),
    createPrismXY(socketedLeftWallOutline({ centers: [131, 45] }), base - overlap, wallTop),
    createBox(size - wall, wall - overlap, base - overlap, size, size - wall + overlap, wallTop),
    createBox(xDiv0, wall - overlap, base - overlap, xDiv1, size - wall + overlap, wallTop),
    createBox(wall - overlap, yDiv0, base - overlap, xDiv0 + overlap, yDiv1, wallTop),
    createBox(xDiv1 - overlap, yDiv0, base - overlap, size - wall + overlap, yDiv1, wallTop)
  ];
  for (const center of connectorCenters) {
    meshes.push(createPrismXY(dovetailKeyOutline(size, center, overlap), base - overlap, wallTop));
  }
  const ribHeight = 3.5;
  const ribY0 = wall + 4;
  const ribY1 = yDiv0 - 4;
  meshes.push(createDovetailRib(47, ribY0, ribY1, base - overlap, ribHeight, 5, 8));
  meshes.push(createDovetailRib(132, ribY0, ribY1, base - overlap, ribHeight, 5, 8));
  meshes.push(createDovetailRib(47, yDiv1 + 4, size - wall - 4, base - overlap, ribHeight, 5, 8));
  meshes.push(createDovetailRib(132, yDiv1 + 4, size - wall - 4, base - overlap, ribHeight, 5, 8));
  const mesh = combineMeshes(meshes);
  const xPocketInside = (size - leftWall - wall - divider) / 2;
  const yPocketInside = (size - 2 * wall - divider) / 2;
  const pocketInside = Math.min(xPocketInside, yPocketInside);
  const largestTemplate = cornerTemplateDimensions(40, 45).size;
  const totalPocketClearance = pocketInside - largestTemplate;
  return {
    id: 'interlocking-dovetail-storage-tray',
    fileName: 'storage-tray-dovetail.stl',
    kind: 'storage-tray',
    mesh,
    spec: {
      dimensions: { size, baseThickness: base, wallThickness: wall, leftWallThickness: leftWall, dividerThickness: divider, wallHeight, totalHeight: wallTop },
      pocketInsideMm: pocketInside,
      xPocketInsideMm: xPocketInside,
      yPocketInsideMm: yPocketInside,
      largestTemplateMm: largestTemplate,
      pocketClearancePerSideMm: totalPocketClearance / 2,
      dovetailClearanceMm: DESIGN.clearanceMm,
      dovetailRibCount: 4,
      dovetailSocketCount: 2,
      dovetailKeyCount: 2,
      minimumWallMm: Math.min(base, wall, divider, leftWall - 4),
      manifoldShellsExpected: meshes.length
    }
  };
}

export function centerFinderOutline() {
  return [
    [0, 0],
    [20, 0],
    [69, 49],
    [69, 82],
    [71, 82],
    [71, 49],
    [120, 0],
    [140, 0],
    [140, 95],
    [0, 95]
  ];
}

export function makeCenterFinder() {
  const cfg = DESIGN.centerGauge;
  const mesh = createPrismXY(centerFinderOutline(), 0, cfg.heightMm);
  const jawContactLength = Math.hypot(49, 49);
  return {
    id: 'self-centering-90-degree-center-finder',
    fileName: 'center-finder-90deg-scribing-gauge.stl',
    kind: 'center-finder',
    mesh,
    spec: {
      dimensions: { width: cfg.widthMm, depth: cfg.depthMm, height: cfg.heightMm },
      jawAngleDegrees: 90,
      scribeSlotWidthMm: cfg.scribeSlotWidthMm,
      stockRangeMm: [cfg.minStockMm, cfg.maxStockMm],
      jawContactLengthMm: jawContactLength,
      jawCapacityMarginMm: jawContactLength - cfg.maxStockMm,
      minimumWallMm: 4,
      manifoldShellsExpected: 1
    }
  };
}

export function makeAllParts() {
  const templates = DESIGN.radiusPairs.map(([small, large]) => makeCornerTemplate(small, large));
  return [...templates, makeStorageTray(), makeCenterFinder()];
}
