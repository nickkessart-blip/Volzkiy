(function(R){
  'use strict';
  R.GameAudio=class GameAudio{
    constructor(app){
      this.app=app;this.master=.7;this.musicVolume=.12;this.effects={};this.voices=0;this.syncTime=0;this.context=null;this.nodes=new WeakMap();
      const files={pistol:'pistol.mp3',rifle:'rifle.mp3',zombie:'zombie.mp3',click:'click_001.ogg',hit:'impactPunch_medium_000.ogg',metal:'impactMetal_light_000.ogg'};
      for(const [id,file]of Object.entries(files))this.effects[id]=Array.from({length:3},()=>{const a=new Audio(window.RUBEZH_AUDIO[file]);a.preload='auto';a.sourceGain=0;a.sourcePosition=null;return a;});
      this.music=new Audio(window.RUBEZH_AUDIO['music.mp3']);this.music.loop=true;this.music.preload='none';this.engine=new Audio(window.RUBEZH_AUDIO['engine.mp3']);this.engine.loop=true;this.engine.preload='none';
    }
    enableSpatial(){try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;this.context=this.context||new AudioContext();this.context.resume().catch(()=>{});for(const pool of Object.values(this.effects))for(const audio of pool){if(this.nodes.has(audio))continue;const source=this.context.createMediaElementSource(audio),filter=this.context.createBiquadFilter(),pan=this.context.createStereoPanner();filter.type='lowpass';filter.frequency.value=20000;source.connect(filter);filter.connect(pan);pan.connect(this.context.destination);this.nodes.set(audio,{source,filter,pan});}}catch(error){this.spatialError=error.message;}}
    setMaster(value){this.master=R.clamp(value,0,1);this.music.volume=this.musicVolume*this.master;this.engine.volume=0;for(const pool of Object.values(this.effects))for(const audio of pool)audio.volume=(audio.sourceGain||0)*this.master;}
    play(id,volume=.4,position=null){
      if(!this.app.sound.enabled||this.app.game.paused)return;const pool=this.effects[id];if(!pool)return;const audio=pool.find(a=>a.paused)||pool[this.voices++%pool.length];audio.pause();audio.currentTime=0;audio.sourceGain=R.clamp(volume,0,1);audio.sourcePosition=position?position.clone():null;this.spatialize(audio);audio.play().catch(()=>{});
    }
    spatialize(audio){let gain=1,pan=0,blocked=false;const target=audio.sourcePosition;if(target){const listener=this.app.player.position,delta=target.clone().sub(listener),d=delta.length(),right=new THREE.Vector3(Math.cos(this.app.controls.yaw),0,-Math.sin(this.app.controls.yaw));gain=1/(1+Math.pow(d/18,2));if(d>.5){pan=R.clamp(delta.normalize().dot(right),-.9,.9);blocked=!this.app.actors.lineOfSight(listener.clone().add(new THREE.Vector3(0,1.2,0)),target.clone().add(new THREE.Vector3(0,1.1,0)));if(blocked)gain*=.4;}}
      audio.volume=R.clamp((audio.sourceGain||0)*this.master*gain,0,1);const node=this.nodes.get(audio);if(node){node.pan.pan.value=pan;node.filter.frequency.value=blocked?1200:20000;}
    }
    pause(){this.music.pause();this.engine.pause();for(const pool of Object.values(this.effects))for(const audio of pool)audio.pause();}
    update(dt){
      if(!this.app.sound.enabled||!this.app.game.active||this.app.game.paused){this.pause();return;}
      this.music.volume=this.musicVolume*this.master;const driving=this.app.game.vehicle.driving;this.engine.volume=driving?.12*this.master:0;this.engine.playbackRate=.7+Math.abs(this.app.game.vehicle.speed)*.05;
      for(const pool of Object.values(this.effects))for(const audio of pool)if(!audio.paused)this.spatialize(audio);
      this.syncTime-=dt;if(this.syncTime<=0){this.syncTime=1;if(this.music.paused)this.music.play().catch(()=>{});if(driving&&this.engine.paused)this.engine.play().catch(()=>{});if(!driving)this.engine.pause();}
    }
  };
})(window.RUBEZH);
