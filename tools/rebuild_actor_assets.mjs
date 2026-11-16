import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
globalThis.FileReader=class { readAsArrayBuffer(blob){blob.arrayBuffer().then(x=>{this.result=x;this.onloadend?.()})} readAsDataURL(blob){blob.arrayBuffer().then(x=>{this.result='data:'+blob.type+';base64,'+Buffer.from(x).toString('base64');this.onloadend?.()})}};
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),source=path.resolve(process.argv[2]||path.join(root,'research/source_models'));
const palettes={zombie:{Clothes:0x5b6869,Skin:0x91a87b,Pants:0x6d6654,DarkClothes:0x3f493f,Guts:0x714939,Bones:0xc2b99f,Brain:0x8c696b,Face:0x252e27},raider:{Skin:0xb09b79,DarkGreen:0x4d5b43,Black:0x2a3029,Main:0x677358,Face:0xd1d1b9,Helmet:0x53634d},gun_pistol:{DarkWood:0x866145,DarkMetal:0x4d5858,Metal:0x6e7772,Black:0x303c3c,Black2:0x293536},gun_rifle:{Black:0x303c3c,DarkMetal:0x4d5858,Metal:0x6e7772,DarkWood:0x866145}};
const report=[];
for(const [name,file] of Object.entries({zombie:'Zombie_Male.fbx',raider:'Soldier_Male.fbx',gun_pistol:'Pistol_1.obj',gun_rifle:'AssaultRifle_1.obj'})){
 let object;
 if(file.endsWith('fbx')){const b=fs.readFileSync(path.join(source,file));object=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),source+'/');}
 else {const mats=new MTLLoader().parse(fs.readFileSync(path.join(source,file.replace('.obj','.mtl')),'utf8'),source+'/');object=new OBJLoader().setMaterials(mats).parse(fs.readFileSync(path.join(source,file),'utf8'));}
 const rows=[];
 object.traverse(o=>{if(!o.isMesh)return;let g=o.geometry;if(g.index)g=g.toNonIndexed();else g=g.clone();const mats=Array.isArray(o.material)?o.material:[o.material],colors=new Float32Array(g.attributes.position.count*3);const groups=g.groups.length?g.groups:[{start:0,count:g.attributes.position.count,materialIndex:0}];let covered=0;
  for(const group of groups){const mat=mats[group.materialIndex],color=new THREE.Color(palettes[name][mat?.name]??0x7a8370);for(let i=group.start;i<group.start+group.count;i++){color.toArray(colors,i*3);covered++;}}
  if(covered!==g.attributes.position.count)throw Error('Incomplete source groups '+name);
  rows.push({vertices:g.attributes.position.count,triangles:covered/3,originalGroups:groups.length});g.clearGroups();g.setAttribute('color',new THREE.BufferAttribute(colors,3));o.geometry=g;o.material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});o.material.name='RubezhVertexPalette';
 });
 const skinNames=new Set();object.traverse(o=>{if(o.isSkinnedMesh)skinNames.add(o.name)});
 const animations=object.animations.map(clip=>{const c=clip.clone();c.tracks=c.tracks.filter(t=>!Array.from(skinNames).some(n=>t.name.startsWith(n+'.')));return c});
 const result=await new Promise((resolve,reject)=>new GLTFExporter().parse(object,resolve,reject,{binary:true,animations,onlyVisible:false}));
 fs.writeFileSync(path.join(root,'game/assets/models',name+'.glb'),Buffer.from(result));report.push({asset:name,source:file,meshes:rows});
}
fs.writeFileSync(path.join(root,'docs/ASSET_REPAIR_0_4.json'),JSON.stringify(report,null,2));console.log(report);
