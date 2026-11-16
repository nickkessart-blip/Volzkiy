import * as THREE from 'three';

export class TPSController {
    constructor(camera, targetMesh, scene) {
        this.camera = camera;
        this.target = targetMesh;
        this.scene = scene;
        
        // Настройки Over-the-Shoulder
        this.distance = 4.0;          
        this.shoulderOffset = 0.6;    
        this.heightOffset = 1.5;      
        
        this.yaw = 0;
        this.pitch = -0.1;            
        this.sensitivity = 0.0022;

        this.isPointerLocked = false;
        
        this.positionDamping = 15.0;
        this.collisionDamping = 10.0;
        this.currentDistance = this.distance;

        this.raycaster = new THREE.Raycaster();
        this.setupMouse();
    }

    setupMouse() {
        const canvas = document.querySelector('canvas');
        canvas.addEventListener('click', () => {
            canvas.requestPointerLock = canvas.requestPointerLock || canvas.mozRequestPointerLock;
            canvas.requestPointerLock();
        });

        document.addEventListener('pointerlockchange', () => {
            this.isPointerLocked = document.pointerLockElement === canvas;
        });

        document.addEventListener('mousemove', (e) => {
            if (this.isPointerLocked) {
                this.yaw -= e.movementX * this.sensitivity;
                this.pitch -= e.movementY * this.sensitivity;
                const maxPitch = Math.PI / 2 - 0.1;
                const minPitch = -Math.PI / 3;
                this.pitch = Math.max(minPitch, Math.min(maxPitch, this.pitch));
            }
        });
    }

    update(input, delta) {
        if (!delta) return;

        // Точка фокуса (голова + смещение в плечо)
        const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, this.yaw, 0));
        const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, this.yaw, 0));

        const focusPos = new THREE.Vector3().copy(this.target.position);
        focusPos.y += this.heightOffset;
        focusPos.addScaledVector(right, this.shoulderOffset);

        // Идеальная позиция камеры
        const cameraOffset = new THREE.Vector3(0, 0, this.distance);
        cameraOffset.applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
        const idealPosition = new THREE.Vector3().copy(focusPos).add(cameraOffset);

        // SpringArm (Коллизия)
        const rayDir = new THREE.Vector3().copy(idealPosition).sub(focusPos).normalize();
        this.raycaster.set(focusPos, rayDir);
        
        // ИСКЛЮЧАЕМ ИГРОКА ИЗ ПРОВЕРКИ
        const collidableObjects = this.scene.children.filter(c => c !== this.target && c.name !== 'player_group');
        
        // Проверяем только меши (не группы) для точности
        const meshes = [];
        collidableObjects.forEach(obj => {
            obj.traverse(child => {
                if (child.isMesh) meshes.push(child);
            });
        });

        const intersects = this.raycaster.intersectObjects(meshes);
        
        let targetDistance = this.distance;
        if (intersects.length > 0) {
            // Берем ближайшее препятствие
            targetDistance = Math.max(0.5, intersects[0].distance - 0.3); 
        }

        // Плавное изменение дистанции
        const expDamp = 1 - Math.exp(-this.collisionDamping * delta);
        this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, targetDistance, expDamp);

        // Финальная позиция
        const finalOffset = cameraOffset.clone().normalize().multiplyScalar(this.currentDistance);
        const finalPosition = new THREE.Vector3().copy(focusPos).add(finalOffset);

        // Плавное движение камеры
        const posDamp = 1 - Math.exp(-this.positionDamping * delta);
        this.camera.position.lerp(finalPosition, posDamp);

        // Камера смотрит на фокус
        this.camera.lookAt(focusPos);
    }
}