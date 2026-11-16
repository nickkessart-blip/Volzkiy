(function (R) {
  'use strict';
  R.SurveyController = class SurveyController {
    constructor(camera, input, world) {
      this.camera = camera; this.input = input; this.world = world;
      this.focus = new THREE.Vector3(0, 45, 0);
      this.targetFocus = this.focus.clone();
      this.yaw = 0.70; this.pitch = 0.68; this.distance = 1450;
      this.targetDistance = this.distance;
      this.mode = 'orbit';
      this.transition = true;
      this.touchMove = new THREE.Vector2();
      this.previous = null;
      this.tour = false;
      this.update(1 / 60);
    }
    jump(poi, distance = 180) {
      const p = poi.position || poi;
      this.targetFocus.set(p[0], this.world.heightAt(p[0], p[1]) + 8, p[1]);
      this.targetDistance = distance;
      this.pitch = 0.50;
      this.mode = 'orbit';
      this.transition = true;
      this.tour = false;
    }
    home() {
      this.targetFocus.set(-50, 45, -100);
      this.targetDistance = 1750;
      this.pitch = 0.76; this.yaw = 0.7;
      this.mode = 'orbit'; this.transition = true;
    }
    toggleWalk() {
      this.tour = false;
      if (this.mode === 'walk') { this.mode = 'orbit'; this.targetDistance = 90; this.pitch = 0.45; return; }
      this.previous = this.focus.clone();
      const pos = this.focus.clone();
      if (!this.world.walkable(pos.x, pos.z)) {
        const main = this.world.data.buildings.find(b => b.kind === 'main');
        pos.set(main.center[0] - 10, 0, main.center[1] + 50);
      }
      for (let i = 0; i < 30 && !this.world.walkable(pos.x, pos.z); i++) pos.z += 4;
      this.focus.set(pos.x, this.world.heightAt(pos.x, pos.z) + 1.75, pos.z);
      this.targetFocus.copy(this.focus);
      this.mode = 'walk'; this.pitch = 0.05;
    }
    update(dt) {
      const motion = this.input.consume();
      this.yaw -= motion.dx * 0.004;
      this.pitch = THREE.MathUtils.clamp(this.pitch + motion.dy * 0.003, this.mode === 'walk' ? -0.8 : 0.12, this.mode === 'walk' ? 0.8 : 1.48);
      if (this.tour && !this.input.drag) this.yaw += dt * 0.06;
      if (this.mode === 'orbit') this.targetDistance = THREE.MathUtils.clamp(this.targetDistance * Math.exp(motion.wheel * 0.001), 14, 3100);
      const ix = Number(this.input.down('KeyD') || this.input.down('ArrowRight')) - Number(this.input.down('KeyA') || this.input.down('ArrowLeft')) + this.touchMove.x;
      const iz = Number(this.input.down('KeyW') || this.input.down('ArrowUp')) - Number(this.input.down('KeyS') || this.input.down('ArrowDown')) + this.touchMove.y;
      if (ix || iz) {
        this.transition = false; this.tour = false;
        const speed = this.mode === 'walk' ? (this.input.down('ShiftLeft') ? 7 : 3.8) : Math.max(18, this.distance * 0.23) * (this.input.down('ShiftLeft') ? 2.5 : 1);
        const len = Math.max(1, Math.hypot(ix, iz));
        const dx = (Math.cos(this.yaw) * ix - Math.sin(this.yaw) * iz) / len * speed * dt;
        const dz = (-Math.sin(this.yaw) * ix - Math.cos(this.yaw) * iz) / len * speed * dt;
        if (this.mode === 'walk') {
          const h = this.world.heightAt(this.focus.x, this.focus.z);
          const can = (x, z) => this.world.walkable(x, z) && Math.abs(this.world.heightAt(x, z) - h) < Math.max(0.9, speed * dt * 1.1);
          if (can(this.focus.x + dx, this.focus.z)) this.focus.x += dx;
          if (can(this.focus.x, this.focus.z + dz)) this.focus.z += dz;
        } else {
          this.focus.x += dx; this.focus.z += dz;
        }
        this.targetFocus.copy(this.focus);
      }
      const extent = this.world.data.extent;
      this.targetFocus.x = THREE.MathUtils.clamp(this.targetFocus.x, extent[0][0], extent[1][0]);
      this.targetFocus.z = THREE.MathUtils.clamp(this.targetFocus.z, extent[0][1], extent[1][1]);
      if (this.mode === 'walk') {
        this.focus.y = THREE.MathUtils.lerp(this.focus.y, this.world.heightAt(this.focus.x, this.focus.z) + 1.75, 1 - Math.exp(-dt * 16));
        this.targetFocus.copy(this.focus);
        this.camera.position.copy(this.focus);
        this.camera.lookAt(this.focus.clone().add(new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch))));
      } else {
        this.focus.lerp(this.targetFocus, 1 - Math.exp(-dt * 4));
        this.focus.y = Math.max(this.focus.y, this.world.heightAt(this.focus.x, this.focus.z) + 3);
        this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, 1 - Math.exp(-dt * 5));
        const p = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.distance).add(this.focus);
        p.y = Math.max(p.y, this.world.heightAt(p.x, p.z) + 4);
        this.camera.position.copy(p); this.camera.lookAt(this.focus);
      }
    }
  };
})(window.RUBEZH);
