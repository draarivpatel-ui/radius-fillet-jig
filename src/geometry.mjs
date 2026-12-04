export function signedArea2D(points) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

function cross2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointInTriangle(p, a, b, c) {
  const c1 = cross2(a, b, p);
  const c2 = cross2(b, c, p);
  const c3 = cross2(c, a, p);
  const hasNegative = c1 < -1e-11 || c2 < -1e-11 || c3 < -1e-11;
  const hasPositive = c1 > 1e-11 || c2 > 1e-11 || c3 > 1e-11;
  return !(hasNegative && hasPositive);
}

function cleanPolygon(points) {
  const out = [];
  for (const point of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) > 1e-10) out.push(point);
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-10) out.pop();
  }
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i += 1) {
      const a = out[(i - 1 + out.length) % out.length];
      const b = out[i];
      const c = out[(i + 1) % out.length];
      if (Math.abs(cross2(a, b, c)) < 1e-11) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

export function triangulatePolygon(inputPoints) {
  const points = cleanPolygon(inputPoints);
  if (points.length < 3) throw new Error('polygon requires at least three non-collinear points');
  const area = signedArea2D(points);
  if (Math.abs(area) < 1e-11) throw new Error('polygon area is zero');
  const indices = points.map((_, i) => i);
  if (area < 0) indices.reverse();
  const triangles = [];
  let guard = 0;
  while (indices.length > 3) {
    guard += 1;
    if (guard > points.length * points.length * 4) throw new Error('ear clipping failed to converge');
    let clipped = false;
    for (let i = 0; i < indices.length; i += 1) {
      const ia = indices[(i - 1 + indices.length) % indices.length];
      const ib = indices[i];
      const ic = indices[(i + 1) % indices.length];
      const a = points[ia];
      const b = points[ib];
      const c = points[ic];
      if (cross2(a, b, c) <= 1e-11) continue;
      let containsOtherPoint = false;
      for (const index of indices) {
        if (index === ia || index === ib || index === ic) continue;
        if (pointInTriangle(points[index], a, b, c)) {
          containsOtherPoint = true;
          break;
        }
      }
      if (!containsOtherPoint) {
        triangles.push([ia, ib, ic]);
        indices.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) throw new Error('no ear found; polygon may be self-intersecting');
  }
  triangles.push([indices[0], indices[1], indices[2]]);
  return triangles;
}

export function meshVolume(mesh) {
  let volume = 0;
  const p = mesh.positions;
  for (const [a, b, c] of mesh.faces) {
    const ax = p[a * 3];
    const ay = p[a * 3 + 1];
    const az = p[a * 3 + 2];
    const bx = p[b * 3];
    const by = p[b * 3 + 1];
    const bz = p[b * 3 + 2];
    const cx = p[c * 3];
    const cy = p[c * 3 + 1];
    const cz = p[c * 3 + 2];
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function orientOutward(mesh) {
  if (meshVolume(mesh) < 0) {
    mesh.faces = mesh.faces.map(([a, b, c]) => [a, c, b]);
  }
  return mesh;
}

function createMappedPrism(points, axisValue0, axisValue1, map) {
  if (!(axisValue1 > axisValue0)) throw new Error('prism extrusion must have positive thickness');
  const polygon = points.slice();
  if (signedArea2D(polygon) < 0) polygon.reverse();
  const triangles = triangulatePolygon(polygon);
  const n = polygon.length;
  const positions = [];
  for (const [u, v] of polygon) positions.push(...map(u, v, axisValue0));
  for (const [u, v] of polygon) positions.push(...map(u, v, axisValue1));
  const faces = [];
  for (const tri of triangles) {
    faces.push([tri[0], tri[2], tri[1]]);
    faces.push([tri[0] + n, tri[1] + n, tri[2] + n]);
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    faces.push([i, j, j + n]);
    faces.push([i, j + n, i + n]);
  }
  return orientOutward({ positions, faces });
}

export function createPrismXY(points, z0, z1) {
  return createMappedPrism(points, z0, z1, (x, y, z) => [x, y, z]);
}

export function createPrismXZ(points, y0, y1) {
  return createMappedPrism(points, y0, y1, (x, z, y) => [x, y, z]);
}

export function createBox(x0, y0, z0, x1, y1, z1) {
  if (!(x1 > x0 && y1 > y0 && z1 > z0)) throw new Error('box dimensions must be positive');
  return {
    positions: [
      x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
      x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1
    ],
    faces: [
      [0, 2, 1], [0, 3, 2],
      [4, 5, 6], [4, 6, 7],
      [0, 1, 5], [0, 5, 4],
      [1, 2, 6], [1, 6, 5],
      [2, 3, 7], [2, 7, 6],
      [3, 0, 4], [3, 4, 7]
    ]
  };
}

export function combineMeshes(meshes) {
  const positions = [];
  const faces = [];
  for (const mesh of meshes) {
    const offset = positions.length / 3;
    positions.push(...mesh.positions);
    for (const face of mesh.faces) faces.push(face.map((index) => index + offset));
  }
  return { positions, faces };
}

export function translateMesh(mesh, dx, dy, dz) {
  const positions = mesh.positions.slice();
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] += dx;
    positions[i + 1] += dy;
    positions[i + 2] += dz;
  }
  return { positions, faces: mesh.faces.map((face) => face.slice()) };
}

export function vertexKey(positions, index, precision = 10000) {
  return `${Math.round(positions[index * 3] * precision)},${Math.round(positions[index * 3 + 1] * precision)},${Math.round(positions[index * 3 + 2] * precision)}`;
}

export function validateMesh(mesh) {
  const errors = [];
  if (!mesh || !Array.isArray(mesh.positions) || !Array.isArray(mesh.faces)) {
    return { valid: false, errors: ['mesh is malformed'], volume: 0, triangleCount: 0, shellCount: 0, bbox: null };
  }
  if (mesh.positions.length % 3 !== 0) errors.push('position array length is not divisible by 3');
  if (mesh.positions.some((value) => !Number.isFinite(value))) errors.push('mesh contains non-finite coordinates');
  const vertexCount = mesh.positions.length / 3;
  let degenerateFaces = 0;
  const undirected = new Map();
  const adjacency = new Map();
  for (let faceIndex = 0; faceIndex < mesh.faces.length; faceIndex += 1) {
    const face = mesh.faces[faceIndex];
    if (face.length !== 3 || face.some((index) => !Number.isInteger(index) || index < 0 || index >= vertexCount)) {
      errors.push(`face ${faceIndex} has invalid indices`);
      continue;
    }
    const [a, b, c] = face;
    if (a === b || b === c || c === a) degenerateFaces += 1;
    const pa = mesh.positions.slice(a * 3, a * 3 + 3);
    const pb = mesh.positions.slice(b * 3, b * 3 + 3);
    const pc = mesh.positions.slice(c * 3, c * 3 + 3);
    const ux = pb[0] - pa[0];
    const uy = pb[1] - pa[1];
    const uz = pb[2] - pa[2];
    const vx = pc[0] - pa[0];
    const vy = pc[1] - pa[1];
    const vz = pc[2] - pa[2];
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    if (Math.hypot(cx, cy, cz) < 1e-8) degenerateFaces += 1;
    for (let edge = 0; edge < 3; edge += 1) {
      const i0 = face[edge];
      const i1 = face[(edge + 1) % 3];
      const ka = vertexKey(mesh.positions, i0);
      const kb = vertexKey(mesh.positions, i1);
      const canonical = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const direction = ka < kb ? 'forward' : 'reverse';
      if (!undirected.has(canonical)) undirected.set(canonical, { forward: 0, reverse: 0, faces: [] });
      const record = undirected.get(canonical);
      record[direction] += 1;
      record.faces.push(faceIndex);
      if (!adjacency.has(faceIndex)) adjacency.set(faceIndex, new Set());
      for (const other of record.faces) {
        if (other !== faceIndex) {
          adjacency.get(faceIndex).add(other);
          if (!adjacency.has(other)) adjacency.set(other, new Set());
          adjacency.get(other).add(faceIndex);
        }
      }
    }
  }
  if (degenerateFaces > 0) errors.push(`${degenerateFaces} degenerate faces`);
  let nonManifoldEdges = 0;
  let inconsistentlyOrientedEdges = 0;
  for (const record of undirected.values()) {
    if (record.forward + record.reverse !== 2) nonManifoldEdges += 1;
    if (record.forward !== 1 || record.reverse !== 1) inconsistentlyOrientedEdges += 1;
  }
  if (nonManifoldEdges > 0) errors.push(`${nonManifoldEdges} non-manifold or boundary edges`);
  if (inconsistentlyOrientedEdges > 0) errors.push(`${inconsistentlyOrientedEdges} inconsistently oriented edges`);
  const volume = meshVolume(mesh);
  if (!(volume > 0)) errors.push('mesh volume is not positive');
  let shellCount = 0;
  const seen = new Set();
  for (let i = 0; i < mesh.faces.length; i += 1) {
    if (seen.has(i)) continue;
    shellCount += 1;
    const stack = [i];
    seen.add(i);
    while (stack.length > 0) {
      const current = stack.pop();
      for (const next of adjacency.get(current) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
  }
  let bbox = null;
  if (vertexCount > 0 && mesh.positions.every((value) => Number.isFinite(value))) {
    bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], size: [0, 0, 0] };
    for (let i = 0; i < vertexCount; i += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        const value = mesh.positions[i * 3 + axis];
        bbox.min[axis] = Math.min(bbox.min[axis], value);
        bbox.max[axis] = Math.max(bbox.max[axis], value);
      }
    }
    bbox.size = bbox.max.map((value, axis) => value - bbox.min[axis]);
  }
  return { valid: errors.length === 0, errors, volume, triangleCount: mesh.faces.length, shellCount, bbox };
}

export function writeBinarySTL(mesh, name = 'radius-fillet-pro') {
  const triangleCount = mesh.faces.length;
  const buffer = Buffer.alloc(84 + triangleCount * 50);
  buffer.write(name.slice(0, 78), 0, 'ascii');
  buffer.writeUInt32LE(triangleCount, 80);
  let offset = 84;
  const p = mesh.positions;
  for (const [a, b, c] of mesh.faces) {
    const ax = p[a * 3]; const ay = p[a * 3 + 1]; const az = p[a * 3 + 2];
    const bx = p[b * 3]; const by = p[b * 3 + 1]; const bz = p[b * 3 + 2];
    const cx = p[c * 3]; const cy = p[c * 3 + 1]; const cz = p[c * 3 + 2];
    const ux = bx - ax; const uy = by - ay; const uz = bz - az;
    const vx = cx - ax; const vy = cy - ay; const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length; ny /= length; nz /= length;
    for (const value of [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz]) {
      buffer.writeFloatLE(value, offset);
      offset += 4;
    }
    buffer.writeUInt16LE(0, offset);
    offset += 2;
  }
  return buffer;
}

export function parseBinarySTL(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 84) throw new Error('not a binary STL buffer');
  const triangleCount = buffer.readUInt32LE(80);
  const expectedLength = 84 + triangleCount * 50;
  if (buffer.length !== expectedLength) throw new Error(`binary STL length mismatch: expected ${expectedLength}, got ${buffer.length}`);
  const positions = [];
  const faces = [];
  let offset = 84;
  for (let i = 0; i < triangleCount; i += 1) {
    offset += 12;
    const base = positions.length / 3;
    for (let vertex = 0; vertex < 3; vertex += 1) {
      positions.push(buffer.readFloatLE(offset), buffer.readFloatLE(offset + 4), buffer.readFloatLE(offset + 8));
      offset += 12;
    }
    faces.push([base, base + 1, base + 2]);
    offset += 2;
  }
  return { positions, faces };
}
