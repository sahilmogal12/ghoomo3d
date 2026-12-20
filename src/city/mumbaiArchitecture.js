import * as THREE from 'three';
import { hashString, safeMergeGeometries } from './geometryUtils.js';

export const FORT_TEST_ZONE = {
  minLon: 72.8310,
  maxLon: 72.8365,
  minLat: 18.9298,
  maxLat: 18.9348,
};

export function isInTestZone(lon, lat) {
  return (
    lon >= FORT_TEST_ZONE.minLon &&
    lon <= FORT_TEST_ZONE.maxLon &&
    lat >= FORT_TEST_ZONE.minLat &&
    lat <= FORT_TEST_ZONE.maxLat
  );
}

/**
 * Classifies a building into one of 6 authentic Mumbai architectural styles.
 * Explicitly separates VERIFIED OSM tag classification from INFERRED style.
 */
export function classifyMumbaiBuilding(props, areaSqM, height, seed) {
  const bType = String(props?.building || '').toLowerCase();
  const historic = String(props?.historic || '').toLowerCase();
  const amenity = String(props?.amenity || '').toLowerCase();

  if (
    historic ||
    props?.heritage ||
    bType === 'cathedral' ||
    bType === 'train_station' ||
    bType === 'university' ||
    bType === 'college' ||
    bType === 'clock_tower' ||
    bType === 'government' ||
    bType === 'civic' ||
    amenity === 'library' ||
    amenity === 'post_office' ||
    amenity === 'place_of_worship'
  ) {
    return { style: 'victorian_colonial', verified: true };
  }

  if (bType === 'commercial' || bType === 'office' || bType === 'hotel') {
    return { style: 'modern_commercial', verified: true };
  }

  if (bType === 'retail') {
    return { style: 'shopfront_building', verified: true };
  }

  if (bType === 'apartments') {
    if (areaSqM < 280 && height < 16) {
      return { style: 'chawl', verified: false };
    }
    return { style: 'dense_apartment', verified: true };
  }

  if (height >= 26) {
    return { style: 'modern_commercial', verified: false };
  }
  if (areaSqM >= 140 && areaSqM <= 340 && height <= 15 && seed < 0.35) {
    return { style: 'chawl', verified: false };
  }
  if (seed < 0.55) {
    return { style: 'weathered_concrete', verified: false };
  }
  if (seed < 0.82) {
    return { style: 'dense_apartment', verified: false };
  }
  return { style: 'shopfront_building', verified: false };
}

/**
 * Generates modeled 3D Mumbai architectural geometry across ALL buildings:
 * - Projecting roof cornices & parapets on every building
 * - Vertical structural pilasters / curtain-wall mullions
 * - 3D balconies with railings, window frames, concrete sunshades (chajjas), AC units
 * - Ground-floor shopfront awnings & drainage pipes
 * - Rooftop Sintex water tanks & satellite dishes
 */
