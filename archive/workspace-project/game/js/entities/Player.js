import * as THREE from 'three';
import { WeaponModels } from './Weapons.js';

export class Player {
    constructor(scene) {
        this.group = new THREE.Group();
        this.group.name = 'player_group';
        
        // Synty Style Материалы (flatShading = граненый low-poly)
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, flatShading: true });
        const uniformMat = new THREE.MeshStandardMaterial({ color: 0x4a5d23, flatShading: true });
        const armorMat = new THREE.MeshStandardMaterial({ color: 0x3a4a1a, flatShading: true });
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111, flatShading: true });
        const greyMat = new THREE.MeshStandardMaterial({ color: 0x666666, flatShading: true });

        // 1. ТАЗ
        this.hips = new THREE.Group();
        this.hips.position.y = 1.0;
        this.group.add(this.hips);

        // 2. ТОРС (С наклоном вперед)
        this.torso = new THREE.Group();
        this.torso.rotation.x = 0.1; // Боевой наклон
        this.hips.add(this.torso);

        const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.6, 8), uniformMat);
        chest.position.y = 0.3;
        this.torso.add(chest);

        const vest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.35), armorMat);
        vest.position.y = 0.35;
        this.torso.add(vest);

        // Голова
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 6), skinMat);
        neck.position.y = 0.65;
        this.torso.add(neck);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), skinMat);
        head.position.y = 0.8;
        this.torso.add(head);

        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4, 0, Math.PI*2, 0, Math.PI/2), uniformMat);
        helmet.position.y = 0.85;
        this.torso.add(helmet);

        // 3. ПРАВАЯ РУКА (С локтем)
        this.rightShoulder = new THREE.Group();
        this.rightShoulder.position.set(0.28, 0.55, 0); 
        this.torso.add(this.rightShoulder);

        const rUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.3, 5), uniformMat);
        rUpperArm.position.y = -0.15;
        this.rightShoulder.add(rUpperArm);

        this.rightElbow = new THREE.Group();
        this.rightElbow.position.y = -0.3;
        this.rightShoulder.add(this.rightElbow);

        const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.3, 5), uniformMat);
        rForearm.rotation.x = Math.PI / 2;
        rForearm.position.set(0, 0, 0.15);
        this.rightElbow.add(rForearm);

        this.weaponSocket = new THREE.Group();
        this.weaponSocket.position.set(0, 0, 0.3);
        this.rightElbow.add(this.weaponSocket);

        // 4. ЛЕВАЯ РУКА (Поддерживающая)
        this.leftShoulder = new THREE.Group();
        this.leftShoulder.position.set(-0.28, 0.55, 0);
        this.torso.add(this.leftShoulder);

        const lUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.3, 5), uniformMat);
        lUpperArm.position.y = -0.15;
        this.leftShoulder.add(lUpperArm);

        this.leftElbow = new THREE.Group();
        this.leftElbow.position.y = -0.3;
        this.leftShoulder.add(this.leftElbow);

        const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.3, 5), uniformMat);
        lForearm.rotation.x = Math.PI / 2;
        lForearm.position.set(0, 0, 0.15);
        this.leftElbow.add(lForearm);

        // 5. НОГИ (С коленями)
        this.rightHip = new THREE.Group();
        this.rightHip.position.set(0.12, 0, 0);
        this.hips.add(this.rightHip);

        const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.4, 6), blackMat);
        rThigh.position.y = -0.2;
        this.rightHip.add(rThigh);

        this.rightKnee = new THREE.Group();
        this.rightKnee.position.y = -0.4;
        this.rightHip.add(this.rightKnee);

        const rCalf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.4, 6), blackMat);
        rCalf.position.y = -0.2;
        this.rightKnee.add(rCalf);

        const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.2), blackMat);
        rBoot.position.set(0, -0.4, 0.05);
        this.rightKnee.add(rBoot);

        this.leftHip = new THREE.Group();
        this.leftHip.position.set(-0.12, 0, 0);
        this.hips.add(this.leftHip);

        const lThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.4, 6), blackMat);
        lThigh.position.y = -0.2;
        this.leftHip.add(lThigh);

        this.leftKnee = new THREE.Group();
        this.leftKnee.position.y = -0.4;
        this.leftHip.add(this.leftKnee);

        const lCalf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.4, 6), blackMat);
        lCalf.position.y = -0.2;
        this.leftKnee.add(lCalf);

        const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.2), blackMat);
        lBoot.position.set(0, -0.4, 0.05);
        this.leftKnee.add(lBoot);

        // 6. БАЗОВАЯ СТОЙКА (Idle)
        // Руки держат оружие
        this.rightShoulder.rotation.x = 0.2;
        this.rightShoulder.rotation.z = 0.1;
        this.rightElbow.rotation.x = -1.3; // Сгиб локтя вверх

        this.leftShoulder.rotation.x = 0.4;
        this.leftShoulder.rotation.z = -0.2;
        this.leftElbow.rotation.x = -1.5; 

        // Легкий присед
        this.rightHip.rotation.x = 0.1;
        this.rightKnee.rotation.x = -0.2;
        this.leftHip.rotation.x = -0.1;
        this.leftKnee.rotation.x = -0.2;

        this.mesh = this.group;
        scene.add(this.mesh);

        this.speed = 5.0;
        this.radius = 0.4;
        this.height = 1.8;
        this.walkCycle = 0;

        // Экипировка
        this.equipWeapon('ak47');
    }

    equipWeapon(type) {
        while(this.weaponSocket.children.length > 0){ 
            this.weaponSocket.remove(this.weaponSocket.children[0]); 
        }
        if (type === 'ak47') {
            const weapon = WeaponModels.createAK47();
            // Поворачиваем оружие так, чтобы ствол смотрел ВПЕРЕД (ось -Z)
            weapon.rotation.y = -Math.PI / 2; 
            this.weaponSocket.add(weapon);
        }
    }

    update(delta, input, camera, heightmap, colliders) {
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        forward.y = 0; forward.normalize();
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        right.y = 0; right.normalize();

        let moveDirection = new THREE.Vector3(0, 0, 0);

        if (input.isDown('KeyW')) moveDirection.add(forward);
        if (input.isDown('KeyS')) moveDirection.sub(forward);
        if (input.isDown('KeyD')) moveDirection.add(right);
        if (input.isDown('KeyA')) moveDirection.sub(right);

        if (moveDirection.lengthSq() > 0) {
            moveDirection.normalize();
            const oldPos = this.mesh.position.clone();
            this.mesh.position.addScaledVector(moveDirection, this.speed * delta);

            // Коллизии
            if (colliders && colliders.length > 0) {
                const playerBox = new THREE.Box3().setFromCenterAndSize(
                    new THREE.Vector3(this.mesh.position.x, this.mesh.position.y + this.height / 2, this.mesh.position.z),
                    new THREE.Vector3(this.radius * 2, this.height, this.radius * 2)
                );
                for (let c of colliders) {
                    if (playerBox.intersectsBox(c)) { this.mesh.position.copy(oldPos); break; }
                }
            }

            if (heightmap) this.mesh.position.y = heightmap.getHeight(this.mesh.position.x, this.mesh.position.z);

            // Поворот
            const targetAngle = Math.atan2(moveDirection.x, moveDirection.z);
            const currentAngle = this.mesh.rotation.y;
            let diff = targetAngle - currentAngle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            this.mesh.rotation.y += diff * 12 * delta;

            // Анимация ходьбы
            this.walkCycle += delta * 10; 
            const swing = Math.sin(this.walkCycle);
            
            // Ноги
            this.rightHip.rotation.x = 0.1 + swing * 0.6;
            this.rightKnee.rotation.x = -0.2 - Math.max(0, -swing) * 0.8; 

            this.leftHip.rotation.x = -0.1 - swing * 0.6;
            this.leftKnee.rotation.x = -0.2 - Math.max(0, swing) * 0.8;

            // Руки (микро-покачивание)
            this.rightShoulder.rotation.x = 0.2 + Math.sin(this.walkCycle) * 0.05;
            this.leftShoulder.rotation.x = 0.4 - Math.sin(this.walkCycle) * 0.05;
            
            // Покачивание корпуса
            this.torso.rotation.y = swing * 0.1;
        } else {
            // Idle (Плавный возврат)
            this.walkCycle = 0;
            this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0.1, 10 * delta);
            this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, -0.2, 10 * delta);
            this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -0.1, 10 * delta);
            this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, -0.2, 10 * delta);
            this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, 0, 10 * delta);
            this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.1, 10 * delta);
        }
    }
}