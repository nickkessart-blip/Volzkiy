import * as THREE from 'three';

export class Heightmap {
    constructor(scene) {
        // Создаем плоскость с высокой детализацией
        const size = 200;
        const segments = 128;
        const geo = new THREE.PlaneGeometry(size, size, segments, segments);
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position;
        
        // Добавляем цвета вершин (трава, песок, грязь)
        const colors = [];
        const colorGrass = new THREE.Color(0x3d5a24);
        const colorDirt = new THREE.Color(0x5a4a24);
        const colorSand = new THREE.Color(0x9e8e6e);

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);

            let y = 0;

            // Склон к Волге (справа, где X > 40)
            if (x > 40) {
                // Плавный спуск
                y = (x - 40) * -0.4; 
            } else if (x > 20) {
                // Берег
                y = Math.sin(x * 0.1) * 0.5;
            } else {
                // Холмы на территории санатория (шум)
                y = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 3.0;
                // Возвышенность под главным корпусом
                y += Math.max(0, 5 - Math.sqrt(x*x + z*z) * 0.05);
            }

            pos.setY(i, y);

            // Раскраска
            let color = colorGrass.clone();
            if (y < -5) {
                color = colorSand.clone(); // Песок у воды
            } else if (y > 4) {
                color = colorDirt.clone(); // Грязь на холмах
            }
            
            // Добавляем немного случайности для реализма
            color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.1);
            colors.push(color.r, color.g, color.b);
        }

        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({ 
            vertexColors: true,
            flatShading: true,
            roughness: 1.0
        });

        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.receiveShadow = true;
        scene.add(this.mesh);

        // Вода (Волга)
        const waterGeo = new THREE.PlaneGeometry(200, 200);
        waterGeo.rotateX(-Math.PI / 2);
        const waterMat = new THREE.MeshStandardMaterial({ 
            color: 0x1e3a5f, 
            transparent: true, 
            opacity: 0.8,
            roughness: 0.1,
            metalness: 0.3
        });
        const water = new THREE.Mesh(waterGeo, waterMat);
        water.position.set(80, -15, 0);
        scene.add(water);

        this.raycaster = new THREE.Raycaster();
        this.down = new THREE.Vector3(0, -1, 0);
    }

    getHeight(x, z) {
        this.raycaster.set(new THREE.Vector3(x, 50, z), this.down);
        const intersects = this.raycaster.intersectObject(this.mesh);
        if (intersects.length > 0) {
            return intersects[0].point.y;
        }
        return 0;
    }
}