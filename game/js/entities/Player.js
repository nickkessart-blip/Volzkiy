(function(R){
  'use strict';
  R.Player=class Player extends THREE.Group{
    constructor(assets){
      super();this.name='Player_1_75m_Quaternius';this.height=1.75;this.avatar=assets.clone('walker',{height:this.height});this.add(this.avatar);this.avatar.updateMatrixWorld(true);this.avatar.traverse(o=>{if(!o.isSkinnedMesh)return;o.geometry=o.geometry.clone();const pos=o.geometry.attributes.position,skin=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight,colors=[];const box=new THREE.Box3().setFromObject(o),top=box.max.y;for(let i=0;i<pos.count;i++){let joint=skin.getX(i),max=weights.getX(i);for(let k=1;k<4;k++){const get=['getX','getY','getZ','getW'][k],value=weights[get](i);if(value>max){joint=skin[get](i);max=value;}}const name=o.skeleton.bones[joint].name;let hex=/Foot|Toe/.test(name)?0x3e443c:/Leg|Hips/.test(name)?0x57604c:/Hand|Thumb|Index|Middle|Ring|Pinky|Neck|Head/.test(name)?0xbe9c7b:0x7d876e;const v=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);if(/Head/.test(name)&&v.y>top-.14)hex=0x514a3c;const c=new THREE.Color(hex);colors.push(c.r,c.g,c.b);}o.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));o.material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});});this.visible=false;this.mixer=new THREE.AnimationMixer(this.avatar);this.actions={};
      const clips=assets.models.get('walker').animations;
      for(const clip of clips){const clean=clip.clone();clean.tracks=clean.tracks.filter(track=>!(/position$/.test(track.name)&&/Root|root|Armature|Hips|hips/.test(track.name)));const action=this.mixer.clipAction(clean);this.actions[clip.name.toLowerCase()]=action;}
      const keys=Object.keys(this.actions);this.idleKey=keys.find(k=>/idle/.test(k))||keys[0];this.walkKey=keys.find(k=>/walk/.test(k))||this.idleKey;this.runKey=keys.find(k=>/run/.test(k))||this.walkKey;this.active=null;this.change(this.idleKey);this.speed=0;this.facing=0;
    }
    applyFacing(){this.avatar.rotation.y=this.facing+Math.PI;}
    forward(){return new THREE.Vector3(Math.sin(this.facing),0,Math.cos(this.facing));}
    change(key){const next=this.actions[key];if(!next||this.active===next)return;if(this.active)this.active.fadeOut(.17);next.reset().fadeIn(.17).play();this.active=next;}
    update(dt,speed,direction){
      this.speed=THREE.MathUtils.lerp(this.speed,speed,1-Math.exp(-dt*12));
      this.change(this.speed<.12?this.idleKey:this.speed>3?this.runKey:this.walkKey);
      if(this.active)this.active.timeScale=this.speed<.12?1:this.active===this.actions[this.runKey]?THREE.MathUtils.clamp(this.speed/4.6,.7,1.45):THREE.MathUtils.clamp(this.speed/1.65,.65,1.55);
      if(speed>.08){const target=Math.atan2(direction.x,direction.z),angle=THREE.MathUtils.euclideanModulo(target-this.facing+Math.PI,Math.PI*2)-Math.PI;this.facing+=angle*(1-Math.exp(-dt*14));this.applyFacing();}
      this.mixer.update(dt);
    }
  };
})(window.RUBEZH);
