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
assert(/^window\.RUBEZH_MAP\s*=/.test(source));
assert.deepEqual(JSON.parse(source.replace(/^window\.RUBEZH_MAP\s*=\s*/, '').trim().replace(/;$/, '')), data);
const homes=data.buildings.filter(b=>b.housing),numbers=homes.map(b=>b.housing.number).sort((a,b)=>a-b);
assert.deepEqual(numbers,[1,2,3,4,5,6,7,8,9,10,11,12,17,18,19]);
assert.equal(homes.reduce((n,b)=>n+b.housing.entrances,0),48);
assert.equal(homes.reduce((n,b)=>n+b.housing.apartments,0),956);
assert.equal(homes.find(b=>b.housing.number===1).osm_id,'1192519759');
assert.equal(data.buildings.find(b=>b.kind==='main').housing,undefined,'Sanatorium house number must not join village housing records');
assert.equal(data.details.garages.length,26);assert.equal(data.details.pitches.length,5);
const runtimeAssets=fs.readFileSync(path.join(root,'game/js/world/asset-data.js'),'utf8'),assets=JSON.parse(runtimeAssets.replace(/^window\.RUBEZH_ASSETS\s*=\s*/, '').trim().replace(/;$/, ''));
const audioSource=fs.readFileSync(path.join(root,'game/js/world/audio-data.js'),'utf8'),audio=JSON.parse(audioSource.replace(/^window\.RUBEZH_AUDIO\s*=\s*/, '').trim().replace(/;$/, ''));
assert.equal(Object.keys(audio).length,16);
for(const [name,uri] of Object.entries(audio))assert.deepEqual(Buffer.from(uri.slice(uri.indexOf(',')+1),'base64'),fs.readFileSync(path.join(root,'game/assets/audio',name)));
const crypto=require('node:crypto'),manifest=JSON.parse(fs.readFileSync(path.join(root,'data/asset_manifest.json'),'utf8'));
for(const asset of manifest){const bytes=fs.readFileSync(path.join(root,asset.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.sha256);assert.deepEqual(Buffer.from(assets[asset.name],'base64'),bytes);assert.equal(bytes.subarray(0,4).toString(),'glTF');const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());assert((doc.images||[]).every(i=>!i.uri||i.uri.startsWith('data:')),'External texture in '+asset.name);}
for (const relative of ['game/vendor/three.min.js', 'game/assets/audio/forest.mp3', 'game/assets/audio/lake.mp3']) assert(fs.statSync(path.join(root, relative)).size > 1000, `Missing asset ${relative}`);
const walk = dir => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(json|js|cjs|mjs|html|css|md|ps1)$/.test(file)) {
      const b = fs.readFileSync(file); assert(!(b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf), `UTF-8 BOM in ${file}`);
    }
  }
};
walk(root);
console.log(`Validated ${data.buildings.length} footprints, ${data.roads.length} road sections, ${data.terrain.samples.length} terrain samples, coordinate roundtrips, runtime parity and UTF-8.`);

const rules=JSON.parse(fs.readFileSync(path.join(root,'data/survival.json'),'utf8'));
const runtimeRules=fs.readFileSync(path.join(root,'game/js/world/survival-data.js'),'utf8');
assert.deepEqual(JSON.parse(runtimeRules.replace(/^window\.RUBEZH_RULES\s*=\s*/,'').trim().replace(/;$/,'')),rules);
assert.equal(rules.version,'0.4.0');
for(const [id,item] of Object.entries(rules.items))assert(item.mass>0&&item.stack>=1&&item.name);
const recipeIds=new Set();for(const recipe of rules.recipes){assert(!recipeIds.has(recipe.id));recipeIds.add(recipe.id);assert(recipe.seconds>0);for(const id of [...Object.keys(recipe.needs),...Object.keys(recipe.output),...recipe.tools])assert(rules.items[id]);}
for(const table of Object.values(rules.loot))for(const [id,weight,min,max] of table)assert(rules.items[id]&&weight>0&&min>=1&&max>=min);
const provenance=JSON.parse(fs.readFileSync(path.join(root,'research/asset_provenance.json'),'utf8'));assert.equal(provenance.length,manifest.length);for(const m of manifest)assert(provenance.some(p=>p.asset===m.name&&p.runtimeFileSha256===m.sha256));
console.log(`Validated ${manifest.length} GLB assets, ${Object.keys(audio).length} audio clips, ${Object.keys(rules.items).length} items, ${rules.recipes.length} recipes and provenance hashes.`);
