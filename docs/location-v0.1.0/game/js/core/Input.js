(function (R) {
  'use strict';
  R.Input = class Input {
    constructor(canvas) {
      this.keys = new Set();
      this.drag = false;
      this.dx = 0; this.dy = 0; this.wheel = 0;
      window.addEventListener('keydown', e => {
        if (e.target.matches('input,select,textarea')) return;
        this.keys.add(e.code);
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', e => this.keys.delete(e.code));
      window.addEventListener('blur', () => { this.keys.clear(); this.drag = false; });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointerdown', e => {
        this.drag = true;
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointerup', e => { this.drag = false; if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); });
      canvas.addEventListener('pointercancel', () => { this.drag = false; });
      canvas.addEventListener('pointermove', e => {
        if (this.drag) { this.dx += e.movementX; this.dy += e.movementY; }
      });
      canvas.addEventListener('wheel', e => { this.wheel += e.deltaY; e.preventDefault(); }, { passive: false });
    }
    down(key) { return this.keys.has(key); }
    consume() {
      const v = { dx: this.dx, dy: this.dy, wheel: this.wheel };
      this.dx = 0; this.dy = 0; this.wheel = 0;
      return v;
    }
  };
})(window.RUBEZH);