export function buildMumbaiBuildingDetails(buildings, textureBank) {
  const group = new THREE.Group();
  group.name = 'MumbaiBuildingDetails';

  if (!buildings || buildings.length === 0) return group;

  const acUnits = [];
  const waterTanks = [];
  const dishes = [];
  const sunshades = [];
  const balconies = [];
  const pilasters = [];
  const pipes = [];
  const parapets = [];
  const cornices = [];
  const awnings = [];

  for (const b of buildings) {
    const { pts, baseY, height, style, seed, inTestZone } = b;
    if (!pts || pts.length < 3 || height < 4) continue;

    const parapetH = style === 'victorian_colonial' ? 1.1 : 0.7;

    // Limit heavy per-window facade details on very large/distant polygons to stay 60fps
    const maxDetailFloors = inTestZone ? 6 : 3;
    const maxEdgesPerBuilding = 16;
    const edgeStep = pts.length > maxEdgesPerBuilding ? Math.ceil(pts.length / maxEdgesPerBuilding) : 1;

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      const ax = a.x, az = -a.y;
      const cx = c.x, cz = -c.y;
      const dx = cx - ax;
      const dz = cz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1.8) continue;

      const mx = (ax + cx) * 0.5;
      const mz = (az + cz) * 0.5;
      const angle = Math.atan2(-dz, dx);
      const nx = -dz / len;
      const nz = dx / len;

      // Projecting roofline cornice + parapet on every edge
      parapets.push({ x: mx, y: height + parapetH * 0.5, z: mz, len, h: parapetH, angle });
      if (height >= 10) {
        cornices.push({
          x: mx + nx * 0.18,
          y: height - 0.15,
          z: mz + nz * 0.18,
          len: len + 0.35,
          angle,
        });
      }

      if (i % edgeStep !== 0) continue;

      // Corner vertical pilaster or drainage pipe
      if (i % 2 === 0 && height > 8) {
        if (style === 'victorian_colonial' || style === 'modern_commercial') {
          pilasters.push({ x: ax + nx * 0.14, y: baseY + height * 0.5, z: az + nz * 0.14, h: height, angle });
        } else {
          pipes.push({ x: ax + nx * 0.1, y: baseY + height * 0.5, z: az + nz * 0.1, h: height });
        }
      }

      if (len < 5.5) continue;

      const totalFloors = Math.max(1, Math.floor((height - baseY - 2) / 3.2));
      const floorStep = Math.max(1, Math.ceil(totalFloors / maxDetailFloors));
      const bays = Math.min(inTestZone ? 4 : 3, Math.max(1, Math.floor(len / 3.2)));

      if ((style === 'shopfront_building' || style === 'chawl') && i % 2 === 0) {
        awnings.push({
          x: mx + nx * 0.65,
          y: baseY + 3.05,
          z: mz + nz * 0.65,
          w: Math.min(len * 0.65, 7.5),
          angle,
        });
      }

      for (let f = 1; f <= totalFloors; f += floorStep) {
        const fy = baseY + f * 3.2;
        if (fy > height - 1.4) break;

        for (let bay = 0; bay < bays; bay++) {
          const t = (bay + 0.5) / bays;
          const bx = ax + dx * t;
          const bz = az + dz * t;

          if (style === 'weathered_concrete' || style === 'chawl' || style === 'victorian_colonial') {
            sunshades.push({
              x: bx + nx * 0.28,
              y: fy - 0.15,
              z: bz + nz * 0.28,
              angle,
            });
          }

          if ((style === 'chawl' || style === 'dense_apartment') && bay % 2 === 0) {
            balconies.push({
              x: bx + nx * 0.55,
              y: fy - 3.05,
              z: bz + nz * 0.55,
              angle,
            });
          }

          if (
            (style === 'dense_apartment' || style === 'weathered_concrete' || style === 'modern_commercial') &&
            hashString(`${i}_${f}_${bay}_${seed}`) > 0.72
          ) {
            acUnits.push({
              x: bx + nx * 0.26 + (dx / len) * 1.1,
              y: fy - 2.3,
              z: bz + nz * 0.26 + (dz / len) * 1.1,
              angle,
            });
          }
        }
      }
    }

    let cx = 0, cz = 0;
    for (const pt of pts) {
      cx += pt.x;
      cz += -pt.y;
    }
    cx /= pts.length;
    cz /= pts.length;

    if (style !== 'victorian_colonial' && height > 7) {
      waterTanks.push({
        x: cx + (seed - 0.5) * 2.2,
        y: height + 0.78,
        z: cz + (seed - 0.5) * 2.0,
        isBlue: seed > 0.45,
      });
    }
    if ((style === 'dense_apartment' || style === 'weathered_concrete' || style === 'chawl') && inTestZone) {
      dishes.push({
        x: cx + 1.8,
        y: height + 0.6,
        z: cz - 1.5,
        rot: seed * Math.PI * 2,
      });
    }
  }

  const dummy = new THREE.Object3D();
  const addInstancedBoxes = (items, geom, mat, getScale) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(geom, mat, items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.angle || it.rot || 0, 0);
      const s = getScale ? getScale(it) : [1, 1, 1];
      dummy.scale.set(s[0], s[1], s[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  addInstancedBoxes(
    parapets,
    new THREE.BoxGeometry(1, 1, 0.36),
    textureBank?.materials?.roofSlab || new THREE.MeshStandardMaterial({ color: 0xb8b2a8, roughness: 0.9 }),
    (it) => [it.len, it.h, 1]
  );

  addInstancedBoxes(
    cornices,
    new THREE.BoxGeometry(1, 0.34, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88 }),
    (it) => [it.len, 1, 1]
  );

  addInstancedBoxes(
    pilasters,
    new THREE.BoxGeometry(0.42, 1, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xcfc7b8, roughness: 0.85 }),
    (it) => [1, it.h, 1]
  );

  addInstancedBoxes(
    sunshades,
    new THREE.BoxGeometry(1.85, 0.15, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xbab4a8, roughness: 0.88 })
  );

  const balconyGeom = safeMergeGeometries([
    new THREE.BoxGeometry(2.4, 0.16, 1.1),
    new THREE.BoxGeometry(2.4, 0.9, 0.08).translate(0, 0.5, 0.52),
  ]);
  addInstancedBoxes(
    balconies,
    balconyGeom,
    new THREE.MeshStandardMaterial({ color: 0x9c968b, roughness: 0.82, metalness: 0.15 })
  );

  addInstancedBoxes(
    acUnits,
    new THREE.BoxGeometry(0.75, 0.52, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.5, metalness: 0.25 })
  );

  addInstancedBoxes(
    pipes,
    new THREE.CylinderGeometry(0.08, 0.08, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }),
    (it) => [1, it.h, 1]
  );

  if (waterTanks.length > 0) {
    const tankGeom = new THREE.CylinderGeometry(0.66, 0.66, 1.45, 10);
    const tankMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 });
    const tankInst = new THREE.InstancedMesh(tankGeom, tankMat, waterTanks.length);
    tankInst.castShadow = true;
    const color = new THREE.Color();
    for (let i = 0; i < waterTanks.length; i++) {
      const t = waterTanks[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankInst.setMatrixAt(i, dummy.matrix);
      color.setHex(t.isBlue ? 0x1d4ed8 : 0x1e293b);
      tankInst.setColorAt(i, color);
    }
    tankInst.instanceMatrix.needsUpdate = true;
    if (tankInst.instanceColor) tankInst.instanceColor.needsUpdate = true;
    group.add(tankInst);
  }

  const dishGeom = new THREE.ConeGeometry(0.45, 0.25, 10, 1, true);
  dishGeom.rotateX(Math.PI * 0.35);
  addInstancedBoxes(
    dishes,
    dishGeom,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, side: THREE.DoubleSide })
  );

  if (awnings.length > 0) {
    const awnGeom = new THREE.BoxGeometry(1, 0.18, 1.35);
    awnGeom.rotateX(0.22);
    const awnMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const awnInst = new THREE.InstancedMesh(awnGeom, awnMat, awnings.length);
    const color = new THREE.Color();
    const palette = [0x5c2e28, 0x2c3e50, 0x2d4a3e, 0x5c462c];
    for (let i = 0; i < awnings.length; i++) {
      const a = awnings[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, a.angle, 0);
      dummy.scale.set(a.w, 1, 1);
      dummy.updateMatrix();
      awnInst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      awnInst.setColorAt(i, color);
    }
    awnInst.instanceMatrix.needsUpdate = true;
    if (awnInst.instanceColor) awnInst.instanceColor.needsUpdate = true;
    group.add(awnInst);
  }

  return group;
}
