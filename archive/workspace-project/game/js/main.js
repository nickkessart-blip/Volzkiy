import * as THREE from 'three';
import { Engine } from './core/Engine.js';
import { Input } from './core/Input.js';
import { Player } from './entities/Player.js';
import { TPSController } from './core/TPSController.js';
import { Heightmap } from './world/Heightmap.js';
import { Sanatorium } from './world/Sanatorium.js';

class Game {
    constructor() {
        this.engine = new Engine();
        this.input = new Input();
        
        // 1. Создаем мир
        this.heightmap = new Heightmap(this.engine.scene);
        this.sanatorium = new Sanatorium(this.engine.scene, this.heightmap);
        
        // 2. Создаем игрока
        this.player = new Player(this.engine.scene);
        
        // 3. Настраиваем TPS камеру
        this.tpsController = new TPSController(this.engine.camera, this.player.mesh, this.engine.scene);

        this.clock = new THREE.Clock();
        this.debugElement = document.getElementById('debug-info');

        // Поставим игрока на землю (перед главным корпусом)
        const startY = this.heightmap.getHeight(-10, 20); 
        this.player.mesh.position.set(-10, startY, 20);

        this.init();
    }

    init() {
        window.addEventListener('resize', () => this.engine.onResize());
        this.animate();
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const delta = Math.min(this.clock.getDelta(), 0.1);

        this.player.update(delta, this.input, this.engine.camera, this.heightmap, this.sanatorium.colliders);
        this.tpsController.update(this.input, delta);
        this.engine.renderer.render(this.engine.scene, this.engine.camera);

        if (this.debugElement) {
            const pos = this.player.mesh.position;
            this.debugElement.innerText = `Позиция: X: ${pos.x.toFixed(2)}, Y: ${pos.y.toFixed(2)}, Z: ${pos.z.toFixed(2)}\n[ЛКМ] - Захватить мышь`;
        }
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new Game();
});