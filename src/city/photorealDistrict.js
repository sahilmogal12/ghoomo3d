import * as THREE from 'three';
import { hashString, safeMergeGeometries } from './geometryUtils.js';

/**
 * Builds true 3D modeled architectural facades for the Fort Test District:
 * - Corner-aligned structural bays (no sliced windows at corners)
 * - Real 3D reflective glass window panes + recessed frames
 * - Horizontal floor slab cornices, vertical pilasters & curtain-wall mullions
 * - 3D balconies with slim railings, concrete chajjas, and parapet coping
 * - Ground-floor colonnade/shopfront recesses
 */
export function createPhotorealTestDistrict(districtBuildings, textureBank) {
  const group = new THREE.Group();
  group.name = 'PhotorealTestDistrict';

  if (!districtBuildings || districtBuildings.length === 0) {
    return { group, stats: { buildings: 0, glassBays: 0, mullions: 0, balconies: 0 } };
  }

  const glassPanes = [];
  const mullions = [];
  const cornices = [];
  const pilasters = [];
  const balconies = [];
  const chajjas = [];
  const parapets = [];
  const acUnits = [];

  for (const b of districtBuildings) {
    const { pts, baseY, height, style, seed } = b;
    if (!pts || pts.length < 3 || height < 5) continue;

    const isGlassTower = style === 'modern_commercial';
    const isHeritage = style === 'victorian_colonial';
    const floorH = isHeritage ? 3.8 : 3.3;
    const floors = Math.max(1, Math.floor((height - baseY - 0.8) / floorH));

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      const ax = a.x, az = -a.y;
      const cx = c.x, cz = -c.y;
      const dx = cx - ax;
      const dz = cz - az;
      const len = Math.hypot(dx, dz);
      if (len < 2.2) continue;

      const mx = (ax + cx) * 0.5;
      const mz = (az + cz) * 0.5;
      const angle = Math.atan2(-dz, dx);
      const nx = -dz / len;
      const nz = dx / len;

      // Top parapet coping
      const parapetH = isHeritage ? 1.15 : 0.75;
      parapets.push({ x: mx, y: height + parapetH * 0.5, z: mz, len: len + 0.2, h: parapetH, angle });

      // Top cornice entablature
      cornices.push({
        x: mx + nx * 0.22,
        y: height - 0.15,
        z: mz + nz * 0.22,
        len: len + 0.4,
        h: isHeritage ? 0.45 : 0.28,
        d: isHeritage ? 0.65 : 0.48,
        angle,
      });

      // Corner structural pilasters
      if (height >= 8) {
        pilasters.push({
          x: ax + nx * 0.16,
          y: baseY + height * 0.5,
          z: az + nz * 0.16,
          w: isHeritage ? 0.65 : 0.42,
          h: height,
          d: 0.36,
          angle,
        });
      }

      if (len < 4.2) continue;

      // Bay spacing aligned strictly inside [margin .. len - margin] so windows never slice at corners
      const margin = 1.1;
      const usableLen = len - margin * 2;
      if (usableLen < 1.8) continue;

      const bayPitch = isGlassTower ? 2.6 : isHeritage ? 3.4 : 3.2;
      const bayCount = Math.max(1, Math.floor(usableLen / bayPitch));
      const actualPitch = usableLen / bayCount;

      // Intermediate vertical mullions / pilasters
      for (let m = 1; m < bayCount; m++) {
        const t = (margin + m * actualPitch) / len;
        pilasters.push({
          x: ax + dx * t + nx * 0.12,
          y: baseY + height * 0.5,
          z: az + dz * t + nz * 0.12,
          w: isGlassTower ? 0.16 : isHeritage ? 0.44 : 0.28,
          h: height - 0.4,
          d: isGlassTower ? 0.24 : 0.28,
          angle,
        });
      }

      // Horizontal floor slab ledges & window bays per floor
      for (let f = 0; f < floors; f++) {
        const floorBot = baseY + f * floorH;
        const winCenterY = floorBot + floorH * 0.54;
        if (winCenterY + 0.9 > height) break;

        // Floor-line cornice / slab band
        if (f > 0 && (isHeritage || isGlassTower || f % 2 === 0)) {
          cornices.push({
            x: mx + nx * 0.14,
            y: floorBot,
            z: mz + nz * 0.14,
            len: len + 0.15,
            h: isGlassTower ? 0.22 : 0.18,
            d: isGlassTower ? 0.30 : 0.34,
            angle,
          });
        }

        // Skip ground-floor windows on narrow service walls
        if (f === 0 && !isGlassTower && len < 6) continue;

        for (let bIdx = 0; bIdx < bayCount; bIdx++) {
          const t = (margin + (bIdx + 0.5) * actualPitch) / len;
          const bx = ax + dx * t;
          const bz = az + dz * t;

          const winW = actualPitch * (isGlassTower ? 0.86 : 0.58);
          const winH = floorH * (isGlassTower ? 0.72 : 0.56);

          // Real 3D reflective glass pane slightly proud of wall with dark mullion frame
          glassPanes.push({
            x: bx + nx * 0.08,
            y: winCenterY,
            z: bz + nz * 0.08,
            w: winW,
            h: winH,
            angle,
          });

          // Window frame / surround
          mullions.push({
            x: bx + nx * 0.10,
            y: winCenterY,
            z: bz + nz * 0.10,
            w: winW + 0.14,
            h: winH + 0.14,
            angle,
          });

          // Concrete chajjas (sunshades) on residential/heritage
          if (!isGlassTower && f > 0) {
            chajjas.push({
              x: bx + nx * 0.32,
              y: winCenterY + winH * 0.5 + 0.08,
              z: bz + nz * 0.32,
              w: winW + 0.35,
              angle,
            });
          }

          // Projecting 3D balconies with railings on residential apartments
          if ((style === 'dense_apartment' || style === 'chawl') && f > 0 && bIdx % 2 === 0) {
            balconies.push({
              x: bx + nx * 0.62,
              y: floorBot + 0.12,
              z: bz + nz * 0.62,
              w: Math.min(actualPitch * 0.78, 2.8),
              angle,
            });
          }

          // External AC unit tucked neatly beside window
          if (
            !isGlassTower &&
            !isHeritage &&
            f > 0 &&
            hashString(`${i}_${f}_${bIdx}_${seed}`) > 0.76
          ) {
            acUnits.push({
              x: bx + nx * 0.28 + (dx / len) * (winW * 0.48),
              y: winCenterY - winH * 0.3,
              z: bz + nz * 0.28 + (dz / len) * (winW * 0.48),
              angle,
            });
          }
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const buildInst = (items, geom, mat, getScale) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(geom, mat, items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.angle || 0, 0);
      const s = getScale ? getScale(it) : [1, 1, 1];
      dummy.scale.set(s[0], s[1], s[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  };

  // Reflective architectural glass panes
  buildInst(
    glassPanes,
    new THREE.BoxGeometry(1, 1, 0.08),
    new THREE.MeshPhysicalMaterial({
      color: 0x1c3547,
      roughness: 0.06,
      metalness: 0.2,
      ior: 1.52,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
    (it) => [it.w, it.h, 1]
  );

  // Dark anodized aluminum / bronze window frames
  buildInst(
    mullions,
    new THREE.BoxGeometry(1, 1, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.45, metalness: 0.6 }),
    (it) => [it.w, it.h, 1]
  );

  // Stone/concrete pilasters & curtain-wall fins
  buildInst(
    pilasters,
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0xd6cfc2,
      roughness: 0.85,
      metalness: 0.05,
      map: textureBank?.textures?.concrete_color || null,
    }),
    (it) => [it.w, it.h, it.d]
  );

  // Horizontal cornices & floor bands
  buildInst(
    cornices,
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xddd6c9, roughness: 0.88, metalness: 0.02 }),
    (it) => [it.len, it.h, it.d]
  );

  // Parapet coping
  buildInst(
    parapets,
    new THREE.BoxGeometry(1, 1, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xc8c1b4, roughness: 0.9 }),
    (it) => [it.len, it.h, 1]
  );

  // Concrete chajjas
  buildInst(
    chajjas,
    new THREE.BoxGeometry(1, 0.12, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xc4bdb0, roughness: 0.9 }),
    (it) => [it.w, 1, 1]
  );

  // Balconies with slim steel railings
  const balGeom = safeMergeGeometries([
    new THREE.BoxGeometry(1, 0.16, 1.15),
    new THREE.BoxGeometry(1, 0.06, 0.06).translate(0, 0.92, 0.54),
    new THREE.BoxGeometry(0.05, 0.85, 0.05).translate(-0.46, 0.48, 0.54),
    new THREE.BoxGeometry(0.05, 0.85, 0.05).translate(0.46, 0.48, 0.54),
    new THREE.BoxGeometry(0.05, 0.85, 0.05).translate(0, 0.48, 0.54),
  ]);
  buildInst(
    balconies,
    balGeom,
    new THREE.MeshStandardMaterial({ color: 0xbab3a6, roughness: 0.82, metalness: 0.15 }),
    (it) => [it.w, 1, 1]
  );

  // External AC compressor units
  buildInst(
    acUnits,
    new THREE.BoxGeometry(0.75, 0.52, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.2 })
  );

  return {
    group,
    stats: {
      buildings: districtBuildings.length,
      glassBays: glassPanes.length,
      mullions: mullions.length,
      balconies: balconies.length,
    },
  };
}
