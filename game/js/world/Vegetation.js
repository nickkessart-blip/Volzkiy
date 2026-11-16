(function(R){
  'use strict';
  R.Vegetation=class Vegetation{
    constructor(world,assets,renderer){
      this.world=world;this.assets=assets;this.renderer=renderer;this.root=new THREE.Group();this.root.name='Instanced_CC0_trees_with_LOD';world.root.add(this.root);world.vegetation=this;this.time=0;this.lastCell='';this.enabled=true;this.pools=[];this.foliageSeason={value:0};this.wind={value:0};this.force={value:.28};
      for(const mesh of world.treeMeshes)mesh.visible=false;world.treeMeshes=[];
      this.species=[];
      this.addSpecies('birchtree','BirchTree_1',8.5);
      this.addSpecies('mapletree','MapleTree_1',9.5);
      if(assets.models.has('pine'))this.addSpecies('pine',null,12);
      const points=(world.treePoints||[]).filter(p=>world.walkable(p.x,p.z));this.points=points.map((p,i)=>({...p,index:i,type:this.species.length>2&&!p.deciduous?2:i%2,y:world.heightAt(p.x,p.z)}));
      this.grid=new Map();for(const p of this.points){const key=Math.floor(p.x/20)+','+Math.floor(p.z/20);if(!this.grid.has(key))this.grid.set(key,[]);this.grid.get(key).push(p);}
      this.dummy=new THREE.Object3D();
      this.species.forEach((s,type)=>{
        const list=this.points.filter(p=>p.type===type);s.points=list;s.nearIds=new Set();
        const far=new THREE.InstancedMesh(this.crossGeometry(s.width,s.height),new THREE.MeshLambertMaterial({map:s.texture,alphaTest:.42,side:THREE.DoubleSide,color:0xe2e5ce,depthWrite:true}),list.length);far.material.onBeforeCompile=shader=>this.seasonShader(shader);far.name='Tree_impostors_'+type;far.castShadow=false;far.receiveShadow=true;s.far=far;
        for(let i=0;i<list.length;i++){const p=list[i];this.transform(p);far.setMatrixAt(i,this.dummy.matrix);}far.computeBoundingSphere();this.root.add(far);world.treeMeshes.push(far);
        s.parts.forEach(part=>{const mesh=new THREE.InstancedMesh(part.geometry,part.material,180);mesh.count=0;mesh.name='Near_tree_'+type;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;this.root.add(mesh);world.treeMeshes.push(mesh);part.pool=mesh;});
      });
      world.treeCount=this.points.length;
    }
    blockedAt(x,z){
      if(!this.grid)return false;const cx=Math.floor(x/20),cz=Math.floor(z/20);
      for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const p of this.grid.get((cx+dx)+','+(cz+dz))||[])if(Math.hypot(x-p.x,z-p.z)<.25+p.scale*.22)return true;
      return false;
    }
    findModel(gltf,name,lod){
      const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');const key=clean(name||'');let result=null;
      gltf.scene.traverse(o=>{const n=clean(o.name);if(name&&n===key+(lod?'lod1':''))result=o;});
      if(!result&&!name){result=gltf.scene.children.find(o=>/lod1/i.test(o.name))||gltf.scene.children[0];}
      return result;
    }
    addSpecies(asset,name,height){
      const gltf=this.assets.models.get(asset);if(!gltf)return;
      let node=this.findModel(gltf,name,true)||this.findModel(gltf,name,false);if(!node)return;
      node.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(node),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),scale=height/size.y,parts=[],preview=new THREE.Group();
      node.traverse(o=>{if(!o.isMesh)return;const geometry=o.geometry.clone();for(const key of ['position','normal','uv']){const a=geometry.getAttribute(key);if(a&&!(a.array instanceof Float32Array)){const arr=[];for(let i=0;i<a.count;i++){arr.push(a.getX(i),a.getY(i));if(a.itemSize>2)arr.push(a.getZ(i));}geometry.setAttribute(key,new THREE.Float32BufferAttribute(arr,a.itemSize));}}geometry.applyMatrix4(o.matrixWorld);geometry.translate(-center.x,-bounds.min.y,-center.z);geometry.scale(scale,scale,scale);const mat=Array.isArray(o.material)?o.material[0]:o.material;
        const material=new THREE.MeshLambertMaterial({color:mat.color?mat.color.clone().lerp(new THREE.Color(0x80905d),mat.alphaTest>.1?.40:0):0xffffff,map:mat.map,alphaTest:mat.alphaTest||0,side:mat.alphaTest>.1?THREE.DoubleSide:THREE.FrontSide});
        material.onBeforeCompile=shader=>{if(material.alphaTest>.1)this.seasonShader(shader);shader.uniforms.rTime=this.wind;shader.uniforms.rWind=this.force;shader.vertexShader='uniform float rTime;uniform float rWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sin(rTime*1.3+position.y*.7)*rWind*pow(max(position.y,0.0)/12.0,2.0);');};
        parts.push({geometry,material});preview.add(new THREE.Mesh(geometry,material));
      });
      if(!parts.length)return;
      const width=Math.max(size.x,size.z)*scale*1.12,texture=this.impostor(preview,width,height);this.species.push({parts,texture,width,height});
    }
    seasonShader(shader){
      shader.uniforms.uFoliageSeason=this.foliageSeason;shader.fragmentShader='uniform float uFoliageSeason;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat leafLum = dot(diffuseColor.rgb, vec3(.299,.587,.114)); if(uFoliageSeason < .5 || uFoliageSeason > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19,.35,.11) * (.6 + leafLum), .88); else if(uFoliageSeason > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76,.82,.79), .92);');
    }
    impostor(model,width,height){
      const scene=new THREE.Scene();scene.add(model,new THREE.HemisphereLight(0xe4ecd9,0x6f7754,2));const sun=new THREE.DirectionalLight(0xffe9c9,2);sun.position.set(-20,30,20);scene.add(sun);
      const cam=new THREE.OrthographicCamera(-width/2,width/2,height+.4,-.2,.1,100);cam.position.set(0,0,35);cam.lookAt(0,0,0);
      const target=new THREE.WebGLRenderTarget(256,512,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
      const old=this.renderer.getRenderTarget(),clear=this.renderer.getClearColor(new THREE.Color()),alpha=this.renderer.getClearAlpha();this.renderer.setRenderTarget(target);this.renderer.setClearColor(0x000000,0);this.renderer.clear();const priorSeason=this.foliageSeason.value;this.foliageSeason.value=1;this.renderer.render(scene,cam);this.foliageSeason.value=priorSeason;this.renderer.setRenderTarget(old);this.renderer.setClearColor(clear,alpha);target.texture.colorSpace=THREE.SRGBColorSpace;this.pools.push(target);return target.texture;
    }
    crossGeometry(w,h){
      const a=new THREE.PlaneGeometry(w,h);a.translate(0,h/2,0);const b=a.clone();b.rotateY(Math.PI/2);return RUBEZH_LOADERS.mergeGeometries([a,b]);
    }
    transform(p,zero=false){this.dummy.position.set(p.x,p.y,p.z);this.dummy.rotation.y=p.angle;this.dummy.scale.setScalar(zero?0:p.scale);this.dummy.updateMatrix();}
    update(dt,focus,quality,indoors){
      this.foliageSeason.value=window.rubezh?.game?.active?Math.floor(window.rubezh.game.state.hours/(14*24))%4:0;this.time+=dt;this.wind.value=this.time;this.root.visible=this.world.treesEnabled!==false&&!indoors;if(!this.root.visible)return;
      const cell=Math.round(focus.x/25)+','+Math.round(focus.z/25)+','+quality;if(cell===this.lastCell)return;this.lastCell=cell;const limit=quality==='minimum'?36:quality==='balanced'?180:96,radius=quality==='balanced'?150:105;
      for(const s of this.species){
        const selected=s.points.filter(p=>Math.hypot(p.x-focus.x,p.z-focus.z)<radius).sort((a,b)=>Math.hypot(a.x-focus.x,a.z-focus.z)-Math.hypot(b.x-focus.x,b.z-focus.z)).slice(0,limit),ids=new Set(selected.map(p=>p.index));
        for(let i=0;i<s.points.length;i++){const p=s.points[i];if(ids.has(p.index)!==s.nearIds.has(p.index)){this.transform(p,ids.has(p.index));s.far.setMatrixAt(i,this.dummy.matrix);}}
        s.far.instanceMatrix.needsUpdate=true;s.nearIds=ids;
        for(const part of s.parts){part.pool.castShadow=quality==='balanced';part.pool.count=selected.length;selected.forEach((p,i)=>{this.transform(p);part.pool.setMatrixAt(i,this.dummy.matrix);});part.pool.instanceMatrix.needsUpdate=true;}
      }
    }
  };
})(window.RUBEZH);
