(function(R){
  'use strict';
  R.Combat=class Combat{
    constructor(app){this.app=app;this.equipped='crowbar';this.rounds={pistol:0,rifle:0};this.condition={crowbar:100,pistol:100,rifle:100};this.cooldown=0;this.reloadRemaining=0;this.dodgeTime=0;this.dodgeCooldown=0;this.aiming=false;this.ray=new THREE.Raycaster();this.ray.near=.03;this.weaponRoot=new THREE.Group();this.weaponRoot.name='Right_hand_weapon_socket';this.app.engine.scene.add(this.weaponRoot);this.muzzle=new THREE.PointLight(0xffd69b,0,5,2);app.engine.scene.add(this.muzzle);this.flashTime=0;this.hand=null;
      app.player.avatar.traverse(o=>{if(o.isBone&&/RightHand$/.test(o.name))this.hand=o;});this.model=null;this.setWeapon('crowbar');
    }
    setWeapon(id){const state=this.app.game.state;if(!state.rules.weapons[id]?.innate&&!state.inventory.count(id)){state.message('Оружия нет в рюкзаке.');return false;}this.equipped=id;this.reloadRemaining=0;if(this.model)this.model.removeFromParent();
      if(id==='fists'){this.model=new THREE.Group();}
      else if(id==='crowbar'){const g=new THREE.Group();R.box(g,0,0,.24,.025,.025,.47,0x64736b);R.box(g,0,.035,.49,.025,.09,.025,0x64736b);this.model=g;}
      else{this.model=this.app.assets.clone(this.app.game.state.rules.weapons[id].model,{width:id==='pistol'?.26:.92});this.model.rotation.y=-Math.PI/2;this.model.position.z=id==='pistol'?.081:.40;this.model.position.y=id==='pistol'?-.06:-.13;}
      this.weaponRoot.add(this.model);return true;
    }
    reload(){const game=this.app.game,spec=game.state.rules.weapons[this.equipped];if(!spec.mag||this.reloadRemaining>0)return;if(this.rounds[this.equipped]>=spec.mag||!game.state.inventory.count(spec.ammo)){game.state.message('Нет подходящих патронов или магазин полон.');return;}this.reloadRemaining=spec.reload;game.fx.play('click',.3);}
    wallDistance(origin,direction,range){this.ray.set(origin,direction);this.ray.far=range;const I=this.app.interiors,meshes=I.context?I.root.children:[this.app.world.buildingMesh,this.app.game.world.root];const hits=this.ray.intersectObjects(meshes,true);let distance=hits[0]?.distance||range;if(!I.context)for(let t=.5;t<distance;t+=.6){const q=origin.clone().addScaledVector(direction,t);if(q.y<this.app.world.heightAt(q.x,q.z)){distance=t;break;}}return distance;}
    attack(){
      const game=this.app.game,s=game.state,spec=s.rules.weapons[this.equipped];if(!game.active||game.paused||game.panel||this.cooldown>0||this.reloadRemaining>0||game.vehicle.driving||this.app.interiors.elevatorRide||this.dodgeTime>0)return false;
      if(!spec.innate&&!s.inventory.count(this.equipped)){game.notice('Сначала найдите оружие.');return false;}if(!spec.innate&&this.condition[this.equipped]<=0){game.notice('Оружию нужен ремонт у верстака.');return false;}
      const melee=!spec.mag;if(melee&&s.vitals.stamina<spec.stamina){game.notice('Не хватает сил для удара.');return false;}
      if(!melee&&this.rounds[this.equipped]<=0){game.fx.play('click',.2);this.cooldown=.25;game.notice('Магазин пуст. R — перезарядить.');return false;}
      this.cooldown=spec.interval;if(melee)s.vitals.stamina-=spec.stamina;else this.rounds[this.equipped]--;if(!spec.innate)this.condition[this.equipped]=Math.max(0,this.condition[this.equipped]-(melee?.18:.08));
      const p=this.app.player.position,origin=melee?p.clone().add(new THREE.Vector3(0,1.1,0)):this.app.engine.camera.position.clone(),direction=new THREE.Vector3();this.app.engine.camera.getWorldDirection(direction);if(melee)direction.set(-Math.sin(this.app.controls.yaw),0,-Math.cos(this.app.controls.yaw));
      const range=spec.reach,wall=this.wallDistance(origin,direction,range),ray=new THREE.Ray(origin,direction),point=new THREE.Vector3();let victim=null,closest=wall,head=false;
      for(const actor of this.app.actors.actors){if(actor.health<=0)continue;const q=actor.root.position,body=new THREE.Box3(new THREE.Vector3(q.x-.34,q.y+(actor.airHeight||0),q.z-.34),new THREE.Vector3(q.x+.34,q.y+(actor.airHeight||0)+actor.height,q.z+.34));
        if(melee){const delta=q.clone().sub(p),d=Math.hypot(delta.x,delta.z);if(d<range&&delta.normalize().dot(direction)>.38&&this.app.actors.lineOfSight(origin,q.clone().add(new THREE.Vector3(0,.9,0)))&&d<closest){victim=actor;closest=d;head=false;}}
        else if(ray.intersectBox(body,point)){const distance=origin.distanceTo(point);if(distance<closest){closest=distance;victim=actor;head=point.y-q.y>actor.height*.76;}}
      }
      let civilian=null;
      if(!this.app.interiors.context)for(const npc of game.world.npcs){const q=npc.position,box=new THREE.Box3(new THREE.Vector3(q.x-.32,q.y,q.z-.32),new THREE.Vector3(q.x+.32,q.y+1.7,q.z+.32));if(ray.intersectBox(box,point)){const d=origin.distanceTo(point);if(d<closest){closest=d;civilian=npc;victim=null;}}}
      if(civilian){game.state.reputation.settlers-=20;game.notice('Нападение на поселенца: доверие −20. Торговля может стать недоступной.');game.hitMarker=.15;}
      if(victim){this.app.actors.hit(victim,spec.damage,head);game.hitMarker=.15;}
      if(!melee||victim||civilian)game.fx.play(melee?'hit':this.equipped,.48,victim?.root.position||null);this.app.actors.noise(p,spec.noise);this.flashTime=melee?0:.055;this.muzzle.position.copy(this.weaponRoot.position).addScaledVector(direction,.55);this.muzzle.intensity=melee?0:8;this.app.controls.pitch=R.clamp(this.app.controls.pitch+(melee?0:.013),-.35,.95);return true;
    }
    dodge(){if(this.dodgeCooldown>0||this.app.game.state.vitals.stamina<32||this.app.game.vehicle.driving||this.app.interiors.elevatorRide)return;this.app.game.state.vitals.stamina-=32;this.dodgeTime=.45;this.dodgeCooldown=2;}
    bonePoint(bone,child,target){if(!bone||!child)return;this.app.player.updateMatrixWorld(true);const parent=bone.parent,from=bone.position.clone(),end=parent.worldToLocal(child.getWorldPosition(new THREE.Vector3())),goal=parent.worldToLocal(target.clone()),delta=new THREE.Quaternion().setFromUnitVectors(end.sub(from).normalize(),goal.sub(from).normalize());bone.quaternion.premultiply(delta);this.app.player.updateMatrixWorld(true);}
    aimArm(side,target){const avatar=this.app.player.avatar,arm=avatar.getObjectByName(side+'Arm'),fore=avatar.getObjectByName(side+'ForeArm'),hand=avatar.getObjectByName(side+'Hand');if(!arm||!fore||!hand)return;avatar.updateMatrixWorld(true);const shoulder=arm.getWorldPosition(new THREE.Vector3()),elbow=fore.getWorldPosition(new THREE.Vector3()),wrist=hand.getWorldPosition(new THREE.Vector3()),a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist),dir=target.clone().sub(shoulder),d=R.clamp(dir.length(),.05,a+b-.005);dir.normalize();const cosine=R.clamp((a*a+d*d-b*b)/(2*a*d),-1,1),out=new THREE.Vector3(Math.cos(this.app.player.facing-Math.PI),-.35,-Math.sin(this.app.player.facing-Math.PI)).multiplyScalar(side==='Right'?1:-1);out.addScaledVector(dir,-out.dot(dir)).normalize();const e=shoulder.clone().addScaledVector(dir,a*cosine).addScaledVector(out,a*Math.sqrt(1-cosine*cosine));this.bonePoint(arm,fore,e);this.bonePoint(fore,hand,target);}
    pose(){
      const game=this.app.game,player=this.app.player,show=game.active&&this.app.controls.mode==='walk'&&!game.vehicle.driving&&(this.equipped==='fists'||game.state.inventory.count(this.equipped)>0);this.weaponRoot.visible=show&&player.avatar.visible;if(!show)return;
      if(this.aiming||this.cooldown>.1||this.equipped==='rifle'){if(this.aiming||this.cooldown>.1){player.facing=this.app.controls.yaw+Math.PI;player.applyFacing();}const yaw=player.facing-Math.PI,front=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),base=player.position.clone().add(new THREE.Vector3(0,this.aiming?1.3:1.13,0));this.aimArm('Right',base.clone().addScaledVector(front,.34).addScaledVector(right,.17));if(this.equipped==='rifle')this.aimArm('Left',base.clone().addScaledVector(front,.5).addScaledVector(right,-.03));}
      player.updateMatrixWorld(true);if(this.hand)this.hand.getWorldPosition(this.weaponRoot.position);else this.weaponRoot.position.copy(player.position).add(new THREE.Vector3(.25,1,0));this.weaponRoot.rotation.set(this.aiming?this.app.controls.pitch:.12,player.facing,0,'YXZ');if(this.equipped==='crowbar')this.weaponRoot.rotation.x=-Math.max(0,this.cooldown-.1)*1.5;
    }
    update(dt){
      this.cooldown=Math.max(0,this.cooldown-dt);this.dodgeTime=Math.max(0,this.dodgeTime-dt);this.dodgeCooldown=Math.max(0,this.dodgeCooldown-dt);this.flashTime=Math.max(0,this.flashTime-dt);if(!this.flashTime)this.muzzle.intensity=0;
      if(this.equipped!=='fists'&&!this.app.game.state.inventory.count(this.equipped))this.setWeapon('fists');this.aiming=this.app.input.mouseRight||this.app.input.touchAim||false;
      if(this.reloadRemaining>0){this.reloadRemaining-=dt;if(this.reloadRemaining<=0){const s=this.app.game.state,spec=s.rules.weapons[this.equipped],n=Math.min(spec.mag-this.rounds[this.equipped],s.inventory.count(spec.ammo));s.inventory.remove(spec.ammo,n);this.rounds[this.equipped]+=n;}}
      if(this.app.input.mouseLeft)this.attack();this.pose();
    }
    snapshot(){return {equipped:this.equipped,rounds:{...this.rounds},condition:{...this.condition}};}
    restore(data){if(!data)return;for(const id of ['pistol','rifle']){const n=data.rounds?.[id];if(!Number.isInteger(n)||n<0||n>this.app.game.state.rules.weapons[id].mag)throw new Error('Неверный магазин оружия.');this.rounds[id]=n;}for(const id of ['crowbar','pistol','rifle']){const n=data.condition?.[id];if(!Number.isFinite(n)||n<0||n>100)throw new Error('Неверное состояние оружия.');this.condition[id]=n;}this.setWeapon(['fists','crowbar','pistol','rifle'].includes(data.equipped)?data.equipped:'fists');}
  };
})(window.RUBEZH);
