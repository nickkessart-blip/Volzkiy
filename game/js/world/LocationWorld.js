(function (R) {
  'use strict';
  const color = v => new THREE.Color(v);
  const textureCache = {};
  function materialTexture(name, repeat = 1) {
    if (textureCache[name]) return textureCache[name];
    if (!window.RUBEZH_TEXTURES || !window.RUBEZH_TEXTURES[name]) return null;
    const t = new THREE.Texture();
    const image = new Image();
    image.onload = () => { t.image = image; t.needsUpdate = true; };
    image.src = window.RUBEZH_TEXTURES[name];
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 1; textureCache[name] = t; return t;
  }
  R.inside = function inside(x, z, ring) {
    let result = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
    }
    return result;
  };
  R.segmentDistance = function segmentDistance(x, z, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
  };
  R.Bucket = class Bucket {
    constructor() { this.positions = []; this.colors = []; }
    tri(a, b, c, shade) {
      this.positions.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) this.colors.push(shade.r, shade.g, shade.b);
    }
    quad(a, b, c, d, shade) { this.tri(a, b, c, shade); this.tri(a, c, d, shade); }
    prism(points, base, height, wall, roof = wall) {
      const contour = points.map(p => new THREE.Vector2(p[0], p[1]));
      const triangles = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const t of triangles) {
        const a = points[t[0]], b = points[t[1]], c = points[t[2]];
        this.tri([a[0], base + height, a[1]], [c[0], base + height, c[1]], [b[0], base + height, b[1]], roof);
      }
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        this.quad([a[0], base, a[1]], [b[0], base, b[1]], [b[0], base + height, b[1]], [a[0], base + height, a[1]], wall);
      }
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
      g.computeVertexNormals();
      const uv = [], normals = g.getAttribute('normal');
      for (let i = 0; i < this.positions.length / 3; i++) {
        const x = this.positions[i * 3], y = this.positions[i * 3 + 1], z = this.positions[i * 3 + 2];
        if (Math.abs(normals.getY(i)) > 0.7) uv.push(x / 3, z / 3);
        else if (Math.abs(normals.getX(i)) > Math.abs(normals.getZ(i))) uv.push(z / 3, y / 3);
        else uv.push(x / 3, y / 3);
      }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeBoundingSphere(); return g;
    }
    mesh(name, side = THREE.DoubleSide) {
      const mesh = new THREE.Mesh(this.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side, flatShading: true }));
      mesh.name = name; mesh.receiveShadow = true; return mesh;
    }
  };
  R.LocationWorld = class LocationWorld {
    constructor(data, scene) {
      this.data = data; this.scene = scene;
      this.root = new THREE.Group(); this.root.name = 'Volzhsky_Utes_WGS84'; scene.add(this.root);
      this.buildingBounds = [];
      this.baseHeights = new Map();
      this.treeMeshes = [];
      this.buildTerrain(); this.buildWater(); this.buildRoads();
      this.buildBuildings(); this.buildForest(); this.buildProps();
      this.buildEvidence();
    }
    rawHeightAt(x, z) {
      const d = this.data.terrain;
      const gx = THREE.MathUtils.clamp((x - d.origin[0]) / d.stepX, 0, d.width - 1.001);
      const gz = THREE.MathUtils.clamp((z - d.origin[1]) / d.stepZ, 0, d.height - 1.001);
      const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      const a = d.samples[iz * d.width + ix], b = d.samples[iz * d.width + ix + 1];
      const c = d.samples[(iz + 1) * d.width + ix], e = d.samples[(iz + 1) * d.width + ix + 1];
      const h = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : e + (c - e) * (1 - fx) + (b - e) * (1 - fz);
      return h - d.verticalOffset;
    }
    isWater(x, z) {
      const w = this.data.reservoir;
      const ext = this.data.extent;
      const px = THREE.MathUtils.clamp(x, ext[0][0] + 0.05, ext[1][0] - 0.05);
      const pz = THREE.MathUtils.clamp(z, ext[0][1] + 0.05, ext[1][1] - 0.05);
      return R.inside(px, pz, w.polygon) && !(w.westernBank.length > 2 && R.inside(px, pz, w.westernBank));
    }
    distanceToShore(x, z) {
      let distance = Infinity;
      const shore = this.data.reservoir.shoreline;
      for (let i = 1; i < shore.length; i++) distance = Math.min(distance, R.segmentDistance(x, z, shore[i - 1], shore[i]));
      return distance;
    }
    heightAt(x, z) {
      const h = this.rawHeightAt(x, z);
      if (this.isWater(x, z)) return -2.5;
      // DEM does not resolve the narrow bank. A 22m blend joins mapped shore to its reference level.
      const d = this.distanceToShore(x, z);
      return THREE.MathUtils.lerp(0.45, Math.max(0.5, h), THREE.MathUtils.smoothstep(d, 0, 22));
    }
    walkHeightAt(x,z){
      let h=this.heightAt(x,z);
      for(const s of this.entrySteps||[]){const dx=x-s.x,dz=z-s.z,u=dx*s.t[0]+dz*s.t[1],v=dx*s.n[0]+dz*s.n[1];if(Math.abs(u)<=s.half&&v>=.05&&v<=s.depth)h=Math.max(h,s.top);}
      return h;
    }
    walkable(x, z) {
      const ext = this.data.extent;
      if (x < ext[0][0] + 2 || x > ext[1][0] - 2 || z < ext[0][1] + 2 || z > ext[1][1] - 2 || this.isWater(x, z)) return false;
      if(this.vegetation&&this.vegetation.blockedAt(x,z))return false;if(this.survivalBlocker&&this.survivalBlocker(x,z))return false;
      for (const b of this.buildingBounds) {
        if (x >= b.minX - 0.55 && x <= b.maxX + 0.55 && z >= b.minZ - 0.55 && z <= b.maxZ + 0.55) {
          if (R.inside(x, z, b.polygon)) return false;
          for (let i = 0; i < b.polygon.length; i++) if (R.segmentDistance(x, z, b.polygon[i], b.polygon[(i + 1) % b.polygon.length]) < 0.55) return false;
        }
      }
      return true;
    }
    buildTerrain() {
      const d = this.data.terrain;
      const positions = [], colors = [], indices = [];
      const grass = color(0x72816a), high = color(0x899079), bank = color(0xb6aa83), woods = color(0x626f59);
      for (let r = 0; r < d.height; r++) for (let c = 0; c < d.width; c++) {
        const x = d.origin[0] + c * d.stepX, z = d.origin[1] + r * d.stepZ;
        const h = this.heightAt(x, z);
        positions.push(x, h, z);
        let shade = grass.clone().lerp(high, THREE.MathUtils.smoothstep(h, 70, 170));
        if (this.distanceToShore(x, z) < 22) shade.lerp(bank, 0.8);
        else if (this.data.forests.some(f => R.inside(x, z, f.polygon))) shade.lerp(woods, 0.5);
        const n = (Math.sin(x * 0.024 + z * 0.008) * Math.cos(z * 0.018) + 1) * 0.026;
        shade.multiplyScalar(0.94 + n); colors.push(shade.r, shade.g, shade.b);
      }
      for (let r = 0; r < d.height - 1; r++) for (let c = 0; c < d.width - 1; c++) {
        const i = r * d.width + c;
        indices.push(i, i + d.width, i + 1, i + 1, i + d.width, i + d.width + 1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(indices);
      this.terrain = new THREE.Mesh(g.toNonIndexed(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      this.terrain.geometry.computeVertexNormals(); this.terrain.name = 'DEM_terrain_coast_blend'; this.terrain.receiveShadow = true;
      const uv = [];
      const pos = this.terrain.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i) / 8, pos.getZ(i) / 8);
      this.terrain.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      this.terrain.material.map = materialTexture('grass');
      this.root.add(this.terrain);
    }
    buildWater() {
      const g = new THREE.PlaneGeometry(14500, 14500, 1, 1); g.rotateX(-Math.PI / 2);
      this.water = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x6a8c8f, shininess: 55, specular: 0xa6c1bc, transparent: false }));
      this.water.position.y = -0.05; this.water.name = 'Reservoir_reference_level_53m'; this.root.add(this.water);
      const waves = new R.Bucket();
      const shore = this.data.reservoir.shoreline;
      for (let i = 1; i < shore.length; i++) {
        const a = shore[i - 1], b = shore[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 0.01 || len > 350) continue;
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
        let sign = this.isWater((a[0] + b[0]) / 2 + nx * 3, (a[1] + b[1]) / 2 + nz * 3) ? 1 : -1;
        waves.quad([a[0], 0.09, a[1]], [b[0], 0.09, b[1]], [b[0] + nx * sign * 2.5, 0.09, b[1] + nz * sign * 2.5], [a[0] + nx * sign * 2.5, 0.09, a[1] + nz * sign * 2.5], color(0x9eb0a0));
      }
      this.root.add(waves.mesh('Mapped_shoreline'));
      for (const pond of this.data.ponds) {
        const center = pond.polygon.reduce((s, p) => [s[0] + p[0] / pond.polygon.length, s[1] + p[1] / pond.polygon.length], [0, 0]);
        const h = this.heightAt(...center) + 0.5;
        const bucket = new R.Bucket(); bucket.prism(pond.polygon, h, 0.01, color(0x66827d), color(0x66827d));
        this.root.add(bucket.mesh('Mapped_pond'));
      }
    }
    roadWidth(road) {
      return road.width || ({ tertiary: 6.2, unclassified: 5.4, residential: 5, service: 3.5, footway: 1.8, path: 1.25, track: 2.5, steps: 1.7, pedestrian: 3 }[road.kind] || 2);
    }
    buildRoads() {
      const asphalt = new R.Bucket(), earth = new R.Bucket();
      for (const road of this.data.roads) {
        const paved = !['path', 'track'].includes(road.kind) && road.surface !== 'unpaved';
        const bucket = paved ? asphalt : earth;
        const shade = color(paved ? 0x8b8b7e : 0x9b8c6a);
        const width = this.roadWidth(road);
        for (let i = 1; i < road.points.length; i++) {
          const a = road.points[i - 1], b = road.points[i];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const count = Math.max(1, Math.ceil(len / 8));
          for (let k = 0; k < count; k++) {
            const p = [THREE.MathUtils.lerp(a[0], b[0], k / count), THREE.MathUtils.lerp(a[1], b[1], k / count)];
            const q = [THREE.MathUtils.lerp(a[0], b[0], (k + 1) / count), THREE.MathUtils.lerp(a[1], b[1], (k + 1) / count)];
            const nx = -(b[1] - a[1]) / (len || 1) * width * 0.5, nz = (b[0] - a[0]) / (len || 1) * width * 0.5;
            const v = [[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]].map(t => [t[0], this.heightAt(t[0], t[1]) + 0.18, t[1]]);
            bucket.quad(v[0], v[1], v[2], v[3], shade);
          }
        }
      }
      const paved = asphalt.mesh('Mapped_roads_approximate_width'), paths = earth.mesh('Mapped_trails_approximate_width');
      paved.material.map = materialTexture('asphalt'); paths.material.map = materialTexture('sand');
      this.root.add(paved, paths);
    }
    buildBuildings() {
      const bucket = new R.Bucket();
      const facades = new R.Bucket();
      for (const b of this.data.buildings) {
        const xs = b.polygon.map(p => p[0]), zs = b.polygon.map(p => p[1]);
        this.buildingBounds.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), polygon: b.polygon });
        const hs = b.polygon.map(p => this.heightAt(...p));
        const base = Math.max(...hs);
        const bottom = Math.min(...hs) - 0.5;
        this.baseHeights.set(b.id, base);
        bucket.prism(b.polygon, bottom, base - bottom + 0.4, color(0x8b8878), color(0x8b8878));
        const palette = [0xccc6b2, 0xbcbba5, 0xb6b39b, 0xc8bca3];
        const wall = color(b.kind === 'main' ? 0xe3decb : palette[Number(b.osm_id.slice(-2)) % palette.length]);
        const roof = color(b.kind === 'main' ? 0x92968c : 0x78786e);
        const signedArea = b.polygon.reduce((s, p, j) => { const q = b.polygon[(j + 1) % b.polygon.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
        const outward = signedArea > 0 ? -1 : 1;
        if (b.kind === 'pavilion') this.buildPavilion(b, base, bucket);
        else bucket.prism(b.polygon, base, b.height, wall, roof);
        for (let i = 0; i < b.polygon.length; i++) {
          const a = b.polygon[i], q = b.polygon[(i + 1) % b.polygon.length];
          const dx = q[0] - a[0], dz = q[1] - a[1], length = Math.hypot(dx, dz);
          if (length < 6 || b.kind === 'pavilion') continue;
          const nx = -dz / length * outward, nz = dx / length * outward;
          const nudge = 0.035;
          if (b.kind === 'main' && length > 40) {
            const p0 = [a[0] + nx * nudge, a[1] + nz * nudge], p1 = [q[0] + nx * nudge, q[1] + nz * nudge];
            facades.quad([p0[0], base + 0.7, p0[1]], [p1[0], base + 0.7, p1[1]], [p1[0], base + 3.2, p1[1]], [p0[0], base + 3.2, p0[1]], color(0x5d7371));
            // Curtain wall proportions are visually reconstructed, not measured fenestration.
            const columnCount = Math.round(length / 2.6), floors = 7;
            for (let floor = 0; floor < floors; floor++) for (let col = 0; col < columnCount; col++) {
              const u0 = (col + 0.08) / columnCount, u1 = (col + 0.92) / columnCount;
              const y0 = base + 4.5 + floor * 2.9, y1 = y0 + 2.66;
              const p0 = [a[0] + dx * u0 + nx * nudge, a[1] + dz * u0 + nz * nudge];
              const p1 = [a[0] + dx * u1 + nx * nudge, a[1] + dz * u1 + nz * nudge];
              const shade = color((floor + col) % 5 === 0 ? 0x729b9f : 0x426d7c);
              facades.quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], shade);
            }
          } else if (!b.housing && length > 8 && b.height > 4.5) {
            const count = Math.floor(length / 4), floors = Math.max(1, Math.floor(b.height / 3.3));
            for (let floor = 0; floor < floors; floor++) for (let col = 0; col < count; col++) {
              const u = (col + 0.5) / count;
              const x = a[0] + dx * u, z = a[1] + dz * u, y0 = base + 1.1 + floor * 3.1;
              const sx = dx / length * 0.68, sz = dz / length * 0.68;
              facades.quad([x - sx + nx * nudge, y0, z - sz + nz * nudge], [x + sx + nx * nudge, y0, z + sz + nz * nudge], [x + sx + nx * nudge, y0 + 1.45, z + sz + nz * nudge], [x - sx + nx * nudge, y0 + 1.45, z - sz + nz * nudge], color(0x4c6262));
            }
          }
        }
        if (b.kind === 'main') {
          this.buildEntrance(b, base, bucket);
          const [x, z] = b.center;
          const rooftop = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0xd3d3c5, flatShading: true }));
          rooftop.position.set(x, base + b.height + 1.1, z); rooftop.name = 'Estimated_rooftop_plant'; rooftop.castShadow = true; this.root.add(rooftop);
        }
      }
      this.buildingMesh = bucket.mesh('OSM_buildings_estimated_heights'); this.buildingMesh.castShadow = true;
      this.buildingMesh.material.map = materialTexture('concrete');
      this.facadeMesh = facades.mesh('Photo_informed_facade_details');
      this.root.add(this.buildingMesh, this.facadeMesh);
    }
    buildEntrance(b, base, bucket) {
      let front = null;
      for (let i = 0; i < b.polygon.length; i++) {
        const p = b.polygon[i], q = b.polygon[(i + 1) % b.polygon.length];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len > 50 && (!front || (p[1] + q[1]) > (front.p[1] + front.q[1]))) front = { p, q, len };
      }
      if (!front) return;
      const p = front.p, q = front.q, tx = (q[0] - p[0]) / front.len, tz = (q[1] - p[1]) / front.len;
      let nx = -tz, nz = tx; if (nz < 0) { nx = -nx; nz = -nz; }
      const cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2;
      const rect = (u0, u1, v0, v1) => [[cx + tx * u0 + nx * v0, cz + tz * u0 + nz * v0], [cx + tx * u1 + nx * v0, cz + tz * u1 + nz * v0], [cx + tx * u1 + nx * v1, cz + tz * u1 + nz * v1], [cx + tx * u0 + nx * v1, cz + tz * u0 + nz * v1]];
      const stepBase = Math.max(base - 1, this.heightAt(cx + nx * 8, cz + nz * 8));
      for (let k = 0; k < 4; k++) bucket.prism(rect(-11 + k * 0.4, 11 - k * 0.4, 0, 8 - k), stepBase + k * 0.24, 0.24, color(0xb8ad91), color(0xc7c0aa));
      bucket.prism(rect(-11.5, 11.5, -0.1, 5.4), base + 3.6, 0.45, color(0xd3cebc), color(0x999b8d));
      for (const u of [-9.5, 9.5]) bucket.prism(rect(u - 0.38, u + 0.38, 4.1, 4.9), stepBase + 0.6, base + 3.6 - stepBase - 0.6, color(0x8e8272), color(0xb6b09c));
    }
    buildPavilion(b, base, bucket) {
      const c = b.center;
      const ring = b.polygon;
      bucket.prism(ring, base, 4.8, color(0x6c8b8b), color(0xb4b8ab));
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length];
        bucket.tri([p[0] * 1.002 - c[0] * 0.002, base + 4.8, p[1] * 1.002 - c[1] * 0.002], [c[0], base + 8.5, c[1]], [q[0], base + 4.8, q[1]], color(i % 2 ? 0xb5b5a8 : 0xa4aaa4));
      }
    }
    roadDistance(x, z) {
      let nearest = Infinity;
      for (const road of this.data.roads) for (let i = 1; i < road.points.length; i++) nearest = Math.min(nearest, R.segmentDistance(x, z, road.points[i - 1], road.points[i]) - this.roadWidth(road) * 0.5);
      return nearest;
    }
    buildForest() {
      let seed = 2166136261;
      const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
      const points = [], ext = this.data.extent;
      const count = 4200;
      for (let attempt = 0; attempt < 52000 && points.length < count; attempt++) {
        const x = THREE.MathUtils.lerp(ext[0][0], ext[1][0], random());
        const z = THREE.MathUtils.lerp(ext[0][1], ext[1][1], random());
        const forest = this.data.forests.some(f => R.inside(x, z, f.polygon));
        if (!forest || this.isWater(x, z) || this.roadDistance(x, z) < 3.0 || !this.walkable(x, z)) continue;
        points.push({ x, z, scale: 0.75 + random() * 0.7, deciduous: random() < 0.32, angle: random() * Math.PI * 2, shade: random() });
      }
      // Park planting is a visual reconstruction inside the settlement, not individual surveyed trees.
      for (let attempt = 0; attempt < 12000 && points.length < count + 1250; attempt++) {
        const x = THREE.MathUtils.lerp(-950, 1150, random()), z = THREE.MathUtils.lerp(-740, 460, random());
        if (!this.data.settlement.some(f => R.inside(x, z, f.polygon)) || this.isWater(x, z) || this.distanceToShore(x, z) < 13 || this.roadDistance(x, z) < 7 || !this.walkable(x, z)) continue;
        points.push({ x, z, scale: 0.65 + random() * 0.65, deciduous: random() < 0.5, angle: random() * Math.PI * 2, shade: random() });
      }
      this.treePoints = points;
      const types = [points.filter(p => !p.deciduous), points.filter(p => p.deciduous)];
      const dummy = new THREE.Object3D();
      const trunk = new THREE.CylinderGeometry(0.22, 0.38, 7.5, 5); trunk.translate(0, 3.75, 0);
      for (let type = 0; type < 2; type++) {
        const leaves = type === 0 ? new THREE.ConeGeometry(3.6, 12, 7, 1) : new THREE.IcosahedronGeometry(4.4, 0);
        leaves.translate(0, type === 0 ? 9.5 : 8.2, 0);
        const crown = new THREE.InstancedMesh(leaves, new THREE.MeshLambertMaterial({ color: type === 0 ? 0x50694d : 0x7a8458, flatShading: true }), types[type].length);
        const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshLambertMaterial({ color: 0x756b50, flatShading: true }), types[type].length);
        crown.name = type === 0 ? 'Conifers_inferred_positions' : 'Broadleaves_inferred_positions'; trunks.name = 'Tree_trunks_inferred_positions';
        for (let i = 0; i < types[type].length; i++) {
          const p = types[type][i]; dummy.position.set(p.x, this.heightAt(p.x, p.z), p.z); dummy.scale.setScalar(p.scale); dummy.rotation.y = p.angle; dummy.updateMatrix();
          crown.setMatrixAt(i, dummy.matrix); trunks.setMatrixAt(i, dummy.matrix);
          crown.setColorAt(i, color(type === 0 ? 0xa8b696 : 0xc2bb8c).multiplyScalar(0.75 + p.shade * 0.25));
        }
        crown.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
        crown.computeBoundingSphere(); trunks.computeBoundingSphere();
        this.root.add(crown, trunks); this.treeMeshes.push(crown, trunks);
      }
      this.treeCount = points.length;
    }
    buildProps() {
      const poles = [];
      for (const road of this.data.roads) {
        if (!['footway', 'service', 'pedestrian'].includes(road.kind)) continue;
        let distance = 0;
        for (let i = 1; i < road.points.length; i++) {
          const a = road.points[i - 1], b = road.points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          distance += len;
          if (distance > 65 && a[0] > -400 && !this.isWater(...a)) {
            distance = 0; poles.push([a[0] + 2.8, a[1] + 2.8]);
          }
        }
      }
      const dummy = new THREE.Object3D();
      const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.10, 4.5, 5), new THREE.MeshLambertMaterial({ color: 0x626d68 }), poles.length);
      const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.18, 0.8), new THREE.MeshLambertMaterial({ color: 0xd7d2b9 }), poles.length);
      poles.forEach((p, i) => {
        dummy.position.set(p[0], this.heightAt(...p) + 2.25, p[1]); dummy.updateMatrix(); lamps.setMatrixAt(i, dummy.matrix);
        dummy.position.y += 2.25; dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
      });
      lamps.name = 'Park_lamps_inferred_positions'; heads.name = 'Park_lamp_heads'; this.root.add(lamps, heads);
    }
    buildEvidence() {
      const bucket = new R.Bucket();
      for (const b of this.data.buildings) {
        const base = this.baseHeights.get(b.id) + b.height + 0.15;
        bucket.prism(b.polygon, base, 0.04, color(0xdbb55e), color(0xdbb55e));
      }
      this.evidence = bucket.mesh('Estimated_building_roofs'); this.evidence.visible = false; this.root.add(this.evidence);
    }
    setTrees(enabled) { this.treesEnabled = enabled; for (const mesh of this.treeMeshes) mesh.visible = enabled; if (this.vegetation) this.vegetation.root.visible = enabled; }
    exportOBJ() {
      const lines = ['# RUBEZH 0.2.0 geographic foundation and residential details', '# metres; x east; y up (elevation minus 53m); z south', '# Derived OSM geometry: ODbL 1.0; see docs/ATTRIBUTION.md'];
      let offset = 1;
      this.root.updateMatrixWorld(true);
      for (const mesh of [this.terrain, this.buildingMesh, this.facadeMesh, ...(this.settlementMeshes||[])]) {
        lines.push('o ' + mesh.name);
        const geom = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
        const position = geom.getAttribute('position'), colors = geom.getAttribute('color');
        for (let i = 0; i < position.count; i++) {
          const v = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
          let line = `v ${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`;
          if (colors) line += ` ${colors.getX(i).toFixed(4)} ${colors.getY(i).toFixed(4)} ${colors.getZ(i).toFixed(4)}`;
          lines.push(line);
        }
        for (let i = 0; i < position.count; i += 3) lines.push(`f ${offset + i} ${offset + i + 1} ${offset + i + 2}`);
        offset += position.count;
        if (geom !== mesh.geometry) geom.dispose();
      }
      return lines.join('\n') + '\n';
    }
  };
})(window.RUBEZH);
