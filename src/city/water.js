import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import { buildPolylineRibbon, polygonCoordsToShape, safeMergeGeometries } from './geometryUtils.js';

/**
 * Builds a landmass polygon for the South Mumbai peninsula by stitching
 * the mapped west (Marine Drive) and east (Harbour) coastline LineStrings.
 */
function createPeninsulaLandMesh(features, projection, textureBank) {
  let westNorth = [];
  let westSouth = [];
  let eastCoast = [];

  for (const f of features) {
    if (f?.geometry?.type !== 'LineString') continue;
    const coords = f.geometry.coordinates;
    if (!coords || coords.length < 2) continue;
    const avgLon = coords.reduce((s, c) => s + c[0], 0) / coords.length;
    if (avgLon > 72.828) {
      eastCoast = coords;
    } else if (coords[0][1] > coords[coords.length - 1][1]) {
      // North-to-south west coast segments
      if (coords[0][1] > 18.945) westNorth = coords;
      else westSouth = coords;
    } else {
      westSouth = coords;
    }
  }

  // Fallback if coastline data is missing
  if (westNorth.length === 0 && westSouth.length === 0 && eastCoast.length === 0) {
    return null;
  }

  const westAll = [...westNorth, ...westSouth.slice(1)];
  if (westAll.length < 2 || eastCoast.length < 2) return null;

  // Ensure westAll runs north -> south, eastCoast runs south -> north
  if (westAll[0][1] < westAll[westAll.length - 1][1]) westAll.reverse();
  if (eastCoast[0][1] > eastCoast[eastCoast.length - 1][1]) eastCoast.reverse();

  // Extend northern & southern ends slightly so railway corridor / bounds sit on land
  const nwStart = [westAll[0][0] - 0.002, 19.018];
  const swEnd = [westAll[westAll.length - 1][0], 18.908];
  const seStart = [eastCoast[0][0], 18.908];
  const neEnd = [eastCoast[eastCoast.length - 1][0] + 0.002, 19.018];

  const ringLonLat = [nwStart, ...westAll, swEnd, seStart, ...eastCoast, neEnd, nwStart];

  const shapePts = [];
  for (const c of ringLonLat) {
    if (!isValidCoord(c)) continue;
    const p = projection.project(c[0], c[1]);
    shapePts.push(new THREE.Vector2(p.x, -p.z));
  }
  if (shapePts.length < 4) return null;

  if (THREE.ShapeUtils.isClockWise(shapePts)) {
    shapePts.reverse();
  }

  const shape = new THREE.Shape(shapePts);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 26,
    bevelEnabled: false,
    steps: 1,
  });
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, -26.04, 0);

  // World-scale UVs for concrete/ground top & earth/basalt cutaway sides
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(norm.getY(i)) > 0.65) {
      uvs[i * 2] = pos.getX(i) / 10;
      uvs[i * 2 + 1] = pos.getZ(i) / 10;
    } else {
      uvs[i * 2] = (pos.getX(i) + pos.getZ(i)) / 14;
      uvs[i * 2 + 1] = pos.getY(i) / 14;
    }
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const landMat = new THREE.MeshStandardMaterial({
    color: 0x626b5c,
    roughness: 0.9,
    metalness: 0.04,
    map: textureBank?.textures?.concrete_color || null,
    normalMap: textureBank?.textures?.concrete_normal || null,
    roughnessMap: textureBank?.textures?.concrete_roughness || null,
    aoMap: textureBank?.textures?.concrete_ao || null,
    aoMapIntensity: 0.65,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });

  const mesh = new THREE.Mesh(geom, landMat);
  mesh.receiveShadow = true;
  mesh.name = 'PeninsulaLandmass';
  return mesh;
}

/**
 * Generates a fine, non-repeating multi-octave coastal wave normal map
 * (avoids giant grid-like sine wave blobs on the Arabian Sea).
 */
