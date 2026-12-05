import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readProjectFile = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('offline calculator has no external network dependency and includes required controls', () => {
  const html = readProjectFile('index.html');
  for (const tag of [
    '<meta property="og:title" content="RadiusFillet Pro - Corner Template Jig Kit">',
    '<meta property="og:description" content="Offline radius, fillet, and router-bearing calculators with a parametric corner-template jig set and printable OpenSCAD/binary STL geometry.">',
    '<meta property="og:url" content="https://aariv.xyz/radius-fillet-jig/">',
    '<meta property="og:image" content="https://aariv.xyz/radius-fillet-jig/docs/og-preview.png">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:image" content="https://aariv.xyz/radius-fillet-jig/docs/og-preview.png">',
  ]) {
    assert.ok(html.includes(tag), tag);
  }
  const socialMetaPattern = /<meta (?:property|name)="(?:og:url|og:image|twitter:image)" content="https:\/\/aariv\.xyz\/radius-fillet-jig\/[^"]*">/g;
  assert.equal((html.match(socialMetaPattern) || []).length, 3);
  const canonicalTag = '<link rel="canonical" href="https://aariv.xyz/radius-fillet-jig/" />';
  assert.equal(html.split(canonicalTag).length - 1, 1);
  assert.doesNotMatch(html.replace(socialMetaPattern, '').replace(canonicalTag, ''), /https?:\/\//i);
  assert.doesNotMatch(html, /cdn\./i);
  assert.match(html, /<script src="\.\/src\/calculator\.js"><\/script>/);
  for (const id of ['radius', 'angle', 'cutter', 'bearing', 'thickness', 'density']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /chord/i);
  assert.match(html, /sagitta/i);
  assert.match(html, /bearing offset/i);
  assert.match(html, /material-removal/i);
  assert.match(html, /<svg/i);
  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new Function(inlineScripts[0]));
});

test('browser calculator engine is classic-script compatible and exposes exactly the tested API', () => {
  const source = readProjectFile(path.join('src', 'calculator.js'));
  assert.doesNotMatch(source, /^\s*export\s/m);
  assert.match(source, /globalThis\.RadiusFilletCalc/);
  for (const name of ['chordLength', 'sagittaFromAngle', 'sagittaFromChord', 'bearingOffset', 'cornerRemovalVolume', 'calculateAll']) {
    assert.match(source, new RegExp(`\\b${name}\\b`));
  }
});

test('parametric OpenSCAD reference includes all three required mechanisms', () => {
  const scad = readProjectFile(path.join('openscad', 'radius_fillet_pro.scad'));
  assert.match(scad, /module corner_template/);
  assert.match(scad, /module storage_tray/);
  assert.match(scad, /module center_finder/);
  assert.match(scad, /dovetail_key/);
  assert.doesNotMatch(scad, /dovetail_rib\s*\(/);
  assert.match(scad, /radius_small/);
  assert.match(scad, /radius_large/);
  assert.doesNotMatch(scad, /^\s*(include|use)\s*</m);
});

test('MakerWorld draft makes real-photo requirement explicit and avoids fake claims or local paths', () => {
  const listing = readProjectFile('MAKERWORLD_LISTING.md');
  assert.match(listing, /three real photographs of actually printed parts/i);
  assert.match(listing, /zero print-success claims/i);
  assert.match(listing, /does not upload, register, submit, or publish/i);
  assert.match(listing, /No personal identifying information/i);
  assert.match(listing, /No local filesystem paths/i);
  assert.doesNotMatch(listing, /[A-Za-z]:[\\/]|\/Users\/|\/home\//);
  assert.doesNotMatch(listing, /successfully printed|tested on my printer|perfect fit/i);
});

test('documentation discloses CAD-only imagery, removed pocket ribs, and supported dovetail keys', () => {
  const readme = readProjectFile('README.md');
  assert.match(readme, /CAD-render or diagram images only/i);
  assert.match(readme, /not physical-print photographs/i);
  assert.match(readme, /former fixed pocket ribs are removed/i);
  assert.match(readme, /43 degrees/i);
  assert.match(readme, /manifold3d/i);
  assert.doesNotMatch(readme, /dependency-free JavaScript STL generator|constituent solids are independently closed/i);
});

test('documentation avoids machine-specific absolute paths', () => {
  for (const name of ['README.md', 'MAKERWORLD_LISTING.md']) {
    const text = readProjectFile(name);
    assert.doesNotMatch(text, /[A-Za-z]:[\\/]|\/Users\/|\/home\//);
  }
});
