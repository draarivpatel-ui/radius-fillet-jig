import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeAllParts } from './parts.mjs';
import { validateMesh, writeBinarySTL } from './geometry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDirectory = path.join(root, 'stl');
fs.mkdirSync(outputDirectory, { recursive: true });

const parts = makeAllParts();
const manifest = {
  generator: 'RadiusFillet Pro pure-Node geometry generator',
  units: 'millimetres',
  generatedDeterministically: true,
  parts: []
};

for (const part of parts) {
  const validation = validateMesh(part.mesh);
  if (!validation.valid) {
    throw new Error(`${part.fileName} failed pre-write validation: ${validation.errors.join('; ')}`);
  }
  const stl = writeBinarySTL(part.mesh, part.id);
  fs.writeFileSync(path.join(outputDirectory, part.fileName), stl);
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

fs.writeFileSync(path.join(outputDirectory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`generated ${parts.length} binary STL files in ${outputDirectory}`);
for (const part of manifest.parts) {
  console.log(`${part.fileName}: ${part.triangles} triangles, volume ${part.volumeMm3.toFixed(2)} mm^3`);
}
