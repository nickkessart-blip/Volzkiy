import * as THREE from 'three';

export class Sanatorium {
    constructor(scene, heightmap) {
        this.group = new THREE.Group();
        this.group.name = 'sanatorium_group';
        this.colliders = [];

        // Synty / Decayed Материалы (flatShading)
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xd0d0d0, flatShading: true, roughness: 0.9 });
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x336699, flatShading: true, roughness: 0.8 });
        const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x050505, flatShading: true }); // Черные проемы
        const greyMat = new THREE.MeshStandardMaterial({ color: 0x777777, flatShading: true });
        const rustMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, flatShading: true });
        const redMat = new THREE.MeshStandardMaterial({ color: 0x882222, flatShading: true });

        // 1. ГЛАВНЫЙ КОРПУС
        const mainX = -10, mainZ = 0;
        const mainY = heightmap.getHeight(mainX, mainZ);

        // Цоколь
        const baseW = 38, baseH = 4, baseD = 14;
        const base = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), greyMat);
        base.position.set(mainX, mainY + baseH / 2, mainZ);
        this.group.add(base);
        this.colliders.push(new THREE.Box3().setFromObject(base));

        // Основной блок (7 этажей)
        const mainW = 36, mainH = 21, mainD = 12;
        const mainBody = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), whiteMat);
        mainBody.position.set(mainX, mainY + baseH + mainH / 2, mainZ);
        this.group.add(mainBody);
        this.colliders.push(new THREE.Box3().setFromObject(mainBody));

        // Синяя центральная вставка
        const centerBlock = new THREE.Mesh(new THREE.BoxGeometry(8, mainH, 0.5), blueMat);
        centerBlock.position.set(mainX, mainY + baseH + mainH / 2, mainZ + mainD / 2 + 0.1);
        this.group.add(centerBlock);

        // Окна (черные проемы - сетка)
        const wRows = 7, wCols = 10;
        const stepX = mainW / wCols, stepY = mainH / wRows;
        for (let r = 0; r < wRows; r++) {
            for (let c = 0; c < wCols; c++) {
                if (c >= 4 && c <= 5) continue; // Пропуск под синий блок
                // Рандомно делаем выбитые окна (разный размер)
                const isBroken = Math.random() > 0.7;
                const winH = isBroken ? stepY * 0.8 : stepY * 0.5;
                const win = new THREE.Mesh(new THREE.BoxGeometry(stepX * 0.6, winH, 0.2), darkGlassMat);
                win.position.set(
                    mainX - mainW/2 + stepX/2 + c * stepX,
                    mainY + baseH + stepY/2 + r * stepY,
                    mainZ + mainD / 2 + 0.05
                );
                this.group.add(win);
            }
        }

        // Крыша с вентиляцией (разрушенная)
        const roof = new THREE.Mesh(new THREE.BoxGeometry(mainW + 1, 0.5, mainD + 1), greyMat);
        roof.position.set(mainX, mainY + baseH + mainH + 0.25, mainZ);
        this.group.add(roof);

        for (let x = -12; x <= 12; x += 8) {
            const vent = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 2), rustMat);
            vent.position.set(mainX + x, mainY + baseH + mainH + 1.25, mainZ + (Math.random() - 0.5) * 5);
            this.group.add(vent);
        }

        // 2. РОТОНДА
        const rotX = -35, rotZ = -15;
        const rotY = heightmap.getHeight(rotX, rotZ);

        const terrace = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9, 0.5, 16), greyMat);
        terrace.position.set(rotX, rotY + 0.25, rotZ);
        this.group.add(terrace);

        const rotBody = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 7, 16), whiteMat);
        rotBody.position.set(rotX, rotY + 3.5 + 0.5, rotZ);
        this.group.add(rotBody);
        this.colliders.push(new THREE.Box3().setFromObject(rotBody));

        // Окна ротонды (черные)
        for (let i = 0; i < 16; i++) {
            const angle = (i / 16) * Math.PI * 2;
            const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4, 0.2), darkGlassMat);
            win.position.set(rotX + Math.cos(angle) * 6.05, rotY + 3.5, rotZ + Math.sin(angle) * 6.05);
            win.rotation.y = -angle;
            this.group.add(win);
        }

        // Колонны
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 7, 6), whiteMat);
            col.position.set(rotX + Math.cos(angle) * 6.5, rotY + 3.5, rotZ + Math.sin(angle) * 6.5);
            this.group.add(col);
        }

        // Купол (разрушенный, ржавый)
        const dome = new THREE.Mesh(new THREE.SphereGeometry(6.5, 16, 8, 0, Math.PI*2, 0, Math.PI/2), rustMat);
        dome.position.set(rotX, rotY + 7.5, rotZ);
        this.group.add(dome);

        // 3. СТОЛОВАЯ
        const cantX = 25, cantZ = -10;
        const cantY = heightmap.getHeight(cantX, cantZ);

        const cantBody = new THREE.Mesh(new THREE.BoxGeometry(20, 5, 15), whiteMat);
        cantBody.position.set(cantX, cantY + 2.5, cantZ);
        this.group.add(cantBody);
        this.colliders.push(new THREE.Box3().setFromObject(cantBody));

        const cantRoof = new THREE.Mesh(new THREE.BoxGeometry(21, 0.5, 16), darkGlassMat);
        cantRoof.position.set(cantX, cantY + 5.25, cantZ);
        this.group.add(cantRoof);

        // Красная полоса
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(20, 1, 0.2), redMat);
        stripe.position.set(cantX, cantY + 3.5, cantZ + 7.6);
        this.group.add(stripe);

        // Окна столовой
        for (let i = -1; i <= 1; i++) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 0.2), darkGlassMat);
            win.position.set(cantX + i * 6, cantY + 2, cantZ + 7.6);
            this.group.add(win);
        }

        // 4. ДЕКОР (Мусор, обломки)
        for (let i = 0; i < 20; i++) {
            const rubX = mainX + (Math.random() - 0.5) * 50;
            const rubZ = mainZ + (Math.random() - 0.5) * 50;
            const rubY = heightmap.getHeight(rubX, rubZ);
            
            const rubSize = Math.random() * 0.5 + 0.2;
            const rubble = new THREE.Mesh(new THREE.BoxGeometry(rubSize, rubSize, rubSize), greyMat);
            rubble.position.set(rubX, rubY + rubSize/2, rubZ);
            rubble.rotation.set(Math.random(), Math.random(), Math.random());
            this.group.add(rubble);
        }

        scene.add(this.group);
    }
}