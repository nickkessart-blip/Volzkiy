(function (R) {
  'use strict';
  const $ = id => document.getElementById(id);
  R.AtlasUI = class AtlasUI {
    constructor(engine, world, controls, sound) {
      this.engine = engine; this.world = world; this.controls = controls; this.sound = sound;
      this.canvas = $('minimap'); this.ctx = this.canvas.getContext('2d');
      this.mapBackground = document.createElement('canvas'); this.mapBackground.width = 320; this.mapBackground.height = 260;
      this.buildMiniMap();
      const ids = ['osm-way-419716617', 'osm-way-355450338', 'osm-node-1771110604', 'osm-node-3611171018', 'osm-node-14178459345'];
      const subtitles = ['Санаторий · восточная часть', 'Берег · северная часть', 'Жилая застройка', 'Караульный бугор · 218 м в OSM', 'Пристань · западный берег'];
      this.places = ids.map(id => world.data.pois.find(p => p.id === id)).filter(Boolean);
      this.places.forEach((poi, index) => {
        const btn = document.createElement('button'); btn.className = 'place-btn';
        const num = document.createElement('span'); num.className = 'place-index'; num.textContent = String(index + 1).padStart(2, '0');
        const text = document.createElement('span'); const name = document.createElement('b'); name.textContent = poi.name;
        const sub = document.createElement('small'); sub.textContent = subtitles[index]; text.append(name, sub);
        const arrow = document.createElement('span'); arrow.className = 'place-arrow'; arrow.textContent = '↗';
        btn.append(num, text, arrow); $('places').append(btn);
        btn.addEventListener('click', () => this.selectPlace(index));
      });
      $('building-count').textContent = world.data.buildings.length;
      $('trees').addEventListener('change', e => world.setTrees(e.target.checked));
      $('evidence').addEventListener('change', e => world.evidence.visible = e.target.checked);
      $('quality').addEventListener('change', e => engine.setQuality(e.target.value));
      $('time').addEventListener('input', e => {
        const time = Number(e.target.value); engine.setTime(time);
        $('time-label').textContent = Math.floor(time) + ':' + String(Math.round(time % 1 * 60)).padStart(2, '0');
      });
      engine.setTime(16.5);
      $('home-btn').addEventListener('click', () => this.home());
      $('brand-home').addEventListener('click', e => { e.preventDefault(); this.home(); });
      $('sidebar-toggle').addEventListener('click', () => this.toggleSidebar());
      $('info-btn').addEventListener('click', () => $('info-modal').hidden = false);
      $('help-btn').addEventListener('click', () => $('help-modal').hidden = false);
      document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => $(btn.dataset.close).hidden = true));
      document.querySelectorAll('.modal-backdrop').forEach(el => el.addEventListener('click', e => { if (e.target === el && el.id !== 'fatal') el.hidden = true; }));
      $('sound-btn').addEventListener('click', async () => {
        const playing = await sound.toggle();
        $('sound-btn').textContent = playing ? 'Звук вкл.' : 'Звук выкл.';
        $('sound-btn').setAttribute('aria-pressed', String(playing));
        if (sound.error) $('sound-btn').title = 'Запись не загрузилась: ' + sound.error;
      });
      $('orbit-btn').addEventListener('click', () => {
        if (controls.mode === 'walk') controls.toggleWalk(); controls.tour = false; this.updateMode();
      });
      $('walk-btn').addEventListener('click', () => { controls.toggleWalk(); this.updateMode(); });
      $('tour-btn').addEventListener('click', () => {
        if (controls.mode === 'walk') controls.toggleWalk(); controls.tour = !controls.tour; this.updateMode();
      });
      $('export-btn').addEventListener('click', () => {
        const blob = new Blob([world.exportOBJ()], { type: 'text/plain' });
        const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'RUBEZH_TERRAIN_BUILDINGS.obj'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      this.canvas.addEventListener('click', e => {
        if(window.rubezh?.game?.active){window.rubezh.game.openPanel('map');return;}
        const b = this.canvas.getBoundingClientRect(); const p = this.fromMini((e.clientX - b.left) / b.width * 320, (e.clientY - b.top) / b.height * 260);
        controls.jump(p, 160); $('place-card').hidden = true; this.updateMode();
      });
      document.querySelectorAll('#touch-pad button').forEach(btn => {
        const stop = () => controls.touchMove.set(0, 0);
        btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); controls.touchMove.set(Number(btn.dataset.x), Number(btn.dataset.z)); });
        btn.addEventListener('pointerup', stop); btn.addEventListener('pointercancel', stop); btn.addEventListener('lostpointercapture', stop);
      });
      window.addEventListener('keydown', e => {
        if (e.target.matches('input,select,textarea')||window.rubezh?.game?.active) return;
        if (e.code === 'KeyM') this.toggleSidebar();
        if (e.code === 'Escape') { $('info-modal').hidden = true; $('help-modal').hidden = true; }
        if (/^Digit[1-5]$/.test(e.code)) this.selectPlace(Number(e.code.slice(-1)) - 1);
        if (e.code === 'Equal' || e.code === 'NumpadAdd') controls.targetDistance *= 0.85;
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') controls.targetDistance *= 1.15;
      });
      if (innerWidth <= 800) this.toggleSidebar(true);
      this.home();
    }
    home() {
      this.controls.home(); $('place-card').hidden = true;
      document.querySelectorAll('.place-btn').forEach(b => b.classList.remove('active'));
      this.updateMode();
    }
    toggleSidebar(force) {
      const hidden = force === undefined ? !$('sidebar').classList.contains('is-hidden') : force;
      $('sidebar').classList.toggle('is-hidden', hidden); document.body.classList.toggle('sidebar-hidden', hidden);
    }
    updateMode() {
      $('orbit-btn').classList.toggle('active', this.controls.mode === 'orbit' && !this.controls.tour);
      $('walk-btn').classList.toggle('active', this.controls.mode === 'walk');
      $('tour-btn').classList.toggle('active', this.controls.tour);
    }
    selectPlace(index) {
      const poi = this.places[index]; if (!poi) return;
      this.controls.jump(poi, index === 0 ? 220 : index === 3 ? 320 : 145);
      $('place-card').hidden = false; $('place-name').textContent = poi.name;
      $('place-type').textContent = poi.evidence === 'osm_mapped' ? 'ТОЧКА OSM' : 'КОНТУР OSM · СИЛУЭТ ПРИБЛИЖЁН';
      $('place-description').textContent = poi.description;
      $('place-coordinates').textContent = poi.lonlat[1].toFixed(6) + '° N · ' + poi.lonlat[0].toFixed(6) + '° E';
      document.querySelectorAll('.place-btn').forEach((b, i) => b.classList.toggle('active', i === index));
      this.updateMode();
    }
    toMini(x, z) {
      const ext = this.world.data.extent;
      return [(x - ext[0][0]) / (ext[1][0] - ext[0][0]) * 320, (z - ext[0][1]) / (ext[1][1] - ext[0][1]) * 260];
    }
    fromMini(x, z) {
      const ext = this.world.data.extent;
      return [THREE.MathUtils.lerp(ext[0][0], ext[1][0], x / 320), THREE.MathUtils.lerp(ext[0][1], ext[1][1], z / 260)];
    }
    buildMiniMap() {
      const c = this.mapBackground.getContext('2d');
      const img = c.createImageData(320, 260);
      for (let y = 0; y < 260; y++) for (let x = 0; x < 320; x++) {
        const p = this.fromMini(x, y), h = this.world.rawHeightAt(...p);
        const wet = this.world.isWater(...p), index = (y * 320 + x) * 4;
        const f = Math.min(1, h / 170);
        img.data[index] = wet ? 98 : 108 + f * 33;
        img.data[index + 1] = wet ? 137 : 128 + f * 13;
        img.data[index + 2] = wet ? 143 : 97 + f * 5;
        img.data[index + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      c.strokeStyle = '#ded5ad'; c.lineWidth = 0.8;
      for (const road of this.world.data.roads) {
        c.beginPath(); road.points.forEach((p, i) => { const q = this.toMini(...p); if (i) c.lineTo(...q); else c.moveTo(...q); }); c.stroke();
      }
      c.fillStyle = '#e5d9b8';
      for (const b of this.world.data.buildings) {
        c.beginPath(); b.polygon.forEach((p, i) => { const q = this.toMini(...p); if (i) c.lineTo(...q); else c.moveTo(...q); }); c.closePath(); c.fill();
      }
      this.miniBackgroundReady = true;
    }
    update(fps) {
      const focus = this.controls.interiors.context && this.controls.interiors.outdoor ? this.controls.interiors.outdoor.position : this.controls.focus;
      const origin = this.world.data.origin, scaleX = Math.PI * 6378137 / 180 * Math.cos(origin[1] * Math.PI / 180), scaleZ = Math.PI * 6378137 / 180;
      $('position-label').textContent = (origin[1] - focus.z / scaleZ).toFixed(5) + '° N · ' + (origin[0] + focus.x / scaleX).toFixed(5) + '° E';
      $('performance').textContent = Math.round(fps) + ' FPS · ' + this.engine.renderer.info.render.calls + ' вызовов';
      $('compass-arrow').style.transform = 'rotate(' + (this.controls.yaw * 180 / Math.PI) + 'deg)';
      const c = this.ctx; c.drawImage(this.mapBackground, 0, 0);
      const game=window.rubezh?.game;if(game?.active){for(const bag of game.corpses){if(bag.context!=='outdoor'||!game.state.containers[bag.id]?.slots.length)continue;const q=this.toMini(bag.position.x,bag.position.z);c.strokeStyle='#a95344';c.lineWidth=2;c.beginPath();c.moveTo(q[0]-3,q[1]-3);c.lineTo(q[0]+3,q[1]+3);c.moveTo(q[0]-3,q[1]+3);c.lineTo(q[0]+3,q[1]-3);c.stroke();}}
      const p = this.toMini(focus.x, focus.z);
      c.fillStyle = '#f2c581'; c.beginPath(); c.arc(p[0], p[1], 4, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#263c30'; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = '#f5e5ba'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] - Math.sin(this.controls.yaw) * 12, p[1] - Math.cos(this.controls.yaw) * 12); c.stroke();
    }
  };
})(window.RUBEZH);
