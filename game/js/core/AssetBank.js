(function(R){
  'use strict';
  R.AssetBank = class AssetBank {
    constructor(){ this.models=new Map(); this.meta={}; this.loader=new RUBEZH_LOADERS.GLTFLoader(); this.loader.setMeshoptDecoder(RUBEZH_LOADERS.MeshoptDecoder); }
    async load(){
      const entries=Object.entries(window.RUBEZH_ASSETS||{});
      await Promise.all(entries.map(([name,data])=>new Promise((resolve,reject)=>{
        const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
        this.loader.parse(bytes.buffer,'',g=>{
          g.scene.updateMatrixWorld(true);
          const box=new THREE.Box3().setFromObject(g.scene);
          const palettes={zombie:{Clothes:0x5b6869,Skin:0x91a87b,Pants:0x6d6654,DarkClothes:0x3f493f,Guts:0x714939,Bones:0xc2b99f,Brain:0x8c696b,Face:0x252e27},raider:{Skin:0xb09b79,DarkGreen:0x4d5b43,Black:0x2a3029,Main:0x677358,Face:0xd1d1b9,Helmet:0x53634d},gun_pistol:{Black:0x303c3c,Black2:0x293536,DarkMetal:0x4d5858,Metal:0x6e7772,DarkWood:0x866145},gun_rifle:{Black:0x303c3c,DarkMetal:0x4d5858,Metal:0x6e7772,DarkWood:0x866145}};
          this.meta[name]={size:box.getSize(new THREE.Vector3()).toArray(),animations:g.animations.map(a=>a.name)};
          const replacements=new Map();g.scene.traverse(o=>{if(o.isMesh&&palettes[name]&&!o.geometry.attributes.color){const convert=m=>{if(replacements.has(m))return replacements.get(m);const next=new THREE.MeshLambertMaterial({color:palettes[name][m.name]??0x7a8370,flatShading:true,side:m.side});next.name=m.name;replacements.set(m,next);return next;};o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);}});
          g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){if(palettes[name]&&!o.geometry.attributes.color&&palettes[name][m.name]!==undefined){m.color.set(palettes[name][m.name]);if(m.emissive)m.emissive.set(0);m.vertexColors=false;m.flatShading=true;m.needsUpdate=true;}m.roughness=1;m.metalness=0;if(m.map)m.map.anisotropy=1;}}});
          g.scene.traverse(o=>{if(o.isMesh&&o.geometry.attributes.color&&palettes[name]){o.material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});}});
          this.models.set(name,g);resolve();
        },e=>reject(new Error('Модель '+name+': '+e.message)));
      })));
    }
    clone(name,options={}){
      const g=this.models.get(name); if(!g)throw new Error('Нет модели '+name);
      const object=g.animations.length?RUBEZH_LOADERS.clone(g.scene):g.scene.clone(true);
      const box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      const scale=options.maxSize?options.maxSize/Math.max(size.x,size.y,size.z,.001):options.height?options.height/(size.y||1):options.width?options.width/(size.x||1):options.depth?options.depth/(size.z||1):1;
      object.scale.multiplyScalar(scale);object.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
      const group=new THREE.Group();group.add(object);group.name=name;group.userData.asset=name;group.userData.size=size.multiplyScalar(scale).toArray();
      if(options.rotation)group.rotation.y=options.rotation;
      if(options.position)group.position.fromArray(options.position);
      return group;
    }
  };
  R.label=function(text,width=2.6,height=.65,bg='#24382f',fg='#eadcbf'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*height/width);
    const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.floor(canvas.height*.58)+'px Arial';c.fillText(text,256,canvas.height/2,490);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));m.name='Sign_'+text;m.userData.uniqueTexture=true;return m;
  };
  R.box=function(group,x,y,z,w,h,d,color,colliders){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color,flatShading:true}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);
    if(colliders)colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y-h/2,maxY:y+h/2});return m;
  };
})(window.RUBEZH);
