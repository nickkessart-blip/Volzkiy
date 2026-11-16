import * as THREE from 'three';

export class WeaponModels {
    static createAK47() {
        const group = new THREE.Group();
        const metalMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8, flatShading: true });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.9, flatShading: true });
        const blackMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9, flatShading: true });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x2244aa, roughness: 0.1, metalness: 0.9 });

        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.6), metalMat);
        receiver.position.set(0, 0, 0);
        group.add(receiver);

        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), metalMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.04, -0.55);
        group.add(barrel);

        const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 8), blackMat);
        suppressor.rotation.x = Math.PI / 2;
        suppressor.position.set(0, 0.04, -0.8);
        group.add(suppressor);

        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.3), woodMat);
        stock.position.set(0, -0.02, 0.4);
        group.add(stock);

        const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.3), woodMat);
        handguard.position.set(0, 0.02, -0.4);
        group.add(handguard);

        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.1), blackMat);
        mag.position.set(0, -0.15, -0.1);
        mag.rotation.x = 0.2;
        group.add(mag);

        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.06), blackMat);
        grip.position.set(0, -0.1, 0.15);
        grip.rotation.x = -0.2;
        group.add(grip);

        const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.1), metalMat);
        scopeBase.position.set(0, 0.1, 0);
        group.add(scopeBase);

        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8), blackMat);
        scope.rotation.x = Math.PI / 2;
        scope.position.set(0, 0.12, 0);
        group.add(scope);

        return group;
    }
}