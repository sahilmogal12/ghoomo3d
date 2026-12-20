import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import { buildWorldScaledCurbMeshGeometry, hashString, safeMergeGeometries } from './geometryUtils.js';
import { isInTestZone } from './mumbaiArchitecture.js';

/**
 * Generates a Mumbai-style signboard CanvasTexture (bold Indian retail colors).
 */
function createSignboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const palettes = [
    { bg: '#b91c1c', fg: '#fef08a' },
    { bg: '#1d4ed8', fg: '#ffffff' },
    { bg: '#d97706', fg: '#111827' },
    { bg: '#047857', fg: '#fef3c7' },
  ];

  const rowH = 32;
  for (let i = 0; i < 4; i++) {
    const p = palettes[i];
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, i * rowH, 256, rowH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, i * rowH + 2, 252, rowH - 4);
    ctx.fillStyle = p.fg;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('MUMBAI STORES • FORT', 14, i * rowH + 21);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds authentic Mumbai street-level details inside the Horniman Circle / Fort test zone:
 * - Indian street stalls, signboards & posters (at mapped shops)
 * - Benches & dustbins (at mapped bus stops / parks)
 * - Electric poles, overhead cables & transformers (along mapped roads)
 * - Kaali-Peeli taxis, auto-rickshaws, cars & bikes (parked along mapped road curbs)
 * - Zebra crossings & raised road dividers (at mapped intersections & arterials)
 */
