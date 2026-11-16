'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/location.json'), 'utf8'));
assert.equal(data.units, 'metres');
assert.equal(data.terrain.samples.length, data.terrain.width * data.terrain.height);
assert(data.terrain.samples.every(n => Number.isFinite(n) && n > -32768));
const ids = new Set();
for (const b of data.buildings) {
  assert(!ids.has(b.id), `Duplicate building ${b.id}`); ids.add(b.id);
  assert(b.polygon.length >= 3 && b.height > 0 && b.height_status);
  for (const p of b.polygon) assert(p.length === 2 && p.every(Number.isFinite));
}
assert(data.roads.every(r => r.points.length >= 2 && r.width_status));
const scaleX = Math.PI * 6378137 / 180 * Math.cos(data.origin[1] * Math.PI / 180), scaleZ = Math.PI * 6378137 / 180;
for (const b of data.buildings) for (let i = 0; i < b.lonlat.length; i++) {
  assert(Math.abs(data.origin[0] + b.polygon[i][0] / scaleX - b.lonlat[i][0]) < 2e-8, 'Longitude projection error');
  assert(Math.abs(data.origin[1] - b.polygon[i][1] / scaleZ - b.lonlat[i][1]) < 2e-8, 'Latitude projection error');
}
const source = fs.readFileSync(path.join(root, 'game/js/world/location-data.js'), 'utf8');
assert(source.startsWith('window.RUBEZH_MAP='));
assert.deepEqual(JSON.parse(source.slice('window.RUBEZH_MAP='.length).trim().replace(/;$/, '')), data);
for (const relative of ['game/vendor/three.min.js', 'game/assets/audio/forest.mp3', 'game/assets/audio/lake.mp3']) assert(fs.statSync(path.join(root, relative)).size > 1000, `Missing asset ${relative}`);
const walk = dir => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(json|js|cjs|html|css|md|ps1)$/.test(file)) {
      const b = fs.readFileSync(file); assert(!(b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf), `UTF-8 BOM in ${file}`);
    }
  }
};
walk(root);
console.log(`Validated ${data.buildings.length} footprints, ${data.roads.length} road sections, ${data.terrain.samples.length} terrain samples, coordinate roundtrips, runtime parity and UTF-8.`);
