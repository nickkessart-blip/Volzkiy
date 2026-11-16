(function (R) {
  'use strict';
  R.Engine = class Engine {
    constructor(canvas) {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.30;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xc5d1ce);
      this.scene.fog = new THREE.Fog(0xc5d1ce, 950, 4400);
      this.camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.35, 6500);
      this.sun = new THREE.DirectionalLight(0xffe9bf, 2.5);
      this.sun.position.set(-450, 650, 350);
      this.sunOffset = new THREE.Vector3(-450, 650, 350);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.camera.left = -160;
      this.sun.shadow.camera.right = 160;
      this.sun.shadow.camera.top = 160;
      this.sun.shadow.camera.bottom = -160;
      this.sun.shadow.camera.near = 10;
      this.sun.shadow.camera.far = 1500;
      this.sun.shadow.bias = -0.0012;
      this.sun.shadow.normalBias = 0.6;
      this.scene.add(this.sun, this.sun.target);
      this.sky = new THREE.HemisphereLight(0xd7e8ed, 0x6e7350, 1.8);
      this.scene.add(this.sky);
      this.low = true;
      this.quality = 'low';
      window.addEventListener('resize', () => {
        this.camera.aspect = innerWidth / innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(innerWidth, innerHeight);
      });
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        document.getElementById('fatal').hidden = false;
        document.getElementById('fatal-text').textContent = 'Видеодрайвер остановил 3D. Закройте другие вкладки и перезагрузите страницу. Можно открыть карту MAP_OVERVIEW.png из папки docs.';
      });
    }
    setQuality(value) {
      this.quality = value;
      this.low = value !== 'balanced';
      this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1 : 1.5));
      this.renderer.setSize(innerWidth, innerHeight);
      this.renderer.shadowMap.enabled = value !== 'minimum';
      this.scene.fog.near = this.low ? 950 : 1700;
      this.scene.fog.far = this.low ? 4400 : 5800;
    }
    setTime(t) {
      const a = (t - 6) / 12 * Math.PI;
      const s = Math.max(0.12, Math.sin(a));
      this.sunOffset.set(Math.cos(a) * 650, 120 + s * 700, 360);
      this.sun.intensity = 1.2 + s * 1.6;
      this.sky.intensity = 2.4 + s * 0.7;
      this.sun.color.set(t > 17 ? 0xffbb7b : 0xffe9bf);
    }
    render(focus) {
      this.sun.target.position.copy(focus);
      this.sun.position.copy(focus).add(this.sunOffset);
      this.renderer.render(this.scene, this.camera);
    }
  };
})(window.RUBEZH = window.RUBEZH || {});
