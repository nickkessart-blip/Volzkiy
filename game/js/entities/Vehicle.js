(function(R){
  'use strict';
  R.Vehicle=class Vehicle{
    constructor(app){this.app=app;this.driving=false;this.speed=0;this.heading=0;this.fuel=5;this.health=75;this.model=app.assets.clone('sedan',{depth:4.2});this.model.name='Driveable_sedan';app.engine.scene.add(this.model);this.wheels=[];this.model.traverse(o=>{if(/wheel/.test(o.name)&&o.parent?.name!=='wheel')this.wheels.push(o);});this.position=this.model.position;const p=app.game.world.pois.find(p=>p.id==='workshop').position;this.position.copy(app.game.world.safe(p.x+7,p.z+5));this.trunk=new R.Inventory(app.game.state.rules,40,100);this.trunk.add('fuel',2,{born:0});}
    enter(){if(this.health<=0){this.app.game.notice('Машина повреждена. Нужен ремкомплект.');return false;}if(this.fuel<=0){this.app.game.notice('Бак пуст. Заправьте машину через инвентарь у кузова.');return false;}this.driving=true;this.app.player.visible=false;this.speed=0;this.app.controls.yaw=this.heading+Math.PI;return true;}
    exit(){
      let point=null;for(const side of [-1,1]){const x=this.position.x+Math.cos(this.heading)*side*2,z=this.position.z-Math.sin(this.heading)*side*2;if(this.app.world.walkable(x,z))point=this.app.game.world.point(x,z);}
      if(!point){this.app.game.notice('Сначала отъедьте от препятствия.');return false;}this.driving=false;this.speed=0;this.app.player.visible=true;this.app.controls.setPosition(...point.toArray());return true;
    }
    refuel(){const state=this.app.game.state,need=Math.min(Math.floor(35-this.fuel+1e-6),state.inventory.count('fuel'));if(!need){state.message(this.fuel>34?'В баке меньше литра свободного места. Литровая порция сохранена.':'Нужен бензин.');return false;}state.inventory.remove('fuel',need);this.fuel+=need;state.message('Залито '+need+' л бензина. Остаток сохранён.');return true;}
    repair(){if(!this.app.game.state.inventory.remove('repair_kit',1))return false;this.health=Math.min(100,this.health+45);return true;}
    blocked(x,z,heading){
      const oldH=this.app.world.heightAt(this.position.x,this.position.z);for(const side of [-1,1])for(const end of [-1,1]){const xx=x+Math.cos(heading)*side*.85+Math.sin(heading)*end*1.8,zz=z-Math.sin(heading)*side*.85+Math.cos(heading)*end*1.8;if(!this.app.world.walkable(xx,zz)||Math.abs(this.app.world.heightAt(xx,zz)-oldH)>.9)return true;}return false;
    }
    update(dt){this.model.visible=this.app.game.active&&!this.app.interiors.context;if(!this.driving)return;const input=this.app.input,throttle=Number(input.down('KeyW')||input.down('ArrowUp'))-Number(input.down('KeyS')||input.down('ArrowDown')),steer=Number(input.down('KeyA')||input.down('ArrowLeft'))-Number(input.down('KeyD')||input.down('ArrowRight'));
      if(this.fuel<=0||this.health<=0)this.speed*=Math.exp(-dt*2);else this.speed=R.clamp(this.speed+throttle*dt*4,-4,13);
      if(!throttle)this.speed*=Math.exp(-dt*.55);if(input.down('Space'))this.speed*=Math.exp(-dt*4);
      const heading=this.heading+steer*dt*1.25*R.clamp(this.speed/5,-1,1),dx=Math.sin(heading)*this.speed*dt,dz=Math.cos(heading)*this.speed*dt;
      if(this.blocked(this.position.x+dx,this.position.z+dz,heading)){this.health=Math.max(0,this.health-Math.abs(this.speed)*1.2);this.speed*=-.15;}else{this.heading=heading;this.position.x+=dx;this.position.z+=dz;this.position.y=this.app.world.heightAt(this.position.x,this.position.z);this.fuel=Math.max(0,this.fuel-Math.abs(this.speed)*dt*.00012-dt*.00004);}
      this.model.rotation.y=this.heading;for(const w of this.wheels)w.rotation.x+=this.speed*dt/.33;
      this.app.player.position.copy(this.position);this.app.player.speed=0;this.app.controls.focus.copy(this.position).add(new THREE.Vector3(0,1.5,0));this.app.controls.targetFocus.copy(this.app.controls.focus);this.app.actors.noise(this.position,this.app.game.state.side.battery_help?.status==='done'?30:50);
    }
    camera(dt,motion){const c=this.app.controls;c.yaw-=motion.dx*.004;c.pitch=R.clamp(c.pitch+motion.dy*.003,.08,.8);const target=this.position.clone().add(new THREE.Vector3(0,1.4,0)),wanted=target.clone().add(new THREE.Vector3(Math.sin(c.yaw)*Math.cos(c.pitch)*7,Math.sin(c.pitch)*7+1,Math.cos(c.yaw)*Math.cos(c.pitch)*7));wanted.y=Math.max(wanted.y,this.app.world.heightAt(wanted.x,wanted.z)+.8);this.app.engine.camera.position.lerp(wanted,1-Math.exp(-dt*8));this.app.engine.camera.lookAt(target);}
    snapshot(){return {position:this.position.toArray(),heading:this.heading,fuel:this.fuel,health:this.health,trunk:this.trunk.slots};}
    restore(d){if(!d||!Array.isArray(d.position)||d.position.length!==3||d.position.some(v=>!Number.isFinite(v))||!Number.isFinite(d.heading)||!Number.isFinite(d.fuel)||d.fuel<0||d.fuel>35||!Number.isFinite(d.health)||d.health<0||d.health>100)throw new Error('Повреждены данные транспорта.');this.position.fromArray(d.position);this.heading=d.heading;this.fuel=d.fuel;this.health=d.health;this.trunk.restore(d.trunk);this.model.rotation.y=this.heading;this.driving=false;this.speed=0;}
  };
})(window.RUBEZH);
