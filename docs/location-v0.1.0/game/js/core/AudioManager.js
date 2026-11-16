(function (R) {
  'use strict';
  R.AudioManager = class AudioManager {
    constructor() {
      this.enabled = false; this.volume = 0.42;
      this.forest = new Audio('assets/audio/forest.mp3');
      this.lake = new Audio('assets/audio/lake.mp3');
      for (const track of [this.forest, this.lake]) { track.loop = true; track.preload = 'none'; track.volume = 0; }
      this.error = null;
    }
    async toggle() {
      if (this.enabled) {
        this.enabled = false;
        this.forest.pause(); this.lake.pause(); return false;
      }
      try {
        await Promise.all([this.forest.play(), this.lake.play()]);
        this.enabled = true; return true;
      } catch (e) {
        this.error = e.message; this.enabled = false;
        this.forest.pause(); this.lake.pause(); return false;
      }
    }
    update(world, position, dt) {
      if (!this.enabled) return;
      const d = world.distanceToShore(position.x, position.z);
      const nearWater = Math.exp(-d / 100);
      const forestTarget = this.volume * (0.85 - nearWater * 0.5);
      const lakeTarget = this.volume * nearWater;
      const a = 1 - Math.exp(-dt * 2);
      this.forest.volume += (forestTarget - this.forest.volume) * a;
      this.lake.volume += (lakeTarget - this.lake.volume) * a;
    }
  };
})(window.RUBEZH);
