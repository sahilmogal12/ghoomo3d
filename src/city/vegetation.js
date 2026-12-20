import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import { hashString, polygonCoordsToShape, safeMergeGeometries } from './geometryUtils.js';

/**
 * Creates the parks (polygons), multi-tier mapped street trees,
 * and coastal Coconut Palm Trees along the mapped Marine Drive / park perimeters.
 */
export function createVegetationLayer(parksGeojson, treesGeojson, projection, textureBank, waterGeojson, roadsGeojson) {
  const group = new THREE.Group();
  group.name = 'VegetationLayer';

  // 1. Parks
  const parkFeatures = parksGeojson?.features || [];
  const parkGeoms = [];
  const borderPositions = [];
  const parkPalmPts = [];
  let parkCount = 0;

  for (let i = 0; i < parkFeatures.length; i++) {
    const f = parkFeatures[i];
    const geom = f?.geometry;
    if (!geom || !geom.coordinates) continue;
    const polys =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : null;
    if (!polys) continue;

    for (const poly of polys) {
      const shape = polygonCoordsToShape(poly, projection.project);
      if (!shape) continue;
      const g = new THREE.ShapeGeometry(shape, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.05, 0);
      const pos = g.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let u = 0; u < pos.count; u++) {
        uvs[u * 2] = pos.getX(u) / 8;
        uvs[u * 2 + 1] = pos.getZ(u) / 8;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      parkGeoms.push(g);
      parkCount++;

      const pts = shape.getPoints();
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k];
        const b = pts[(k + 1) % pts.length];
        borderPositions.push(a.x, 0.11, -a.y, b.x, 0.11, -b.y);
        if (k % 2 === 0) {
          parkPalmPts.push({ x: (a.x + b.x) * 0.5, z: -(a.y + b.y) * 0.5, seed: hashString(`pk_${i}_${k}`) });
        }
      }
    }
  }

  const mergedParks = safeMergeGeometries(parkGeoms, { preserveUV: true });
  if (mergedParks) {
    const parkMat = textureBank?.materials?.foliage || new THREE.MeshStandardMaterial({
      color: 0x3b6939,
      roughness: 0.9,
      metalness: 0.04,
    });
    const parkMesh = new THREE.Mesh(mergedParks, parkMat);
    parkMesh.receiveShadow = true;
    group.add(parkMesh);
  }

  if (borderPositions.length > 0) {
    const borderGeom = new THREE.BufferGeometry();
    borderGeom.setAttribute('position', new THREE.Float32BufferAttribute(borderPositions, 3));
    const borderMat = new THREE.LineBasicMaterial({
      color: 0x5f7d52,
      transparent: true,
      opacity: 0.45,
    });
    group.add(new THREE.LineSegments(borderGeom, borderMat));
  }

  // 2. Mapped Trees + Avenue & Park Canopy Trees (Multi-cluster organic rain/banyan trees)
  const treeFeatures = treesGeojson?.features || [];
  const treePoints = [];
  for (let i = 0; i < treeFeatures.length; i++) {
    const f = treeFeatures[i];
    if (f?.geometry?.type === 'Point' && isValidCoord(f.geometry.coordinates)) {
      const p = projection.project(f.geometry.coordinates[0], f.geometry.coordinates[1]);
      const seed = hashString(f.properties?.['@id'] || `tree_${i}`);
      treePoints.push({ x: p.x, z: p.z, seed });
    }
  }

  // Add realistic avenue rain-trees along residential/tertiary sidewalks & around Wankhede/Maidans
  for (const f of roadsGeojson?.features || []) {
    if (f?.geometry?.type !== 'LineString') continue;
    const hw = String(f.properties?.highway || '').toLowerCase();
    if (hw !== 'tertiary' && hw !== 'residential' && hw !== 'secondary') continue;
    const coords = f.geometry.coordinates;
    for (let i = 0; i < coords.length - 1; i++) {
      const c0 = coords[i];
      const c1 = coords[i + 1];
      if (!isValidCoord(c0) || !isValidCoord(c1)) continue;
      const a = projection.project(c0[0], c0[1]);
      const b = projection.project(c1[0], c1[1]);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 16) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const offset = hw === 'secondary' ? 6.2 : 4.6;
      const stepCount = Math.min(4, Math.floor(len / 24));
      for (let k = 0; k < stepCount; k++) {
        const seed = hashString(`av_${f.properties?.['@id']}_${i}_${k}`);
        if (seed < 0.18) continue;
        const t = (k + 0.5) / stepCount;
        const side = seed > 0.58 ? 1 : -1;
        treePoints.push({
          x: a.x + dx * t + nx * offset * side,
          z: a.z + dz * t + nz * offset * side,
          seed,
        });
      }
    }
  }

  if (treePoints.length > 0) {
    const trunkGeom = new THREE.CylinderGeometry(0.18, 0.36, 3.2, 7).translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 0.92 });

    const canopyGeom = safeMergeGeometries([
      new THREE.IcosahedronGeometry(2.1, 1).scale(1.15, 0.8, 1.15).translate(0, 3.8, 0),
      new THREE.IcosahedronGeometry(1.5, 1).translate(0.9, 4.4, 0.5),
      new THREE.IcosahedronGeometry(1.4, 1).translate(-0.8, 4.3, -0.6),
    ]);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.04 });

    const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, treePoints.length);
    const canopies = new THREE.InstancedMesh(canopyGeom, canopyMat, treePoints.length);
    trunks.castShadow = true;
    canopies.castShadow = true;
    canopies.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < treePoints.length; i++) {
      const t = treePoints[i];
      const scale = 0.8 + t.seed * 0.7;
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.seed * Math.PI * 2, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.30 + (t.seed - 0.5) * 0.04, 0.38, 0.17 + t.seed * 0.06);
      canopies.setColorAt(i, color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    group.add(trunks, canopies);
  }

  // 3. Coastal Coconut Palms along Marine Drive Promenade + Park borders
  const palmPts = [...parkPalmPts];
  for (const f of waterGeojson?.features || []) {
    if (f?.geometry?.type !== 'LineString') continue;
    const coords = f.geometry.coordinates;
    const avgLon = coords.reduce((s, c) => s + c[0], 0) / coords.length;
    if (avgLon >= 72.828) continue;
    for (let i = 0; i < coords.length - 1; i++) {
      const a = projection.project(coords[i][0], coords[i][1]);
      const b = projection.project(coords[i + 1][0], coords[i + 1][1]);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const count = Math.max(1, Math.floor(len / 34));
      for (let k = 0; k < count; k++) {
        const t = k / count;
        palmPts.push({
          x: a.x + dx * t + 6.5,
          z: a.z + dz * t,
          seed: hashString(`palm_${i}_${k}`),
        });
      }
    }
  }

  if (palmPts.length > 0) {
    const pTrunkGeom = safeMergeGeometries([
      new THREE.CylinderGeometry(0.18, 0.28, 4.5, 6).translate(0, 2.25, 0),
      new THREE.CylinderGeometry(0.13, 0.18, 4.2, 6).rotateZ(0.08).translate(0.18, 6.4, 0),
    ]);
    const frondParts = [];
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frond = new THREE.BoxGeometry(0.65, 0.08, 3.2)
        .rotateX(0.32)
        .translate(0, 8.2, 1.5)
        .rotateY(ang);
      frondParts.push(frond);
    }
    const pFrondGeom = safeMergeGeometries(frondParts);

    const pTrunks = new THREE.InstancedMesh(
      pTrunkGeom,
      new THREE.MeshStandardMaterial({ color: 0x6b5848, roughness: 0.92 }),
      palmPts.length
    );
    const pFronds = new THREE.InstancedMesh(
      pFrondGeom,
      new THREE.MeshStandardMaterial({ color: 0x254220, roughness: 0.85 }),
      palmPts.length
    );
    pTrunks.castShadow = true;
    pFronds.castShadow = true;

    const dummy = new THREE.Object3D();
    palmPts.forEach((p, i) => {
      const s = 0.8 + p.seed * 0.45;
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.seed * Math.PI * 2, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      pFronds.setMatrixAt(i, dummy.matrix);
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pFronds.instanceMatrix.needsUpdate = true;
    group.add(pTrunks, pFronds);
  }

  return {
    group,
    stats: {
      parkCount,
      treeCount: treePoints.length + palmPts.length,
    },
  };
}
