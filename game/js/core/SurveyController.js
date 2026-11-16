(function(R){
  'use strict';
  R.SurveyController=class SurveyController{
    constructor(camera,input,world,player,interiors){
      this.camera=camera;this.input=input;this.world=world;this.player=player;this.interiors=interiors;
      this.focus=new THREE.Vector3(0,45,0);this.targetFocus=this.focus.clone();this.yaw=.70;this.pitch=.68;this.distance=1450;this.targetDistance=1450;this.mode='orbit';this.transition=true;this.touchMove=new THREE.Vector2();this.tour=false;this.velocity=new THREE.Vector2();this.walkDistance=4.7;this.cameraReady=false;this.raycaster=new THREE.Raycaster();this.raycaster.near=.05;this.lastMove=new THREE.Vector3();this.stepDistance=0;this.grounded=true;
    }
    jump(poi,distance=180){
      if(this.interiors.context)this.interiors.exit(this);const p=poi.position||poi;this.targetFocus.set(p[0],this.world.heightAt(p[0],p[1])+8,p[1]);this.targetDistance=distance;this.pitch=.5;this.mode='orbit';this.player.visible=false;this.transition=true;this.tour=false;
    }
    home(){if(this.interiors.context)this.interiors.exit(this);this.targetFocus.set(-50,45,-100);this.targetDistance=1750;this.pitch=.76;this.yaw=.7;this.mode='orbit';this.player.visible=false;this.transition=true;}
    setPosition(x,y,z){this.player.position.set(x,y,z);this.focus.set(x,y+1.3,z);this.targetFocus.copy(this.focus);this.velocity.set(0,0);this.cameraReady=false;this.stepDistance=0;}
    atEntrance(entry,inside=false){
      if(this.interiors.context)this.interiors.exit(this);this.mode='walk';this.player.visible=true;const p=entry.position;this.setPosition(p.x,p.y,p.z);this.yaw=Math.atan2(entry.normal[0],entry.normal[1]);this.pitch=.13;this.player.facing=this.yaw+Math.PI;this.player.applyFacing();this.tour=false;if(inside)this.interiors.enter(entry,this);
    }
    toggleWalk(){
      this.tour=false;
      if(this.mode==='walk'){if(this.interiors.context)this.interiors.exit(this);this.mode='orbit';this.player.visible=false;this.targetFocus.copy(this.focus);this.targetDistance=65;this.pitch=.5;return;}
      const p=this.focus.clone();let entry=null,nearest=Infinity;for(const e of this.interiors.details.entrances){const d=Math.hypot(e.position.x-p.x,e.position.z-p.z);if(d<nearest){nearest=d;entry=e;}}
      if(entry&&(nearest>100||!this.world.walkable(p.x,p.z))){this.atEntrance(entry);return;}
      this.mode='walk';this.player.visible=true;for(let i=0;i<40&&!this.world.walkable(p.x,p.z);i++)p.z+=2;this.setPosition(p.x,this.world.heightAt(p.x,p.z),p.z);this.pitch=.13;
    }
    update(dt){
      const motion=this.input.consume();if(this.blockedByGame&&this.blockedByGame()){this.velocity.set(0,0);this.lastMove.set(0,0,0);this.player.speed=0;return;}if(this.interiors.updateLift(dt,this))return;if(this.driverHandler&&this.driverHandler(dt,motion))return;this.yaw-=motion.dx*.004;this.pitch=THREE.MathUtils.clamp(this.pitch+motion.dy*.003,this.mode==='walk'?-.35:.12,this.mode==='walk'?.95:1.48);
      if(this.tour&&!this.input.drag)this.yaw+=dt*.06;
      const blocked=(this.blockedByGame&&this.blockedByGame())||Array.from(document.querySelectorAll('.modal-backdrop')).some(el=>!el.hidden);
      const ix=blocked?0:Number(this.input.down('KeyD')||this.input.down('ArrowRight'))-Number(this.input.down('KeyA')||this.input.down('ArrowLeft'))+this.touchMove.x;
      const iz=blocked?0:Number(this.input.down('KeyW')||this.input.down('ArrowUp'))-Number(this.input.down('KeyS')||this.input.down('ArrowDown'))+this.touchMove.y;
      if(this.mode==='orbit'){
        this.targetDistance=THREE.MathUtils.clamp(this.targetDistance*Math.exp(motion.wheel*.001),14,3100);
        if(ix||iz){const speed=Math.max(18,this.distance*.23)*(this.input.down('ShiftLeft')?2.5:1),len=Math.max(1,Math.hypot(ix,iz));this.targetFocus.x+=(Math.cos(this.yaw)*ix-Math.sin(this.yaw)*iz)/len*speed*dt;this.targetFocus.z+=(-Math.sin(this.yaw)*ix-Math.cos(this.yaw)*iz)/len*speed*dt;this.tour=false;}
        const ext=this.world.data.extent;this.targetFocus.x=THREE.MathUtils.clamp(this.targetFocus.x,ext[0][0],ext[1][0]);this.targetFocus.z=THREE.MathUtils.clamp(this.targetFocus.z,ext[0][1],ext[1][1]);
        this.focus.lerp(this.targetFocus,1-Math.exp(-dt*4));this.focus.y=Math.max(this.focus.y,this.world.heightAt(this.focus.x,this.focus.z)+3);this.distance=THREE.MathUtils.lerp(this.distance,this.targetDistance,1-Math.exp(-dt*5));const p=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)).multiplyScalar(this.distance).add(this.focus);p.y=Math.max(p.y,this.world.heightAt(p.x,p.z)+4);this.camera.position.copy(p);this.camera.lookAt(this.focus);this.player.update(dt,0,new THREE.Vector3());this.input.take('KeyE');return;
      }
      this.walkDistance=THREE.MathUtils.clamp(this.walkDistance*Math.exp(motion.wheel*.001),2.2,7.5);
      const indoors=Boolean(this.interiors.context),running=(this.input.down('ShiftLeft')||this.input.down('ShiftRight'))&&(!this.canSprint||this.canSprint()),speed=(indoors?(running?2.8:1.6):(running?4.8:1.8))*(this.speedFactor?this.speedFactor():1),len=Math.max(1,Math.hypot(ix,iz));
      const tx=(Math.cos(this.yaw)*ix-Math.sin(this.yaw)*iz)/len*speed,tz=(-Math.sin(this.yaw)*ix-Math.cos(this.yaw)*iz)/len*speed;
      this.velocity.lerp(new THREE.Vector2(tx,tz),1-Math.exp(-dt*(ix||iz?12:18)));
      const old=this.player.position.clone(),p=this.player.position,steps=Math.max(1,Math.ceil(this.velocity.length()*dt/.12)),delta=this.velocity.clone().multiplyScalar(dt/steps);
      for(let i=0;i<steps;i++){
        const valid=(x,z)=>indoors?this.interiors.walkable(x,z,p.y):this.world.walkable(x,z)&&Math.abs(this.world.walkHeightAt(x,z)-p.y)<.38;
        if(valid(p.x+delta.x,p.z))p.x+=delta.x;
        if(valid(p.x,p.z+delta.y))p.z+=delta.y;
        const h=indoors?this.interiors.surfaceAt(p.x,p.z,p.y):this.world.walkHeightAt(p.x,p.z);if(h!==null)p.y=h;
      }
      const move=p.clone().sub(old);this.lastMove.copy(move);const traveled=Math.hypot(move.x,move.z);this.stepDistance+=traveled;this.player.update(dt,traveled/Math.max(dt,.001),move);
      this.focus.copy(p).add(new THREE.Vector3(0,1.35,0));this.targetFocus.copy(this.focus);
      const shoulder=indoors?.12:.38,target=this.focus.clone().add(new THREE.Vector3(Math.cos(this.yaw)*shoulder,.15,-Math.sin(this.yaw)*shoulder)),distance=indoors?2.4:this.walkDistance;
      const offset=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)).multiplyScalar(distance),direction=offset.clone().normalize();
      this.world.root.updateMatrixWorld(true);this.interiors.root.updateMatrixWorld(true);this.raycaster.set(target,direction);this.raycaster.far=distance;
      const objects=indoors?this.interiors.root.children:[this.world.buildingMesh];const hits=this.raycaster.intersectObjects(objects,indoors);let arm=distance;
      if(hits.length)arm=Math.max(.34,Math.min(distance,hits[0].distance-.19));
      if(!indoors){for(let u=.4;u<arm;u+=.35){const q=target.clone().addScaledVector(direction,u);if(q.y<this.world.heightAt(q.x,q.z)+.18){arm=Math.max(.34,u-.2);break;}}}
      const wanted=target.clone().addScaledVector(direction,arm);if(!indoors)wanted.y=Math.max(wanted.y,this.world.heightAt(wanted.x,wanted.z)+.35);
      if(!this.cameraReady){this.camera.position.copy(wanted);this.cameraReady=true;}else this.camera.position.lerp(wanted,1-Math.exp(-dt*(arm<distance?30:12)));
      this.camera.lookAt(target);this.player.avatar.visible=arm>(indoors?1.45:1.0);this.interiors.update(this);
      if(!blocked&&this.input.take('KeyE')){if(this.onInteract)this.onInteract();else this.interiors.interact(this);}
    }
  };
})(window.RUBEZH);
