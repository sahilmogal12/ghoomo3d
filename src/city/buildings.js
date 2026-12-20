import * as THREE from 'three';
import {
  applyVertexColor,
  computeRingArea,
  hashString,
  polygonCoordsToShape,
  safeMergeGeometries,
} from './geometryUtils.js';
import {
  buildMumbaiBuildingDetails,
  classifyMumbaiBuilding,
  isInTestZone,
} from './mumbaiArchitecture.js';
import { createWankhedeStadium, createWankhedeSurroundings } from './wankhedeStadium.js';
import { createPhotorealTestDistrict } from './photorealDistrict.js';

function parseNumericTag(val) {
  if (val === undefined || val === null) return null;
  const match = String(val).match(/[-+]?\d*\.?\d+/);
  if (!match) return null;
  const num = parseFloat(match[0]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function resolveBuildingHeight(props, areaSqM, seed) {
  const explicitHeight = parseNumericTag(props?.height);
  if (explicitHeight) return Math.min(Math.max(explicitHeight, 3.5), 260);

  const levels = parseNumericTag(props?.['building:levels']);
  if (levels) return Math.min(Math.max(levels * 3.5, 4), 240);

  const bType = String(props?.building || '').toLowerCase();
  let minH = 9;
  let maxH = 22;

  if (bType === 'commercial' || bType === 'office' || bType === 'hotel') {
    minH = 18;
    maxH = 48;
  } else if (bType === 'apartments' || bType === 'residential') {
    minH = 12;
    maxH = 32;
  } else if (bType === 'university' || bType === 'public' || bType === 'civic' || bType === 'train_station') {
    minH = 15;
    maxH = 30;
  } else if (bType === 'stadium') {
    minH = 16;
    maxH = 22;
  } else if (bType === 'kiosk' || bType === 'shed' || bType === 'hut') {
    minH = 3.5;
    maxH = 6.5;
  } else if (areaSqM > 1800) {
    minH = 16;
    maxH = 38;
  } else if (areaSqM < 140) {
    minH = 6;
    maxH = 14;
  }

  return minH + seed * (maxH - minH);
}

/**
 * Selects the PBR facade category from the Mumbai architectural style.
 */
function selectFacadeCategory(archStyle, height) {
  if (archStyle === 'victorian_colonial') return 'brick';
  if (archStyle === 'modern_commercial' && height >= 24) return 'glassTower';
  if (archStyle === 'modern_commercial' || archStyle === 'weathered_concrete') return 'concrete';
  if (archStyle === 'dense_apartment' || archStyle === 'chawl') return 'plaster';
  return 'painted';
}

/**
 * Splits an extruded building geometry into:
 * - wallGeom: vertical wall triangles with distortion-free Euclidean wall-tangent UVs (12.8m = 4 floors)
 * - roofGeom: horizontal roof/cap triangles mapped cleanly to solid concrete roof UVs
 */
function splitWallAndRoofGeometry(geom, baseY, seed) {
  const nonIndexed = geom.index ? geom.toNonIndexed() : geom;
  const pos = nonIndexed.attributes.position;
  const norm = nonIndexed.attributes.normal;
  const col = nonIndexed.attributes.color;

  const wallPos = [], wallNorm = [], wallUv = [], wallCol = [];
  const roofPos = [], roofNorm = [], roofUv = [], roofCol = [];

  const wallScale = 1 / 12.8;
  const roofScale = 1 / 8.0;
  const uOffset = Math.floor(seed * 4) * 0.25;

  for (let i = 0; i < pos.count; i += 3) {
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const isRoof = Math.abs(ny) > 0.65;

    if (isRoof) {
      for (let v = 0; v < 3; v++) {
        const idx = i + v;
        const x = pos.getX(idx), y = pos.getY(idx), z = pos.getZ(idx);
        roofPos.push(x, y, z);
        roofNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
        roofUv.push(x * roofScale, z * roofScale);
        if (col) roofCol.push(col.getX(idx) * 0.85, col.getY(idx) * 0.85, col.getZ(idx) * 0.85);
      }
    } else {
      // Average horizontal normal of the wall triangle to compute true tangent direction
      const nx = norm.getX(i);
      const nz = norm.getZ(i);
      const lenXZ = Math.hypot(nx, nz) || 1;
      const tx = -nz / lenXZ;
      const tz = nx / lenXZ;

      for (let v = 0; v < 3; v++) {
        const idx = i + v;
        const x = pos.getX(idx), y = pos.getY(idx), z = pos.getZ(idx);
        const alongWall = x * tx + z * tz;
        wallPos.push(x, y, z);
        wallNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
        wallUv.push(alongWall * wallScale + uOffset, (y - baseY) * wallScale);
        if (col) wallCol.push(col.getX(idx), col.getY(idx), col.getZ(idx));
      }
    }
  }

  nonIndexed.dispose();

  const buildBuf = (p, n, u, c) => {
    if (p.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    if (c.length > 0) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  };

  return {
    wallGeom: buildBuf(wallPos, wallNorm, wallUv, wallCol),
    roofGeom: buildBuf(roofPos, roofNorm, roofUv, roofCol),
  };
}

/**
 * Generates the 3D Mumbai buildings layer using multi-material PBR facades
 * (concrete, brick, plaster, painted), stepped crowns, and rooftop structures.
 */
export function createBuildingsLayer(geojson, projection, textureBank) {
  const group = new THREE.Group();
  group.name = 'BuildingsLayer';

  const features = geojson?.features || [];
  const buckets = {
    glassTower: [],
    concrete: [],
    brick: [],
    plaster: [],
    painted: [],
    roofSlab: [],
  };
  const existingTestBuckets = {
    glassTower: [],
    concrete: [],
    brick: [],
    plaster: [],
    painted: [],
    roofSlab: [],
  };
  const photorealWallGeoms = [];
  const photorealRoofGeoms = [];
  const rooftopUnits = [];
  const rooftopBeacons = [];
  const heritageDomes = [];
  const pitchedRoofs = [];
  const detailBuildings = [];
  const photorealBuildings = [];
  const buildingRecords = [];
  let renderedCount = 0;
  let skippedNonPoly = 0;
  let verifiedStyleCount = 0;
  let inferredStyleCount = 0;
  let wankhedeCenter = null;

  const tempColor = new THREE.Color();

  for (let i = 0; i < features.length; i++) {
    const f = features[i];
    const geom = f?.geometry;
    if (!geom || !geom.coordinates) {
      skippedNonPoly++;
      continue;
    }

    const polygonList =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
          ? geom.coordinates
          : null;

    if (!polygonList) {
      skippedNonPoly++;
      continue;
    }

    const props = f.properties || {};
    const bType = String(props?.building || '').toLowerCase();
    const seed = hashString(props['@id'] || `b_${i}`);
    const minLevel = parseNumericTag(props['building:min_level']) || 0;
    let baseElevation = minLevel * 3.5;

    // Dedicated landmark model for Wankhede Stadium (relation/7432173) + surrounding sports grounds
    if (props['@id'] === 'relation/7432173' && geom.type === 'Polygon') {
      const wankhede = createWankhedeStadium(geom.coordinates, projection);
      if (wankhede) {
        group.add(wankhede.group);
        group.add(createWankhedeSurroundings(projection));
        wankhedeCenter = wankhede.center;
        renderedCount++;
        verifiedStyleCount++;
        continue;
      }
    }

    // Keep auxiliary Hockey stand clean (rendered by WankhedeSurroundings)
    if (props['@id'] === 'way/511774434') {
      continue;
    }

    for (let p = 0; p < polygonList.length; p++) {
      const shape = polygonCoordsToShape(polygonList[p], projection.project);
      if (!shape) continue;

      const pts = shape.getPoints();
      const area = computeRingArea(pts);
      if (area < 2) continue;

      let height = resolveBuildingHeight(props, area, seed);
      if (bType === 'roof') {
        baseElevation = Math.max(baseElevation, 7.5);
        height = baseElevation + 2.2;
      }

      const extrudeHeight = Math.max(height - baseElevation, 2.2);

      let extruded;
      try {
        extruded = new THREE.ExtrudeGeometry(shape, {
          depth: extrudeHeight,
          bevelEnabled: false,
          steps: 1,
          curveSegments: 2,
        });
      } catch {
        continue;
      }

      extruded.rotateX(-Math.PI / 2);
      if (baseElevation > 0) {
        extruded.translate(0, baseElevation, 0);
      }

      const { style: archStyle, verified } =
        props?.['building:colour'] === 'white' && bType === 'train_station'
          ? { style: 'modern_commercial', verified: true }
          : classifyMumbaiBuilding(props, area, height, seed);
      if (verified) verifiedStyleCount++;
      else inferredStyleCount++;

      const category = selectFacadeCategory(archStyle, height);

      // Authentic Indian Mumbai tonal palette per architectural style
      const shade = 0.84 + seed * 0.16;
      if (archStyle === 'victorian_colonial') {
        tempColor.setRGB(shade * 1.0, shade * 0.92, shade * 0.78); // Honey Porbandar sandstone
      } else if (category === 'glassTower') {
        tempColor.setRGB(shade * 0.85, shade * 0.96, shade * 1.08); // Reflective glass curtain wall
      } else if (archStyle === 'chawl') {
        tempColor.setRGB(shade * 0.98, shade * 0.85, shade * 0.72); // Terracotta / warm ochre
      } else if (archStyle === 'weathered_concrete') {
        tempColor.setRGB(shade * 0.88, shade * 0.86, shade * 0.82); // Weathered concrete
      } else if (category === 'painted') {
        tempColor.setHSL(0.09 + (seed - 0.5) * 0.08, 0.22, 0.78 + (seed - 0.5) * 0.08); // Warm pastel Indian plaster
      } else {
        tempColor.setRGB(shade * 0.98, shade * 0.94, shade * 0.88); // Marine Drive cream Art-Deco
      }
      applyVertexColor(extruded, tempColor);

      const firstCoord = polygonList[p]?.[0]?.[0];
      const inDistrict = Boolean(firstCoord && isInTestZone(firstCoord[0], firstCoord[1]) && bType !== 'roof');

      const { wallGeom, roofGeom } = splitWallAndRoofGeometry(extruded, baseElevation, seed);
      if (inDistrict) {
        if (wallGeom) {
          existingTestBuckets[category].push(wallGeom.clone());
          photorealWallGeoms.push(wallGeom);
        }
        if (roofGeom) {
          existingTestBuckets.roofSlab.push(roofGeom.clone());
          photorealRoofGeoms.push(roofGeom);
        }
      } else {
        if (wallGeom) buckets[category].push(wallGeom);
        if (roofGeom) buckets.roofSlab.push(roofGeom);
      }
      renderedCount++;

      // Queue building for modeled 3D architectural details
      if (bType !== 'roof' && area > 20) {
        const rec = {
          pts,
          baseY: baseElevation,
          height,
          style: archStyle,
          seed,
          inTestZone: inDistrict,
        };
        if (inDistrict) photorealBuildings.push(rec);
        else detailBuildings.push(rec);
      }

      let cx = 0;
      let cz = 0;
      let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
      for (let k = 0; k < pts.length; k++) {
        const px = pts[k].x;
        const pz = -pts[k].y;
        cx += px;
        cz += pz;
        if (px < bMinX) bMinX = px;
        if (px > bMaxX) bMaxX = px;
        if (pz < bMinZ) bMinZ = pz;
        if (pz > bMaxZ) bMaxZ = pz;
      }
      cx /= pts.length;
      cz /= pts.length;

      buildingRecords.push({
        cx,
        cz,
        minX: bMinX,
        maxX: bMaxX,
        minZ: bMinZ,
        maxZ: bMaxZ,
        height: Math.round(height),
        style: archStyle,
        verified,
        props,
      });

      // Stepped upper penthouse/crown tier for taller structures
      if (shape.holes.length === 0 && height >= 24 && area >= 300 && bType !== 'roof') {
        const crownScale = 0.62;
        const crownPts = pts.map(
          (pt) => new THREE.Vector2(cx + (pt.x - cx) * crownScale, -cz + (pt.y + cz) * crownScale)
        );
        const crownShape = new THREE.Shape(crownPts);
        const crownH = 3.2 + seed * 3.5;
        try {
          let crownGeom = new THREE.ExtrudeGeometry(crownShape, {
            depth: crownH,
            bevelEnabled: false,
            steps: 1,
          });
          crownGeom.rotateX(-Math.PI / 2);
          crownGeom.translate(0, height, 0);
          tempColor.multiplyScalar(0.9);
          applyVertexColor(crownGeom, tempColor);
          const crownSplit = splitWallAndRoofGeometry(crownGeom, height, seed + 0.15);
          if (crownSplit.wallGeom) buckets[category].push(crownSplit.wallGeom);
          if (crownSplit.roofGeom) buckets.roofSlab.push(crownSplit.roofGeom);
          height += crownH;
        } catch {
          // Skip invalid crown
        }
      }

      if (shape.holes.length === 0 && bType !== 'roof' && area > 120 && height > 10) {
        rooftopUnits.push({ x: cx, y: height, z: cz, seed });
        if (height > 28) {
          rooftopBeacons.push({ x: cx, y: height + 1.8, z: cz });
        }
      }

      // Sculpted terracotta roofs & Indo-Saracenic / Victorian domes on heritage landmarks
      // Skip buildings explicitly tagged roof:shape = flat (e.g. Churchgate Station)
      if (archStyle === 'victorian_colonial' && bType !== 'roof' && props?.['roof:shape'] !== 'flat' && area > 150) {
        // Align roof to longest edge of building footprint
        let longestLen = 0;
        let domAngle = 0;
        for (let k = 0; k < pts.length; k++) {
          const a = pts[k];
          const b = pts[(k + 1) % pts.length];
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d > longestLen) {
            longestLen = d;
            domAngle = Math.atan2(b.y - a.y, b.x - a.x);
          }
        }
        const radius = Math.min(Math.sqrt(area) * 0.22, 9.5);
        if (
          bType === 'cathedral' ||
          bType === 'train_station' ||
          bType === 'university' ||
          bType === 'clock_tower' ||
          props?.amenity === 'library' ||
          props?.amenity === 'post_office' ||
          props?.historic
        ) {
          heritageDomes.push({ x: cx, y: height, z: cz, radius });
        } else {
          pitchedRoofs.push({ x: cx, y: height, z: cz, radius: radius * 1.45, rot: domAngle + Math.PI * 0.25 });
        }
      }
    }
  }

  // Merge each PBR material bucket into a single draw call
  for (const [cat, geoms] of Object.entries(buckets)) {
    const merged = safeMergeGeometries(geoms, { preserveUV: true });
    if (!merged) continue;
    const mat = textureBank?.materials?.[cat] || new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Instanced rooftop HVAC units using PBR metal material
  if (rooftopUnits.length > 0) {
    const hvacGeom = new THREE.BoxGeometry(3.2, 1.5, 2.4);
    hvacGeom.translate(0, 0.75, 0);
    const hvacMat = textureBank?.materials?.metal || new THREE.MeshStandardMaterial({ color: 0x334155 });
    const hvacInst = new THREE.InstancedMesh(hvacGeom, hvacMat, rooftopUnits.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rooftopUnits.length; i++) {
      const u = rooftopUnits[i];
      const s = 0.7 + u.seed * 0.7;
      dummy.position.set(u.x, u.y, u.z);
      dummy.rotation.set(0, u.seed * Math.PI, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      hvacInst.setMatrixAt(i, dummy.matrix);
    }
    hvacInst.instanceMatrix.needsUpdate = true;
    group.add(hvacInst);
  }

  if (rooftopBeacons.length > 0) {
    const bGeom = new THREE.CylinderGeometry(0.12, 0.2, 3.6, 6);
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.1,
    });
    const bInst = new THREE.InstancedMesh(bGeom, bMat, rooftopBeacons.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < rooftopBeacons.length; i++) {
      const b = rooftopBeacons[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    bInst.instanceMatrix.needsUpdate = true;
    group.add(bInst);
  }

  // Sculpted Indo-Saracenic / Victorian domes on heritage landmarks
  if (heritageDomes.length > 0) {
    const drumGeom = new THREE.CylinderGeometry(0.9, 1.0, 0.7, 14).translate(0, 0.35, 0);
    const domeGeom = new THREE.SphereGeometry(0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.68, 0);
    const spireGeom = new THREE.ConeGeometry(0.12, 0.85, 8).translate(0, 1.85, 0);

    const drumInst = new THREE.InstancedMesh(
      drumGeom,
      new THREE.MeshStandardMaterial({ color: 0xd8cab2, roughness: 0.85 }),
      heritageDomes.length
    );
    const domeInst = new THREE.InstancedMesh(
      domeGeom,
      new THREE.MeshStandardMaterial({ color: 0x8f3a2c, roughness: 0.65, metalness: 0.15 }),
      heritageDomes.length
    );
    const spireInst = new THREE.InstancedMesh(
      spireGeom,
      new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.35, metalness: 0.75 }),
      heritageDomes.length
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < heritageDomes.length; i++) {
      const d = heritageDomes[i];
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(d.radius, d.radius, d.radius);
      dummy.updateMatrix();
      drumInst.setMatrixAt(i, dummy.matrix);
      domeInst.setMatrixAt(i, dummy.matrix);
      spireInst.setMatrixAt(i, dummy.matrix);
    }
    drumInst.instanceMatrix.needsUpdate = true;
    domeInst.instanceMatrix.needsUpdate = true;
    spireInst.instanceMatrix.needsUpdate = true;
    group.add(drumInst, domeInst, spireInst);
  }

  // Terracotta hipped/pitched roofs on smaller heritage buildings
  if (pitchedRoofs.length > 0) {
    const roofGeom = new THREE.ConeGeometry(1.0, 0.55, 4).translate(0, 0.27, 0);
    const roofInst = new THREE.InstancedMesh(
      roofGeom,
      new THREE.MeshStandardMaterial({ color: 0x9a4432, roughness: 0.82 }),
      pitchedRoofs.length
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pitchedRoofs.length; i++) {
      const r = pitchedRoofs[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.rot, 0);
      dummy.scale.set(r.radius, r.radius, r.radius);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);
    }
    roofInst.instanceMatrix.needsUpdate = true;
    group.add(roofInst);
  }

  // Add modeled 3D Mumbai architectural details for the rest of the city
  if (detailBuildings.length > 0) {
    group.add(buildMumbaiBuildingDetails(detailBuildings, textureBank));
  }

  // A/B Comparison Groups for the Fort Test District
  const existingDistrictGroup = new THREE.Group();
  existingDistrictGroup.name = 'ExistingTestDistrict';
  for (const [cat, geoms] of Object.entries(existingTestBuckets)) {
    const merged = safeMergeGeometries(geoms, { preserveUV: true });
    if (!merged) continue;
    const mat = textureBank?.materials?.[cat] || new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    existingDistrictGroup.add(mesh);
  }
  if (photorealBuildings.length > 0) {
    existingDistrictGroup.add(buildMumbaiBuildingDetails(photorealBuildings, textureBank));
  }
  existingDistrictGroup.visible = false;
  group.add(existingDistrictGroup);

  const photorealDistrictGroup = new THREE.Group();
  photorealDistrictGroup.name = 'PhotorealTestDistrictWrapper';
  const mergedPhWalls = safeMergeGeometries(photorealWallGeoms, { preserveUV: true });
  if (mergedPhWalls) {
    const m = new THREE.Mesh(
      mergedPhWalls,
      textureBank?.materials?.photorealWall || new THREE.MeshStandardMaterial({ vertexColors: true })
    );
    m.castShadow = true;
    m.receiveShadow = true;
    photorealDistrictGroup.add(m);
  }
  const mergedPhRoofs = safeMergeGeometries(photorealRoofGeoms, { preserveUV: true });
  if (mergedPhRoofs) {
    const m = new THREE.Mesh(
      mergedPhRoofs,
      textureBank?.materials?.roofSlab || new THREE.MeshStandardMaterial({ vertexColors: true })
    );
    m.castShadow = true;
    m.receiveShadow = true;
    photorealDistrictGroup.add(m);
  }
  const photorealRes = createPhotorealTestDistrict(photorealBuildings, textureBank);
  photorealDistrictGroup.add(photorealRes.group);
  group.add(photorealDistrictGroup);

  function setComparisonMode(mode) {
    const showPhotoreal = mode === 'photoreal';
    photorealDistrictGroup.visible = showPhotoreal;
    existingDistrictGroup.visible = !showPhotoreal;
  }

  return {
    group,
    wankhedeCenter,
    buildingRecords,
    setComparisonMode,
    photorealStats: photorealRes.stats,
    stats: {
      renderedCount,
      skippedNonPoly,
      verifiedStyleCount,
      inferredStyleCount,
      testZoneCount: photorealBuildings.length,
    },
  };
}
