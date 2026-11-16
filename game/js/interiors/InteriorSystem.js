(function(R){
  'use strict';
  const H=2.8;
  R.InteriorSystem=class InteriorSystem{
    constructor(world,details,assets,scene){
      this.world=world;this.details=details;this.assets=assets;this.scene=scene;this.root=new THREE.Group();this.root.name='Streamed_residential_interior';scene.add(this.root);this.root.visible=false;
      this.context=null;this.colliders=[];this.doors=[];this.labels=[];this.outdoor=null;this.returnPoint=null;this.surfaces=[];this.generation=0;this.textures=this.makeTextures();
      this.fill=new THREE.HemisphereLight(0xf0e5ca,0x76786b,.8);this.fill.visible=false;scene.add(this.fill);
    }
    makeTextures(){
      const result={};let seed=831;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      for(const name of ['wall','floor','tiles','concrete']){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d');c.fillStyle='#edece4';c.fillRect(0,0,128,128);
        for(let i=0;i<6000;i++){c.fillStyle='rgba(85,80,65,'+(rand()*.035)+')';c.fillRect(rand()*128,rand()*128,1,1);}
        if(name==='wall'){c.fillStyle='rgba(135,131,110,.11)';for(let x=0;x<128;x+=4)c.fillRect(x,0,1,128);}
        if(name==='floor'){for(let x=0;x<128;x+=16){c.fillStyle=x%32?'#ddd5bd':'#e8dfc8';c.fillRect(x,0,15,128);c.strokeStyle='#c2b59a';c.lineWidth=.5;c.beginPath();c.moveTo(x+15,0);c.lineTo(x+15,128);c.moveTo(x,x%32?32:96);c.lineTo(x+16,x%32?32:96);c.stroke();for(let k=0;k<18;k++){c.strokeStyle='rgba(125,108,80,.1)';c.beginPath();c.moveTo(x+rand()*15,0);c.lineTo(x+rand()*15,128);c.stroke();}}}
        if(name==='tiles'){c.fillStyle='#e6e7db';c.fillRect(0,0,128,128);c.strokeStyle='#b7beb3';c.lineWidth=1;for(let k=0;k<=128;k+=16){c.beginPath();c.moveTo(k,0);c.lineTo(k,128);c.moveTo(0,k);c.lineTo(128,k);c.stroke();}}
        const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;result[name]=tex;
      }return result;
    }
    clear(){
      const disposedSkeletons=new Set();this.root.traverse(o=>{if(o.isSkinnedMesh&&!disposedSkeletons.has(o.skeleton)){disposedSkeletons.add(o.skeleton);o.skeleton.dispose();}});
      this.root.traverse(o=>{if(o.isMesh&&!o.userData.sharedAsset){if(o.geometry)o.geometry.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(o.userData.uniqueTexture&&m.map)m.map.dispose();m.dispose();}}});
      this.root.clear();this.elevatorRide=null;this.cabin=null;this.colliders=[];this.doors=[];this.labels=[];this.surfaces=[];this.buckets={walls:new R.Bucket(),floors:new R.Bucket(),wood:new R.Bucket(),metal:new R.Bucket(),tiles:new R.Bucket(),ceilings:new R.Bucket()};this.generation++;
    }
    box(x,y,z,w,h,d,shade,solid=false,style='walls'){
      this.buckets[style].prism([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],y-h/2,h,new THREE.Color(shade),new THREE.Color(shade));
      if(solid)this.colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y-h/2,maxY:y+h/2});
    }
    finish(){for(const [name,bucket] of Object.entries(this.buckets)){if(!bucket.positions.length)continue;const mesh=bucket.mesh('Interior_'+name);if(name==='walls')mesh.material.map=this.textures.wall;if(name==='floors')mesh.material.map=this.context.kind==='apartment'?this.textures.floor:this.textures.concrete;if(name==='tiles')mesh.material.map=this.textures.tiles;mesh.castShadow=false;this.root.add(mesh);}this.root.visible=true;this.root.updateMatrixWorld(true);}
    sign(text,x,y,z,width=1.4,rotation=0,floor=null){const s=R.label(text,width,.28,'#e7e4cd','#4c584d');s.position.set(x,y,z);s.rotation.y=rotation;this.root.add(s);if(floor!==null)this.labels.push({object:s,floor});return s;}
    units(entry,floor){
      const h=entry.building.housing,e=entry.index-1,base=Math.floor(h.apartments/h.entrances),rem=h.apartments%h.entrances,count=base+(e<rem?1:0),start=e*base+Math.min(e,rem)+1,per=Math.floor(count/h.floors),left=count%h.floors;
      const n=per+(floor<left?1:0),first=start+floor*per+Math.min(floor,left);return Array.from({length:n},(_,i)=>first+i);
    }
    enter(entry,controls){
      if(!this.context)this.outdoor={position:controls.player.position.clone(),yaw:controls.yaw,pitch:controls.pitch};
      this.context={kind:'stairwell',entry,floor:0};this.buildStairwell();this.world.root.visible=false;this.fill.visible=true;controls.setPosition(0,0,4.35);controls.yaw=0;controls.player.facing=Math.PI;controls.player.applyFacing();controls.pitch=.12;controls.player.visible=true;
    }
    buildStairwell(){
      this.clear();const entry=this.context.entry,h=entry.building.housing;this.root.name='House_'+h.number+'_Entrance_'+entry.index;this.elevatorRide=null;
      for(let floor=0;floor<h.floors;floor++){
        const y=floor*H;
        // Two real flights and a half-floor landing. Side galleries stay at floor level.
        this.box(-3.65,y-.09,0,3.1,.18,10.6,0x9b9d8d,false,'floors');this.box(3.65,y-.09,0,3.1,.18,10.6,0x9b9d8d,false,'floors');
        this.box(0,y-.09,3.7,4.3,.18,3.2,0xa9a998,false,'floors');this.box(0,y-.09,-4.35,4.3,.18,1.9,0x9b9d8d,false,'floors');
        for(const side of [-1,1]){this.box(side*5.3,y+1.32,0,.18,2.64,10.8,0xd2d2ba,true);this.box(side*5.19,y+.63,0,.04,1.26,10.5,0x7b9b8a);}
        this.box(0,y+1.32,-5.4,10.7,2.64,.16,0xd6d4bd,true);
        if(floor===0){this.box(-3.1,y+1.32,5.4,4.45,2.64,.16,0xd6d4bd,true);this.box(3.1,y+1.32,5.4,4.45,2.64,.16,0xd6d4bd,true);this.box(0,y+2.4,5.4,1.8,.48,.16,0xd6d4bd,true);this.box(0,y+1.05,5.35,1.6,2.1,.08,0x3f6257,true,'wood');this.sign('НА УЛИЦУ',0,y+2.25,5.24,1.5,Math.PI,floor);this.doors.push({type:'exit',position:new THREE.Vector3(0,y,4.7),floor});}
        else this.box(0,y+1.32,5.4,10.7,2.64,.16,0xd6d4bd,true);
        this.sign((floor+1)+' ЭТАЖ',0,y+2.15,5.25,1.25,Math.PI,floor);
        // Closed landing doors protect the shaft at every level, including during a power cut.
        this.box(0,y+1.05,-5.25,1.3,2.1,.08,0x697b76,true,'metal');this.box(0,y+1.05,-5.19,.025,2.08,.02,0x34433e);this.box(1,y+1.22,-5.2,.18,.3,.08,0xc0bc9e,false,'metal');
        this.sign('ЛИФТ · '+(floor+1),0,y+2.3,-5.16,1.7,0,floor);this.doors.push({type:'elevator',name:'Лифт · этаж '+(floor+1),floor,position:new THREE.Vector3(0,y,-4.45)});
        if(floor<h.floors-1){
          for(let k=0;k<9;k++){const rise=(k+1)*H/18,z=2.1-(k+.5)*.4,z2=-1.5+(k+.5)*.4;this.box(-1.05,y+rise/2,z,1.8,rise,.4,0xa4a591,false,'floors');this.box(1.05,y+H/2+rise/2,z2,1.8,rise,.4,0xa4a591,false,'floors');}
          this.box(0,y+H/2-.09,-2.35,4.05,.18,1.7,0xa4a591,false,'floors');
          for(const side of [-1,1]){for(let k=0;k<7;k++){const z=2.1-k*.6,yy=y+(side<0?(2.1-z)/3.6:1+(z+1.5)/3.6)*H/2;this.box(side*.13,yy+.47,z,.035,.94,.035,0x53685d,false,'metal');}
            const a=new THREE.Vector3(side*.13,y+(side<0?0:H)+.96,2.1),b=new THREE.Vector3(side*.13,y+H/2+.96,-1.5),dir=b.clone().sub(a),rail=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,dir.length(),5),new THREE.MeshLambertMaterial({color:0x53685d}));rail.position.copy(a).add(b).multiplyScalar(.5);rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());this.root.add(rail);}
        }
        const units=this.units(entry,floor),half=Math.ceil(units.length/2);
        units.forEach((number,i)=>{const side=i<half?-1:1,rank=i<half?i:i-half,count=side<0?half:units.length-half,z=count===1?2.6:3.65-rank*7.3/(count-1),x=side*5.17;
          this.box(x,y+1.04,z,.055,2.08,1.08,0x715c47,true,'wood');this.sign('КВ. '+number,x-side*.06,y+2.23,z,1,side<0?Math.PI/2:-Math.PI/2,floor);this.doors.push({type:'apartment',number,floor,position:new THREE.Vector3(side*4.35,y,z),side});});
        const lamp=this.assets.clone('lampSquareCeiling',{width:.34,position:[0,y+2.5,3.7]});lamp.traverse(o=>{if(o.isMesh)o.userData.sharedAsset=true;});this.root.add(lamp);
        this.box(4.9,y+1.4,-4.3,.28,.7,.6,0x707c71,false,'metal');
      }
      this.box(0,h.floors*H-.08,0,10.7,.16,10.8,0xc4c5b3,false,'floors');this.sign('ДОМ '+h.number+' · ПОДЪЕЗД '+entry.index,-3.5,1.9,-5.25,2.4);
      this.gameNodes=[{id:'switchboard',type:'power',name:'Щиток ночной сети',position:new THREE.Vector3(4.45,0,-4.25)}];
      this.finish();
    }
    startLift(target,controls){
      const current=this.context;if(current?.kind!=='stairwell'||!Number.isInteger(target)||target<0||target>=current.entry.building.housing.floors)return false;
      const game=window.rubezh?.game;if(game?.active&&!game.state.powered(window.rubezh.engine.hour)){game.notice('Лифт работает с 20:00 до 06:00. Лестница открыта.');return false;}
      if(target===current.floor){game?.notice('Вы уже на этом этаже.');return false;}
      const from=current.floor;this.elevatorRide={from,to:target,elapsed:0,duration:1.2+Math.abs(target-from)*2.8};
      this.cabin=new THREE.Group();R.box(this.cabin,0,1.1,-.84,1.5,2.2,.08,0x72817b);R.box(this.cabin,-.75,1.1,0,.08,2.2,1.7,0x829087);R.box(this.cabin,.75,1.1,0,.08,2.2,1.7,0x829087);R.box(this.cabin,0,-.03,0,1.5,.06,1.7,0x696d60);this.cabin.position.set(0,from*H,-6.1);this.root.add(this.cabin);controls.setPosition(0,from*H,-6.1);controls.player.avatar.visible=false;game?.closePanel();return true;
    }
    updateLift(dt,controls){const trip=this.elevatorRide;if(!trip)return false;const game=window.rubezh?.game;if(game?.paused)return true;
      // A ride already started finishes on the emergency reserve; no trapping at dawn.
      trip.elapsed=Math.min(trip.duration,trip.elapsed+dt);const t=trip.elapsed/trip.duration,s=t*t*(3-2*t),y=THREE.MathUtils.lerp(trip.from*H,trip.to*H,s);controls.player.position.set(0,y,-6.1);this.cabin.position.y=y;controls.camera.position.set(0,y+1.45,-5.45);controls.camera.lookAt(0,y+1.15,-6.8);controls.focus.set(0,y+1.3,-6.1);controls.player.speed=0;
      if(t>=1){const target=trip.to,key=this.context.entry.building.housing.number+':'+this.context.entry.index;if(game)game.state.elevators[key]=target;this.cabin.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});this.cabin.removeFromParent();this.cabin=null;this.elevatorRide=null;this.context.floor=target;controls.setPosition(0,target*H,-4.25);controls.yaw=Math.PI;controls.pitch=.1;controls.player.visible=true;controls.player.avatar.visible=true;controls.player.facing=0;controls.player.applyFacing();game?.notice('Лифт: '+(target+1)+' этаж.');}
      return true;
    }
    enterApartment(door,controls){
      this.returnPoint={position:controls.player.position.clone(),yaw:controls.yaw};this.context={kind:'apartment',entry:this.context.entry,floor:door.floor,number:door.number};this.buildApartment();controls.setPosition(0,0,this.depth/2-1.1);controls.yaw=0;controls.player.facing=Math.PI;controls.player.applyFacing();controls.pitch=.1;
    }
    wallX(x,z0,z1,doorZ,color=0xd1c9b0){
      if(doorZ===null){this.box(x,1.32,(z0+z1)/2,.12,2.64,z1-z0,color,true);return;}
      const half=.56;if(doorZ-half>z0)this.box(x,1.32,(z0+doorZ-half)/2,.12,2.64,doorZ-half-z0,color,true);
      if(doorZ+half<z1)this.box(x,1.32,(doorZ+half+z1)/2,.12,2.64,z1-doorZ-half,color,true);
      this.box(x,2.38,doorZ,.12,.52,1.12,color,true);
    }
    wallZ(z,x0,x1,doorX,color=0xd1c9b0){
      if(doorX===null){this.box((x0+x1)/2,1.32,z,x1-x0,2.64,.12,color,true);return;}
      const half=.56;if(doorX-half>x0)this.box((x0+doorX-half)/2,1.32,z,doorX-half-x0,2.64,.12,color,true);
      if(doorX+half<x1)this.box((doorX+half+x1)/2,1.32,z,x1-doorX-half,2.64,.12,color,true);
      this.box(doorX,2.38,z,1.12,.52,.12,color,true);
    }
    furniture(name,x,z,options={}){
      const obj=this.assets.clone(name,{...options,position:[x,0,z]});obj.traverse(o=>{if(o.isMesh)o.userData.sharedAsset=true;});this.root.add(obj);
      const s=obj.userData.size;if(options.collision!==false){const angle=options.rotation||0,w=Math.abs(Math.cos(angle))*s[0]+Math.abs(Math.sin(angle))*s[2],d=Math.abs(Math.sin(angle))*s[0]+Math.abs(Math.cos(angle))*s[2];this.colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:0,maxY:s[1]});}return obj;
    }
    buildApartment(){
      this.clear();const c=this.context,b=c.entry.building,units=this.units(c.entry,c.floor).length,area=THREE.MathUtils.clamp((b.sectionArea-24)*.86/Math.max(1,units),28,98);
      this.width=THREE.MathUtils.clamp(Math.sqrt(area*.86),5.4,8.8);this.depth=area/this.width;const w=this.width/2,d=this.depth/2,split=-d+Math.min(2.5,this.depth*.39),wallColor=c.number%3===0?0xc5cbb5:c.number%3===1?0xd6cbb3:0xc8d0c9;
      this.box(0,-.07,0,this.width,.14,this.depth,0xa38e66,false,'floors');this.box(0,2.72,0,this.width,.16,this.depth,0xe6e2cd,false,'ceilings');
      this.wallX(-w,-d,d,null,wallColor);this.wallX(w,-d,d,null,wallColor);this.wallZ(-d,-w,w,null,wallColor);this.wallZ(d,-w,w,0,wallColor);
      const leftDoor=(split+d)/2,rightDoor=leftDoor-.2,kitchenDoor=(-d+split)/2;
      this.wallWithDoorsX(-.73,-d,d,[leftDoor,kitchenDoor],wallColor);this.wallWithDoorsX(.73,-d,d,[rightDoor,kitchenDoor],wallColor);
      this.wallZ(split,-w,-.73,null,0xbcc5ad);this.wallZ(split,.73,w,null,0xc8cfbf);
      this.box(-((w+.73)/2),.012,(-d+split)/2,w-.73,.025,split+d,0xb3b5a0,false,'tiles');this.box((w+.73)/2,.012,(-d+split)/2,w-.73,.025,split+d,0xc1c8b4,false,'tiles');
      for(const x of [-w+.065,w-.065])for(const z of [(split+d)/2,(-d+split)/2]){
        this.box(x,1.57,z,.018,1.42,1.25,0xdadfd5);this.box(x+(x<0?.012:-.012),1.57,z,.018,1.24,1.07,0x748f90);this.box(x+(x<0?.025:-.025),1.57,z,.015,1.25,.035,0xe2dfcd);
      }
      this.box(0,1.05,d-.065,1.0,2.1,.08,0x72573e,true,'wood');this.sign('В ПОДЪЕЗД',0,2.25,d-.14,1.25,Math.PI);this.doors.push({type:'landing',position:new THREE.Vector3(0,0,d-.55),floor:0});
      const leftX=-(w+.73)/2,rightX=(w+.73)/2,roomZ=(split+d)/2;
      this.furniture('loungeSofa',leftX,d-.6,{width:1.85,rotation:Math.PI});this.furniture('televisionVintage',leftX,split+.32,{height:.56,rotation:0,collision:false});this.box(leftX,.24,split+.32,1.05,.48,.45,0x7e684a,true,'wood');
      this.furniture('rugRectangle',leftX,roomZ,{width:Math.max(.9,w-1.2),collision:false});this.furniture('bookcaseOpen',-w+.25,roomZ,{height:1.7,rotation:Math.PI/2});
      this.furniture('bedSingle',w-.58,split+1.15,{depth:1.95});this.furniture('table',rightX,d-.53,{width:Math.min(1.25,w-1.1)});this.furniture('chair',rightX,d-1.21,{height:.83,rotation:Math.PI});
      const kitchenZ=-d+.4;this.furniture('kitchenCabinet',-w+.4,kitchenZ,{height:.87});this.furniture('kitchenSink',-w+.4,kitchenZ+.65,{height:.88});this.furniture('kitchenStove',-w+.4,kitchenZ+1.35,{height:.88});
      this.furniture('kitchenFridge',-1.1,-d+.37,{height:1.75});this.furniture('table',leftX,split-.4,{width:.9});this.furniture('chair',leftX+.2,split-1,{height:.8});
      this.furniture('bathtub',rightX,-d+.42,{width:1.55,rotation:0});this.furniture('toilet',w-.38,split-.50,{height:.68,rotation:-Math.PI/2});this.furniture('bathroomSink',1.12,split-.32,{height:.82,rotation:Math.PI});this.furniture('washer',w-.38,-d+1.35,{height:.82,rotation:-Math.PI/2});
      this.sign('КУХНЯ',-.66,2.35,kitchenDoor,1.0,Math.PI/2);this.sign('КВАРТИРА '+c.number,0,2.26,-d+.08,1.6);
      this.finish();
    }
    wallWithDoorsX(x,z0,z1,openings,color){
      const doors=openings.slice().sort((a,b)=>a-b),half=.56;let start=z0;
      for(const center of doors){const end=center-half;if(end>start)this.box(x,1.32,(start+end)/2,.12,2.64,end-start,color,true);this.box(x,2.38,center,.12,.52,1.12,color,true);start=center+half;}
      if(start<z1)this.box(x,1.32,(start+z1)/2,.12,2.64,z1-start,color,true);
    }
    surfaceAt(x,z,currentY){
      if(!this.context)return null;if(this.context.kind==='apartment')return Math.abs(x)<=this.width/2&&Math.abs(z)<=this.depth/2?0:null;
      if(Math.abs(x)>5.2||Math.abs(z)>5.3)return null;const floors=this.context.entry.building.housing.floors,candidates=[];
      for(let f=0;f<floors;f++){if(Math.abs(x)>=2.1||z>=2.1||z<=-3.4)candidates.push(f*H);
        if(f<floors-1&&Math.abs(x)<=2.02){if(z>=-1.5&&z<=2.1){if(x<-.16)candidates.push(f*H+(2.1-z)/3.6*H/2);else if(x>.16)candidates.push(f*H+H/2+(z+1.5)/3.6*H/2);}if(z>=-3.2&&z<=-1.5)candidates.push(f*H+H/2);}}
      candidates.sort((a,b)=>Math.abs(a-currentY)-Math.abs(b-currentY));return candidates.length&&Math.abs(candidates[0]-currentY)<.43?candidates[0]:null;
    }
    walkable(x,z,y){
      const radius=.24;if(this.surfaceAt(x,z,y)===null)return false;
      for(const b of this.colliders)if(y+1.73>b.minY+.04&&y+.15<b.maxY&&x>b.minX-radius&&x<b.maxX+radius&&z>b.minZ-radius&&z<b.maxZ+radius)return false;
      if(this.context.kind==='stairwell'&&Math.abs(x)<.22&&z>-1.5&&z<2.08)return false;return true;
    }
    nearest(controls){
      const p=controls.player.position;
      if(!this.context){let best=null,dist=3.2;for(const entry of this.details.entrances){const d=Math.min(Math.hypot(p.x-entry.position.x,p.z-entry.position.z),p.distanceTo(new THREE.Vector3(entry.door[0]+entry.normal[0],entry.base,entry.door[1]+entry.normal[1])));if(d<dist){dist=d;best={type:'entrance',entry};}}return best;}
      let best=null,dist=1.38;for(const door of this.doors){const d=p.distanceTo(door.position);if(d<dist){dist=d;best=door;}}return best;
    }
    interact(controls){
      const door=this.nearest(controls);if(!door)return;
      if(door.type==='entrance')this.enter(door.entry,controls);
      else if(door.type==='elevator'){const game=window.rubezh?.game;if(game?.active)game.openPanel('elevator',door);else this.startLift(Math.min(this.context.floor+1,this.context.entry.building.housing.floors-1),controls);}
      else if(door.type==='apartment')this.enterApartment(door,controls);
      else if(door.type==='landing'){
        this.context={kind:'stairwell',entry:this.context.entry,floor:this.context.floor};this.buildStairwell();controls.setPosition(...(this.returnPoint?.position||new THREE.Vector3(door.side*4.3,this.context.floor*H,2.6)).toArray());controls.yaw=this.returnPoint?.yaw||0;
      }else if(door.type==='exit')this.exit(controls);
    }
    exit(controls){if(!this.context)return;this.context=null;this.root.visible=false;this.world.root.visible=true;this.fill.visible=false;if(this.outdoor){controls.setPosition(...this.outdoor.position.toArray());controls.yaw=this.outdoor.yaw;controls.pitch=this.outdoor.pitch;}this.clear();this.root.visible=false;}
    update(controls){if(!this.context)return;const floor=Math.round(controls.player.position.y/H);for(const label of this.labels)label.object.visible=Math.abs(label.floor-floor)<.6;this.context.floor=this.context.kind==='stairwell'?THREE.MathUtils.clamp(floor,0,this.context.entry.building.housing.floors-1):this.context.floor;}
    description(){if(!this.context)return '';const c=this.context;return 'Дом '+c.entry.building.housing.number+' · подъезд '+c.entry.index+' · '+(c.kind==='apartment'?'квартира '+c.number:(c.floor+1)+' этаж')+' | Планировка: реконструкция';}
  };
})(window.RUBEZH);
