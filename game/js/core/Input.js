(function (R) {
  'use strict';
  R.Input = class Input {
    constructor(canvas) {
      this.keys = new Set(); this.pressed = new Set();
      this.drag = false; this.mouseLeft=false; this.mouseRight=false; this.combatMode=false;
      this.dx = 0; this.dy = 0; this.wheel = 0;
      window.addEventListener('keydown', e => {
        if (e.target.matches('input,select,textarea')) return;
        if (!this.keys.has(e.code)) this.pressed.add(e.code);
        this.keys.add(e.code);
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', e => this.keys.delete(e.code));
      window.addEventListener('blur', () => { this.keys.clear(); this.pressed.clear(); this.drag = false; this.mouseLeft=false; this.mouseRight=false; });
      canvas.addEventListener('mousedown',e=>{if(e.button===0)this.mouseLeft=true;if(e.button===2)this.mouseRight=true;});
      window.addEventListener('mouseup',e=>{if(e.button===0)this.mouseLeft=false;if(e.button===2)this.mouseRight=false;this.drag=this.mouseRight;});
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointerdown', e => {
        if(e.pointerType==='mouse'){if(e.button===0)this.mouseLeft=true;if(e.button===2)this.mouseRight=true;}this.drag = !this.combatMode||e.button===2||e.pointerType==='touch';
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointerup', e => { if(e.button===0)this.mouseLeft=false;if(e.button===2)this.mouseRight=false;this.drag=this.mouseRight; if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); });
      canvas.addEventListener('pointercancel', () => { this.drag = false;this.mouseLeft=false;this.mouseRight=false; });
      canvas.addEventListener('pointermove', e => {
        if (this.drag || (this.combatMode && e.pointerType==='mouse')) { this.dx += e.movementX; this.dy += e.movementY; }
      });
      canvas.addEventListener('wheel', e => { this.wheel += e.deltaY; e.preventDefault(); }, { passive: false });
    }
    down(key) { return this.keys.has(key); }
    take(key) { const value = this.pressed.has(key); this.pressed.delete(key); return value; }
    consume() {
      const v = { dx: this.dx, dy: this.dy, wheel: this.wheel };
      this.dx = 0; this.dy = 0; this.wheel = 0;
      return v;
    }
  };
})(window.RUBEZH);
