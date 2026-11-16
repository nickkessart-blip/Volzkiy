(function (R) {
  'use strict';
  R.AudioManager = class AudioManager {
    constructor() {
      this.enabled = false;this.master=1; this.volume = 0.42;
      this.forest = new Audio((window.RUBEZH_AUDIO||{})['forest.mp3']||'assets/audio/forest.mp3');
      this.lake = new Audio((window.RUBEZH_AUDIO||{})['lake.mp3']||'assets/audio/lake.mp3');
      for (const track of [this.forest, this.lake]) { track.loop = true; track.preload = 'none'; track.volume = 0; }
      this.error = null;this.stepIndex=0;this.stepProgress=0;this.footsteps={};
      for(const surface of ['concrete','grass','wood'])this.footsteps[surface]=[0,1].map(i=>{const name='footstep_'+surface+'_00'+i+'.ogg';const a=new Audio((window.RUBEZH_AUDIO||{})[name]||'assets/audio/'+name);a.preload='none';a.volume=.27;return a;});
    }
    setMaster(value){this.master=R.clamp(value,0,1);if(this.master===0){this.forest.volume=0;this.lake.volume=0;}for(const pool of Object.values(this.footsteps))for(const a of pool)a.volume=.27*this.master;}
    pause(){this.forest.pause();this.lake.pause();for(const pool of Object.values(this.footsteps))for(const a of pool)a.pause();}
    async toggle() {
      if (this.enabled) {
        this.enabled = false;
        this.forest.pause(); this.lake.pause();this.pause(); return false;
      }
      try {
        await Promise.all([this.forest.play(), this.lake.play()]);
        this.enabled = true;window.rubezh?.game?.fx?.enableSpatial(); return true;
      } catch (e) {
        this.error = e.message; this.enabled = false;
        this.forest.pause(); this.lake.pause();this.pause(); return false;
      }
    }
    movement(controls,dt){
      if(!this.enabled||controls.mode!=='walk'){this.stepProgress=0;return;}
      const distance=controls.player.speed*dt;this.stepProgress+=distance;
      if(this.stepProgress<(controls.player.speed>3?.96:.70))return;this.stepProgress=0;
      const inside=controls.interiors.context,p=controls.player.position,surface=inside?(inside.kind==='apartment'?'wood':'concrete'):controls.world.roadDistance(p.x,p.z)<1?'concrete':'grass';
      const clip=this.footsteps[surface][this.stepIndex++%2];clip.currentTime=0;clip.playbackRate=controls.player.speed>3?1.13:1;clip.play().catch(()=>{});
    }
    update(world, position, dt, indoors=false) {
      if (!this.enabled) return;this.resumeTime=(this.resumeTime||0)-dt;if(this.resumeTime<=0){this.resumeTime=1;if(this.forest.paused)this.forest.play().catch(()=>{});if(this.lake.paused)this.lake.play().catch(()=>{});}
      const d = world.distanceToShore(position.x, position.z);
      const nearWater = Math.exp(-d / 100);
      const forestTarget = (indoors?.15:1)*this.volume*this.master * (0.85 - nearWater * 0.5);
      const lakeTarget = (indoors?.1:1)*this.volume*this.master * nearWater;
      const a = 1 - Math.exp(-dt * 2);
      this.forest.volume += (forestTarget - this.forest.volume) * a;
      this.lake.volume += (lakeTarget - this.lake.volume) * a;
    }
  };
})(window.RUBEZH);
