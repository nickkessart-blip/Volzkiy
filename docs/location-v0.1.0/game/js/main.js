(function () {
  'use strict';
  window.addEventListener('load', () => setTimeout(start, 50));
  function start() {
    try {
      if (!window.THREE || !window.RUBEZH_MAP) throw new Error('Файлы игры не найдены. Распакуйте архив целиком, затем откройте game/index.html.');
      const R = window.RUBEZH;
      const engine = new R.Engine(document.getElementById('scene'));
      const input = new R.Input(engine.renderer.domElement);
      const world = new R.LocationWorld(window.RUBEZH_MAP, engine.scene);
      const controls = new R.SurveyController(engine.camera, input, world);
      const sound = new R.AudioManager();
      const ui = new R.AtlasUI(engine, world, controls, sound);
      window.rubezh = { engine, input, world, controls, sound, ui, ready: true };
      let then = performance.now(), fpsTime = then, frames = 0, fps = 60, lastUI = 0;
      let paused = false;
      document.addEventListener('visibilitychange', () => {
        paused = document.hidden; then = performance.now();
        if (paused) { sound.forest.pause(); sound.lake.pause(); }
        else if (sound.enabled) { sound.forest.play().catch(() => {}); sound.lake.play().catch(() => {}); }
      });
      const render = now => {
        requestAnimationFrame(render);
        if (paused) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - then) / 1000)); then = now;
        controls.update(dt); sound.update(world, controls.focus, dt); engine.render(controls.focus);
        frames++;
        if (now - fpsTime > 700) { fps = frames * 1000 / (now - fpsTime); frames = 0; fpsTime = now; }
        if (now - lastUI > 100) { ui.update(fps); lastUI = now; }
      };
      requestAnimationFrame(render);
      const loader = document.getElementById('loader'); loader.style.opacity = 0; setTimeout(() => loader.hidden = true, 550);
    } catch (error) {
      document.getElementById('loader').hidden = true;
      document.getElementById('fatal').hidden = false;
      document.getElementById('fatal-text').textContent = error.message;
      console.error(error);
    }
  }
})();