function createFineOceanNormalMap() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const n1 = Math.sin(u * 5 + v * 3) * 0.25 + Math.cos(u * 11 - v * 7) * 0.2;
      const n2 = Math.sin(v * 7 + u * 4) * 0.25 + Math.cos(v * 13 + u * 6) * 0.2;
      const jitter = (((x * 374761393 + y * 668265263) ^ (x * y)) & 255) / 255 - 0.5;
      const idx = (y * S + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.floor(((n1 + jitter * 0.25) * 0.5 + 0.5) * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.floor(((n2 + jitter * 0.25) * 0.5 + 0.5) * 255)));
      d[idx + 2] = 248;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(520, 520);
  return tex;
}

/**
 * Creates the Arabian Sea & Mumbai Harbour water layer using MeshPhysicalMaterial,
 * fine animated coastal ripples, dock polygons, Marine Drive tetrapods,
 * Queen's Necklace coastal lamps, and the 3D peninsula landmass.
 */
export function createWaterLayer(geojson, projection, textureBank) {
  const group = new THREE.Group();
  group.name = 'WaterLayer';

  const { centerX, centerZ } = projection.bounds;
  const normalMap = createFineOceanNormalMap();

  // Arabian Sea & Harbour water plane (fine realistic coastal ripples)
  const seaGeom = new THREE.PlaneGeometry(18000, 18000, 1, 1);
  seaGeom.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d2136,
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
    reflectivity: 0.85,
    normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
  });
  const seaMesh = new THREE.Mesh(seaGeom, seaMat);
  seaMesh.position.set(centerX, -0.45, centerZ);
  seaMesh.receiveShadow = true;
  group.add(seaMesh);

  const features = geojson?.features || [];

  // Solid South Mumbai peninsula landmass (returned separately so Water toggle doesn't hide city ground)
  const landMesh = createPeninsulaLandMesh(features, projection, textureBank);

  const dockGeoms = [];
  const seawallGeoms = [];
  const tetrapodPts = [];
  let dockCount = 0;
  let coastlineCount = 0;

  for (let i = 0; i < features.length; i++) {
    const f = features[i];
    const geom = f?.geometry;
    if (!geom || !geom.coordinates) continue;

    if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polys) {
        const shape = polygonCoordsToShape(poly, projection.project);
        if (!shape) continue;
        const g = new THREE.ShapeGeometry(shape, 1);
        g.rotateX(-Math.PI / 2);
        g.translate(0, -0.01, 0);
        dockGeoms.push(g);
        dockCount++;
      }
    } else if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
      const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
      for (const line of lines) {
        const pts = [];
        let avgLon = 0;
        for (const c of line) {
          if (isValidCoord(c)) {
            pts.push(projection.project(c[0], c[1]));
            avgLon += c[0];
          }
        }
        if (pts.length < 2) continue;
        avgLon /= pts.length;
        const ribbon = buildPolylineRibbon(pts, 4.8, 0.12, 0, 1 / 6);
        if (ribbon) seawallGeoms.push(ribbon);

        // Place Marine Drive coastal tetrapods along the west (Marine Drive) seawall
        if (avgLon < 72.828) {
          for (let k = 0; k < pts.length - 1; k++) {
            const a = pts[k];
            const b = pts[k + 1];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const len = Math.hypot(dx, dz);
            const steps = Math.max(1, Math.floor(len / 4.5));
            for (let s = 0; s < steps; s++) {
              const t = s / steps;
              // Offset slightly seaward (west, -X) from the seawall
              tetrapodPts.push({
                x: a.x + dx * t - 3.6,
                z: a.z + dz * t,
                rot: (k * 1.7 + s * 0.9) % (Math.PI * 2),
              });
            }
          }
        }
        coastlineCount++;
      }
    }
  }

  const mergedDocks = safeMergeGeometries(dockGeoms);
  if (mergedDocks) {
    const dockMat = new THREE.MeshPhysicalMaterial({
      color: 0x456775,
      roughness: 0.18,
      metalness: 0.6,
      clearcoat: 0.85,
      normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
    });
    group.add(new THREE.Mesh(mergedDocks, dockMat));
  }

  const mergedSeawall = safeMergeGeometries(seawallGeoms, { preserveUV: true });
  if (mergedSeawall) {
    const wallMat = textureBank?.materials?.sidewalk || new THREE.MeshStandardMaterial({ color: 0xc2b9aa });
    group.add(new THREE.Mesh(mergedSeawall, wallMat));
  }

  // Marine Drive coastal tetrapods + Queen's Necklace warm golden lamps (InstancedMesh)
  if (tetrapodPts.length > 0) {
    const tetraGeom = new THREE.TetrahedronGeometry(1.45, 0);
    const tetraMat = new THREE.MeshStandardMaterial({
      color: 0x5c6168,
      roughness: 0.92,
      metalness: 0.05,
    });
    const tetraInst = new THREE.InstancedMesh(tetraGeom, tetraMat, tetrapodPts.length);
    tetraInst.castShadow = true;
    tetraInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    tetrapodPts.forEach((p, idx) => {
      dummy.position.set(p.x, -0.05, p.z);
      dummy.rotation.set(p.rot * 0.5, p.rot, p.rot * 0.3);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tetraInst.setMatrixAt(idx, dummy.matrix);
    });
    tetraInst.instanceMatrix.needsUpdate = true;
    group.add(tetraInst);

    // Queen's Necklace golden-amber promenade lamps every ~22m along Marine Drive
    const necklacePts = tetrapodPts.filter((_, idx) => idx % 5 === 0);
    if (necklacePts.length > 0) {
      const poleG = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6).translate(0, 3.1, 0);
      const bulbG = new THREE.SphereGeometry(0.45, 8, 8).translate(0, 6.3, 0);
      const poles = new THREE.InstancedMesh(
        poleG,
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }),
        necklacePts.length
      );
      const bulbs = new THREE.InstancedMesh(
        bulbG,
        new THREE.MeshStandardMaterial({
          color: 0xffc864,
          emissive: 0xff9e2c,
          emissiveIntensity: 1.6,
        }),
        necklacePts.length
      );
      necklacePts.forEach((p, idx) => {
        dummy.position.set(p.x + 5.2, 0.15, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);
        bulbs.setMatrixAt(idx, dummy.matrix);
      });
      poles.instanceMatrix.needsUpdate = true;
      bulbs.instanceMatrix.needsUpdate = true;
      group.add(poles, bulbs);
    }
  }

  // Harbour ferries & boats in Mumbai Harbour (east) and Back Bay (west)
  const boatPositions = [
    { x: centerX + 980, z: centerZ + 120, rot: 0.4 },
    { x: centerX + 1120, z: centerZ - 180, rot: -0.25 },
    { x: centerX + 1060, z: centerZ + 420, rot: 0.8 },
    { x: centerX - 960, z: centerZ + 80, rot: 1.1 },
    { x: centerX - 1080, z: centerZ - 260, rot: 0.3 },
  ];
  const hullGeom = new THREE.BoxGeometry(16, 2.4, 5.2).translate(0, 0.7, 0);
  const cabinGeom = new THREE.BoxGeometry(9.5, 2.2, 3.8).translate(-1.0, 2.8, 0);
  const hullInst = new THREE.InstancedMesh(
    hullGeom,
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5, metalness: 0.3 }),
    boatPositions.length
  );
  const cabinInst = new THREE.InstancedMesh(
    cabinGeom,
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    boatPositions.length
  );
  const bDummy = new THREE.Object3D();
  boatPositions.forEach((b, i) => {
    bDummy.position.set(b.x, -0.45, b.z);
    bDummy.rotation.set(0, b.rot, 0);
    bDummy.scale.set(1, 1, 1);
    bDummy.updateMatrix();
    hullInst.setMatrixAt(i, bDummy.matrix);
    cabinInst.setMatrixAt(i, bDummy.matrix);
  });
  hullInst.instanceMatrix.needsUpdate = true;
  cabinInst.instanceMatrix.needsUpdate = true;
  group.add(hullInst, cabinInst);

  function update(dt) {
    if (normalMap) {
      normalMap.offset.x = (normalMap.offset.x + dt * 0.035) % 1;
      normalMap.offset.y = (normalMap.offset.y + dt * 0.022) % 1;
    }
  }

  return {
    group,
    landMesh,
    material: seaMat,
    update,
    stats: { dockCount, coastlineCount },
  };
}