export function buildMumbaiStreetAssets({ roads, shops, busStops, trafficSignals }, projection, textureBank) {
  const group = new THREE.Group();
  group.name = 'MumbaiStreetAssets';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Street Stalls, Signboards & Posters at ALL mapped shops
  const stallPts = [];
  for (const f of shops?.features || []) {
    const g = f?.geometry;
    if (g?.type === 'Point' && isValidCoord(g.coordinates)) {
      const [lon, lat] = g.coordinates;
      const p = projection.project(lon, lat);
      const seed = hashString(f.properties?.['@id'] || `${lon}_${lat}`);
      stallPts.push({ x: p.x, z: p.z, seed, isKiosk: seed > 0.45 });
    }
  }

  if (stallPts.length > 0) {
    // Tarpaulin/corrugated stall canopy + counter
    const counterGeom = new THREE.BoxGeometry(2.2, 1.0, 1.1).translate(0, 0.5, 0);
    const tarpGeom = new THREE.BoxGeometry(2.6, 0.12, 1.8).translate(0, 2.25, 0.15);
    const signGeom = new THREE.BoxGeometry(2.3, 0.55, 0.12).translate(0, 2.55, 0.85);
    const posterGeom = new THREE.BoxGeometry(0.9, 1.2, 0.08).translate(1.25, 1.2, 0.4);

    const counters = new THREE.InstancedMesh(
      counterGeom,
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      stallPts.length
    );
    const tarps = new THREE.InstancedMesh(
      tarpGeom,
      new THREE.MeshStandardMaterial({ roughness: 0.85 }),
      stallPts.length
    );
    const signs = new THREE.InstancedMesh(
      signGeom,
      new THREE.MeshStandardMaterial({ map: createSignboardTexture(), roughness: 0.5 }),
      stallPts.length
    );
    const posters = new THREE.InstancedMesh(
      posterGeom,
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 }),
      stallPts.length
    );

    const tarpColors = [0x1d4ed8, 0xd97706, 0x047857, 0x991b1b, 0x334155];
    stallPts.forEach((s, i) => {
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, s.seed * Math.PI * 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      counters.setMatrixAt(i, dummy.matrix);
      tarps.setMatrixAt(i, dummy.matrix);
      signs.setMatrixAt(i, dummy.matrix);
      posters.setMatrixAt(i, dummy.matrix);
      color.setHex(tarpColors[i % tarpColors.length]);
      tarps.setColorAt(i, color);
    });
    counters.instanceMatrix.needsUpdate = true;
    tarps.instanceMatrix.needsUpdate = true;
    signs.instanceMatrix.needsUpdate = true;
    posters.instanceMatrix.needsUpdate = true;
    if (tarps.instanceColor) tarps.instanceColor.needsUpdate = true;
    group.add(counters, tarps, signs, posters);
  }

  // 2. Benches & Dustbins at ALL mapped bus stops
  const benchPts = [];
  for (const f of busStops?.features || []) {
    const g = f?.geometry;
    if (g?.type === 'Point' && isValidCoord(g.coordinates)) {
      const [lon, lat] = g.coordinates;
      const p = projection.project(lon, lat);
      benchPts.push({ x: p.x + 1.5, z: p.z + 0.8, rot: (benchPts.length % 4) * 1.57 });
    }
  }
  if (benchPts.length > 0) {
    const benchGeom = safeMergeGeometries([
      new THREE.BoxGeometry(1.8, 0.1, 0.55).translate(0, 0.45, 0),
      new THREE.BoxGeometry(1.8, 0.45, 0.08).translate(0, 0.72, -0.24),
      new THREE.BoxGeometry(0.1, 0.45, 0.5).translate(-0.75, 0.22, 0),
      new THREE.BoxGeometry(0.1, 0.45, 0.5).translate(0.75, 0.22, 0),
    ]);
    const binGeom = new THREE.CylinderGeometry(0.22, 0.18, 0.75, 8).translate(1.25, 0.38, 0);

    const benches = new THREE.InstancedMesh(
      benchGeom,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.4 }),
      benchPts.length
    );
    const bins = new THREE.InstancedMesh(
      binGeom,
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }),
      benchPts.length
    );
    benchPts.forEach((b, i) => {
      dummy.position.set(b.x, 0, b.z);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benches.setMatrixAt(i, dummy.matrix);
      bins.setMatrixAt(i, dummy.matrix);
    });
    benches.instanceMatrix.needsUpdate = true;
    bins.instanceMatrix.needsUpdate = true;
    group.add(benches, bins);
  }

  // 3. Electric Poles, Overhead Cables, Transformers, Dividers & Parked Mumbai Vehicles along Test Zone Roads
  const poles = [];
  const transformers = [];
  const cablePositions = [];
  const dividers = [];

  for (const f of roads?.features || []) {
    const g = f?.geometry;
    if (!g || g.type !== 'LineString') continue;
    const hw = String(f.properties?.highway || '').toLowerCase();
    if (hw === 'footway' || hw === 'steps' || hw === 'path') continue;

    const coords = g.coordinates;
    if (!coords || coords.length < 2) continue;

    const isMajor = hw === 'primary' || hw === 'secondary';
    const curbOffset = isMajor ? 4.8 : hw === 'tertiary' ? 3.2 : 2.3;
    let prevPole = null;

    for (let i = 0; i < coords.length - 1; i++) {
      const c0 = coords[i];
      const c1 = coords[i + 1];
      if (!isValidCoord(c0) || !isValidCoord(c1)) continue;
      const inDetailZone = isInTestZone(c0[0], c0[1]) || isInTestZone(c1[0], c1[1]);

      const p0 = projection.project(c0[0], c0[1]);
      const p1 = projection.project(c1[0], c1[1]);
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      if (len < 6) continue;

      const angle = Math.atan2(-dz, dx);
      const nx = -dz / len;
      const nz = dx / len;

      // Raised concrete road divider on major arterials
      if (isMajor && len > 12) {
        dividers.push({
          x: (p0.x + p1.x) * 0.5,
          z: (p0.z + p1.z) * 0.5,
          len: len * 0.78,
          angle,
        });
      }

      // Electric pole + overhead cable along major & Fort streets
      if (len > 16 && (inDetailZone || isMajor)) {
        const px = p0.x + nx * (curbOffset + 0.8);
        const pz = p0.z + nz * (curbOffset + 0.8);
        poles.push({ x: px, z: pz, angle });
        if (prevPole && Math.hypot(px - prevPole.x, pz - prevPole.z) < 75) {
          cablePositions.push(prevPole.x, 6.2, prevPole.z, px, 6.2, pz);
          cablePositions.push(prevPole.x, 5.7, prevPole.z, px, 5.7, pz);
        }
        prevPole = { x: px, z: pz };

        if (poles.length % 10 === 0) {
          transformers.push({ x: px + nx * 0.7, z: pz + nz * 0.7, angle });
        }
      }
    }
  }

  // Instantiate Electric Poles & Overhead Cables
  if (poles.length > 0) {
    const poleGeom = safeMergeGeometries([
      new THREE.CylinderGeometry(0.1, 0.14, 6.6, 6).translate(0, 3.3, 0),
      new THREE.BoxGeometry(0.12, 0.12, 1.4).translate(0, 6.1, 0),
    ]);
    const poleInst = new THREE.InstancedMesh(
      poleGeom,
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.45 }),
      poles.length
    );
    poles.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst);
  }

  if (cablePositions.length > 0) {
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
    group.add(
      new THREE.LineSegments(
        cg,
        new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.75 })
      )
    );
  }

  // Transformers
  if (transformers.length > 0) {
    const trGeom = new THREE.BoxGeometry(1.1, 1.5, 0.9).translate(0, 2.2, 0);
    const trInst = new THREE.InstancedMesh(
      trGeom,
      new THREE.MeshStandardMaterial({ color: 0x3f4e5e, metalness: 0.6, roughness: 0.5 }),
      transformers.length
    );
    transformers.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trInst.setMatrixAt(i, dummy.matrix);
    });
    trInst.instanceMatrix.needsUpdate = true;
    group.add(trInst);
  }

  // Road Dividers (Mumbai black-and-white painted median curbs at world-scale 1m blocks)
  const mergedDividers = buildWorldScaledCurbMeshGeometry(
    dividers.map((d) => ({ ...d, y: 0.28 })),
    0.30,
    0.55,
    0.5
  );
  if (mergedDividers) {
    const divMesh = new THREE.Mesh(
      mergedDividers,
      textureBank?.materials?.curb || new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
    );
    divMesh.castShadow = true;
    divMesh.receiveShadow = true;
    group.add(divMesh);
  }

  return group;
}
