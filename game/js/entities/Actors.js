(function(R){
  'use strict';
  R.Navigation=class Navigation{
    constructor(app){this.app=app;this.cache=new Map();this.key='';}
    valid(x,z,y=0){const I=this.app.interiors;return I.context?I.walkable(x,z,y):this.app.world.walkable(x,z);}
    height(x,z,y){return this.app.interiors.context?this.app.interiors.surfaceAt(x,z,y):this.app.world.walkHeightAt(x,z);}
    clearLine(a,b){const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.6);let lastY=a.y;for(let i=1;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,h=this.height(x,z,lastY);if(h===null||!this.valid(x,z,lastY)||Math.abs(h-lastY)>.5)return false;lastY=h;}return true;}
    path(start,end){
      const indoors=Boolean(this.app.interiors.context),step=indoors?.65:2,key=this.app.game.world.contextKey()+':'+this.app.interiors.generation;if(this.key!==key){this.key=key;this.cache.clear();}
      if(this.clearLine(start,end))return [end.clone()];
      const sx=Math.round(start.x/step),sz=Math.round(start.z/step),ex=Math.round(end.x/step),ez=Math.round(end.z/step),encode=(x,z)=>x+','+z,heur=(x,z)=>Math.hypot(ex-x,ez-z),open=[{x:sx,z:sz,g:0,f:heur(sx,sz),parent:null}],closed=new Set(),best=new Map();best.set(encode(sx,sz),open[0]);let finish=null;
      const valid=(x,z)=>{const id=encode(x,z);if(this.cache.has(id))return this.cache.get(id);const ok=this.valid(x*step,z*step,start.y);this.cache.set(id,ok);return ok;};
      for(let limit=0;open.length&&limit<550;limit++){
        open.sort((a,b)=>a.f-b.f);const c=open.shift(),id=encode(c.x,c.z);if(closed.has(id))continue;closed.add(id);if(heur(c.x,c.z)<1.4){finish=c;break;}
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=c.x+dx,z=c.z+dz,k=encode(x,z);if(closed.has(k)||!valid(x,z)||dx&&dz&&(!valid(c.x+dx,c.z)||!valid(c.x,c.z+dz)))continue;if(Math.hypot(x-sx,z-sz)>65)continue;const h0=this.height(c.x*step,c.z*step,start.y),h1=this.height(x*step,z*step,start.y);if(h0===null||h1===null||Math.abs(h0-h1)>(indoors?.42:1.25))continue;const g=c.g+Math.hypot(dx,dz);if(best.has(k)&&best.get(k).g<=g)continue;const n={x,z,g,f:g+heur(x,z),parent:c};best.set(k,n);open.push(n);}
      }
      if(!finish)return [];
      const result=[];for(let n=finish;n?.parent;n=n.parent){const x=n.x*step,z=n.z*step,h=this.height(x,z,start.y);result.unshift(new THREE.Vector3(x,h===null?start.y:h,z));}return result;
    }
  };
  R.AnimatedActor=class AnimatedActor{
    constructor(assets,model,height){
      this.root=assets.clone(model,{height});this.height=height;this.mixer=new THREE.AnimationMixer(this.root);this.actions={};this.state='idle';this.active=null;this.health=100;
      for(const source of assets.models.get(model).animations){const c=source.clone();c.tracks=c.tracks.filter(t=>!(/position$/.test(t.name)&&/Root|root|Armature|Hips|hips/.test(t.name)));const key=c.name.toLowerCase();if(!this.actions[key])this.actions[key]=this.mixer.clipAction(c);}
      const keys=Object.keys(this.actions);this.keys={idle:keys.find(k=>/^idle$|idle|standing/.test(k)),walk:keys.find(k=>/^walk$|walk/.test(k)),run:keys.find(k=>/run|sprint|gallop/.test(k)),attack:keys.find(k=>(model==='raider'?/shoot/.test(k):/attack|punch|scratch/.test(k))),die:keys.find(k=>/die|death|defeat/.test(k))};
      if(model==='deer'&&!this.keys.walk){const clips=assets.models.get(model).animations;const c=clips.find(c=>!/death/i.test(c.name)&&c.duration>1);if(c){const walk=THREE.AnimationUtils.subclip(c,'deer-walk',0,Math.min(30,Math.floor(c.duration*30)),30);this.actions['deer-walk']=this.mixer.clipAction(walk);this.keys.walk='deer-walk';this.keys.run='deer-walk';}}
      this.keys.idle=this.keys.idle||this.keys.walk||keys[0];this.keys.walk=this.keys.walk||this.keys.idle;this.keys.run=this.keys.run||this.keys.walk;this.play('idle');
    }
    play(state){if(this.state===state&&this.active)return;this.state=state;const action=this.actions[this.keys[state]||this.keys.idle];if(!action)return;if(this.active)this.active.fadeOut(.15);action.reset().fadeIn(.15);action.setLoop(['die','attack'].includes(state)?THREE.LoopOnce:THREE.LoopRepeat,Infinity);action.clampWhenFinished=state==='die';action.play();this.active=action;}
    dispose(){if(this.gun)this.gun.removeFromParent();this.mixer.stopAllAction();this.mixer.uncacheRoot(this.root);const seen=new Set();this.root.traverse(o=>{if(o.isSkinnedMesh&&!seen.has(o.skeleton)){seen.add(o.skeleton);o.skeleton.dispose();}if(this.kind==='bird'&&o.isMesh)o.material.dispose();});this.root.removeFromParent();}
  };
  R.ActorManager=class ActorManager{
    constructor(app){this.app=app;this.root=new THREE.Group();this.root.name='Budgeted_actors';app.engine.scene.add(this.root);this.nav=new R.Navigation(app);this.actors=[];this.dead={};this.zone='';this.accumulator=0;this.spawnTimer=0;this.noises=[];this.pathBudget=0;this.serial=0;this.ray=new THREE.Raycaster();}
    lineOfSight(a,b){
      const d=b.clone().sub(a),len=d.length();if(len<.05)return true;this.ray.set(a,d.normalize());this.ray.far=len;const inside=this.app.interiors.context;const meshes=inside?this.app.interiors.root.children:[this.app.world.buildingMesh];const hits=this.ray.intersectObjects(meshes,Boolean(inside));if(hits.length&&hits[0].distance<len-.2)return false;
      if(!inside)for(let t=2;t<len;t+=3){const p=a.clone().addScaledVector(d,t);if(p.y<this.app.world.heightAt(p.x,p.z)+.05)return false;}return true;
    }
    noise(position,radius){this.noises.push({position:position.clone(),radius,time:3});if(this.noises.length>8)this.noises.shift();}
    reset(){for(const a of this.actors)a.dispose();this.actors=[];this.noises=[];this.zone='';this.spawnTimer=0;this.nav.cache.clear();}
    spawn(kind,id,position,variant='walker'){
      const model=kind==='zombie'?'zombie':kind==='raider'?'raider':kind==='bird'?'animal-parrot':'deer',a=new R.AnimatedActor(this.app.assets,model,kind==='bird'?.38:kind==='deer'?1.25:1.75);a.kind=kind;a.faction=kind==='raider'?'raiders':kind==='zombie'?'infected':'wildlife';a.id=id;a.variant=variant;a.origin=position.clone();a.root.position.copy(position);a.target=position.clone();a.ai='wander';a.health=kind==='deer'?55:kind==='bird'?18:variant==='runner'?72:100;a.cooldown=0;a.windup=0;a.seen=0;a.roam=0;a.path=[];a.pathTimer=0;a.rng=R.random(R.hash(this.app.game.state.seed+id));a.root.rotation.y=a.rng()*6.28;a.speed=0;a.hitTime=0;a.ammo=6;a.reload=0;a.aimTime=0;a.shotTarget=null;a.airHeight=0;a.modelBaseY=a.root.children[0].position.y;
      if(kind==='bird')a.root.traverse(o=>{if(o.isMesh){o.material=o.material.clone();if(o.material.map)o.material.map=null;o.material.color.set(0x3f4849);}});
      if(kind==='raider'){a.gun=this.app.assets.clone('gun_pistol',{width:.26});a.gun.rotation.y=-Math.PI/2;this.root.add(a.gun);}
      this.root.add(a.root);this.actors.push(a);return a;
    }
    populate(){
      const game=this.app.game,p=this.app.player.position,I=this.app.interiors,key=game.world.contextKey();this.zone=key;
      const atHome=I.context?.kind==='apartment'&&I.context.entry.building.housing.number===4&&I.context.number===1,inside=Boolean(I.context),count=inside?(I.context.kind==='public'?(I.context.id==='bunker'?5:I.context.id==='store'?3:2):atHome||I.household?.state==='occupied'?0:I.context.kind==='stairwell'?1:1):10;
      for(let i=0;i<count;i++){if(this.actors.filter(a=>a.health>0&&a.kind==='zombie').length>=12)break;
        const cell=inside?key:Math.floor(p.x/80)+':'+Math.floor(p.z/80),id=cell+':'+i,epoch=Math.floor(game.state.hours/72);if(this.actors.some(a=>a.id===id)||this.dead[id]===epoch)continue;
        const rng=R.random(R.hash(game.state.seed+id+':'+epoch));let pos=null;
        for(let attempt=0;attempt<35;attempt++){const a=rng()*Math.PI*2,r=inside?4+rng()*9:30+rng()*65,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(!this.nav.valid(x,z,p.y))continue;const y=this.nav.height(x,z,p.y);if(y===null)continue;pos=new THREE.Vector3(x,y,z);if(!inside&&pos.distanceTo(game.world.homeEntry.position)<27){pos=null;continue;}break;}
        if(pos)this.spawn('zombie',id,pos,i%4===3?'listener':'walker');
      }
      if(!inside){const camp=game.world.pois.find(p=>p.id==='camp').position;if(p.distanceTo(camp)<130)for(let i=0;i<2;i++){const id='raider_camp_'+i;if(!this.actors.some(a=>a.id===id)&&this.dead[id]!==Math.floor(game.state.hours/72)){const pos=game.world.safe(camp.x+i*12,camp.z-9);this.spawn('raider',id,pos);}}}
      if(!inside&&this.actors.filter(a=>['deer','bird'].includes(a.kind)).length<3){for(let i=0;i<3;i++){const angle=i*2.4+1,r=65+i*18,x=p.x+Math.cos(angle)*r,z=p.z+Math.sin(angle)*r;if(this.nav.valid(x,z,p.y)&&this.app.world.roadDistance(x,z)>5)this.spawn(i===2?'bird':'deer','wild_'+this.serial++,this.app.game.world.point(x,z));}}
    }
    hit(actor,damage,head=false){
      if(actor.health<=0)return;actor.health-=damage*(head?2.1:1);actor.hitTime=.2;actor.seen=7;actor.target.copy(this.app.player.position);actor.ai='chase';this.app.game.fx.play(actor.kind==='zombie'?'zombie':'hit',.22,actor.root.position);
      if(actor.health<=0){actor.health=0;actor.play('die');if(!actor.keys.die){actor.mixer.stopAllAction();actor.root.rotation.z=Math.PI/2;actor.root.position.y+=.32;}actor.ai='dead';actor.cooldown=0;const game=this.app.game,key='corpse:'+actor.id;this.dead[actor.id]=Math.floor(game.state.hours/72);let inventory;if(actor.kind==='zombie'||actor.kind==='raider'){inventory=game.state.container(key,actor.kind==='raider'?'garage':'zombie');game.state.stats.kills++;game.state.event('kill','zombie');}else{inventory=new R.Inventory(game.state.rules,16,50);inventory.add('raw_meat',actor.kind==='deer'?3:1,{born:game.state.hours});game.state.containers[key]={created:game.state.hours,slots:inventory.slots,table:'corpse'};game.state.stats.animals++;}game.corpses.push({id:key,type:'corpse',name:actor.kind==='zombie'?'Обыскать заражённого':actor.kind==='raider'?'Обыскать мародёра':'Разделать добычу',position:actor.root.position.clone(),context:game.world.contextKey(),table:'zombie',animal:['deer','bird'].includes(actor.kind)});game.state.message(actor.kind==='zombie'?'Заражённый повержен.':actor.kind==='raider'?'Мародёр повержен.':'Добыча повержена. Для разделки нужен нож.');}
    }
    move(actor,dt){
      const p=actor.root.position,dir=actor.target.clone().sub(p);dir.y=0;if(dir.length()<.45){actor.speed=0;return;}const direct=this.nav.clearLine(p,actor.target);
      actor.pathTimer-=dt;
      if(!direct&&actor.pathTimer<=0&&this.pathBudget>0){this.pathBudget--;actor.path=this.nav.path(p,actor.target);actor.pathTimer=.9+actor.rng()*.4;}
      let goal=direct?actor.target:actor.path[0];if(!goal){actor.speed=0;return;}if(goal.distanceTo(p)<.6){actor.path.shift();goal=actor.path[0];if(!goal){actor.speed=0;return;}}
      const delta=goal.clone().sub(p);delta.y=0;const speed=actor.kind==='deer'?(actor.ai==='flee'?5:1):actor.kind==='bird'?(actor.ai==='flee'?4:.65):actor.ai==='chase'?(actor.variant==='runner'?3.3:1.55):.55;delta.normalize().multiplyScalar(speed*dt);
      const valid=(x,z)=>{const h=this.nav.height(x,z,p.y);return h!==null&&Math.abs(h-p.y)<.5&&this.nav.valid(x,z,p.y)&&!this.actors.some(a=>a!==actor&&a.health>0&&Math.hypot(a.root.position.x-x,a.root.position.z-z)<.52);};
      const old=p.clone();if(valid(p.x+delta.x,p.z))p.x+=delta.x;if(valid(p.x,p.z+delta.z))p.z+=delta.z;const h=this.nav.height(p.x,p.z,p.y);if(h!==null)p.y=h;actor.speed=old.distanceTo(p)/dt;
      if(actor.speed>.02){actor.root.rotation.y=Math.atan2(delta.x,delta.z);actor.play(actor.speed>2?'run':'walk');}else actor.play('idle');
    }
    think(dt){
      this.pathBudget=2;const p=this.app.player.position,game=this.app.game,inside=Boolean(this.app.interiors.context),eye=p.clone().add(new THREE.Vector3(0,1.2,0));
      for(const a of this.actors){
        a.cooldown=Math.max(0,a.cooldown-dt);a.hitTime=Math.max(0,a.hitTime-dt);if(a.health<=0){a.cooldown+=dt;continue;}
        const pos=a.root.position,d=pos.distanceTo(p);if(d>150)continue;
        a.seen=Math.max(0,a.seen-dt);a.roam-=dt;
        const heard=this.noises.find(n=>n.radius*(a.variant==='listener'?1.6:1)>pos.distanceTo(n.position));
        if(a.kind==='deer'||a.kind==='bird'){
          if(d<14||heard){a.ai='flee';const away=pos.clone().sub(heard?heard.position:p).setY(0).normalize().multiplyScalar(22);a.target.copy(pos).add(away);a.seen=5;}
          else if(a.seen===0&&a.roam<=0){a.ai='wander';a.roam=6+a.rng()*6;a.target.copy(a.origin).add(new THREE.Vector3((a.rng()-.5)*18,0,(a.rng()-.5)*18));}
          this.move(a,dt);continue;
        }
        if(a.kind==='raider'&&game.state.reputation.raiders>=-25){a.play('idle');continue;}
        const sight=(game.state.powered(this.app.engine.hour)?13:27)+(this.app.engine.flashlightEnabled?12:0)+(this.app.player.speed>3?7:0),front=new THREE.Vector3(Math.sin(a.root.rotation.y),0,Math.cos(a.root.rotation.y)),toward=p.clone().sub(pos).setY(0).normalize(),saw=d<sight*(a.variant==='listener'?.6:1)&&(d<2.3||front.dot(toward)>.15)&&this.lineOfSight(pos.clone().add(new THREE.Vector3(0,1.25,0)),eye);
        if(saw){a.ai='chase';a.target.copy(p);a.seen=6;}else if(heard){a.ai='investigate';a.target.copy(heard.position);a.seen=Math.max(3,a.seen);}
        else if(a.seen===0&&a.roam<=0){a.ai='wander';a.roam=5+a.rng()*8;a.target.copy(a.origin).add(new THREE.Vector3((a.rng()-.5)*16,0,(a.rng()-.5)*16));}
        if(a.kind==='raider'){if(a.reload>0){a.reload=Math.max(0,a.reload-dt);a.play('idle');if(a.reload===0)a.ammo=6;continue;}if(a.aimTime>0){a.aimTime=Math.max(0,a.aimTime-dt);a.speed=0;a.root.rotation.y=Math.atan2(p.x-pos.x,p.z-pos.z);if(a.aimTime===0){a.ammo--;a.cooldown=1.4;game.fx.play('pistol',.25,pos);this.noise(pos,90);if(a.shotTarget&&Math.hypot(p.x-a.shotTarget.x,p.z-a.shotTarget.z)<.55&&this.lineOfSight(pos.clone().add(new THREE.Vector3(0,1.25,0)),eye))game.damage(8,a);if(a.ammo===0)a.reload=2.6;}continue;}if(saw&&d<32&&a.cooldown===0){a.play('attack');a.aimTime=.65;a.shotTarget=p.clone();a.speed=0;continue;}}
        if(a.windup>0){a.windup-=dt;if(a.windup<=0&&d<1.7&&this.lineOfSight(pos.clone().add(new THREE.Vector3(0,1,0)),eye)){game.damage(a.variant==='listener'?21:17,a);a.cooldown=1.65;}continue;}
        if(d<1.35&&saw&&a.cooldown===0&&!game.vehicle?.driving){a.windup=a.variant==='listener'?.7:.5;a.play('attack');a.speed=0;continue;}
        if(a.hitTime>0){a.speed=0;continue;}this.move(a,dt);
      }
      for(const n of this.noises)n.time-=dt;this.noises=this.noises.filter(n=>n.time>0);
      if(!inside&&this.app.player.speed>.3)this.noise(p,this.app.player.speed>3?17:5);
    }
    update(dt){
      const game=this.app.game,key=game.world.contextKey();this.root.visible=game.active;
      if(key!==this.zone){this.reset();this.zone=key;this.populate();}
      this.spawnTimer+=dt;if(this.spawnTimer>8){this.spawnTimer=0;if(this.actors.filter(a=>a.health>0).length<12)this.populate();}
      for(let i=this.actors.length-1;i>=0;i--){const a=this.actors[i];if(a.root.position.distanceTo(this.app.player.position)>175||a.health===0&&this.actors.length>18){a.dispose();this.actors.splice(i,1);continue;}if(a.active&&!['die','attack'].includes(a.state))a.active.timeScale=a.speed>0?R.clamp(a.speed/(a.kind==='zombie'?1.4:1),.6,2):1;a.mixer.update(dt);if(a.kind==='bird'){a.airHeight=THREE.MathUtils.lerp(a.airHeight,a.health>0&&a.ai==='flee'?3.5:0,1-Math.exp(-dt*2));a.root.children[0].position.y=a.modelBaseY+a.airHeight;const wing=Math.sin(game.state.hours*1800)*.16;a.root.children[0].rotation.z=a.ai==='flee'?wing:0;}if(a.gun){a.root.updateMatrixWorld(true);const hand=a.root.getObjectByName('FistR')||a.root.getObjectByName('RightHand');if(hand)hand.getWorldPosition(a.gun.position);else a.gun.position.copy(a.root.position).add(new THREE.Vector3(.2,1.25,.3));a.gun.rotation.set(0,a.root.rotation.y-Math.PI/2,0);a.gun.visible=a.health>0;}a.root.visible=a.root.position.distanceTo(this.app.player.position)<125;}
      this.accumulator+=dt;if(this.accumulator>=.1){this.think(Math.min(.15,this.accumulator));this.accumulator=0;}
    }
  };
})(window.RUBEZH);
