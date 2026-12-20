import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import { hashString, safeMergeGeometries } from './geometryUtils.js';
import { isInTestZone } from './mumbaiArchitecture.js';

/**
 * Builds the MUMBAI 2075 Fort Test District & Autonomous Mobility Layer:
 * - Elevated skybridges between tall buildings in Fort 2075 District
 * - Rooftop sky-gardens & vertical greenery on modern towers
 * - Holographic building beacons & simulated telemetry arcs
 * - Digital street kiosks, holo-ad screens & illuminated crossings
 * - Animated autonomous EV Kaali-Peeli taxis, future auto-rickshaws & BEST shuttles
 *   following real mapped road polylines from mumbai_roads.geojson
 */
export function createMumbai2075Layer({ buildings, roads, shops, railway }, projection) {
  const group = new THREE.Group();
  group.name = 'Mumbai2075Layer';

  const dummy = new THREE.Object3D();

  // 1. Collect tall buildings in Fort 2075 Test District for Skybridges, Rooftop Gardens & Holo-Beacons
  const tallDistrictBuildings = [];
  const towerEdgePositions = [];
  const gardenPads = [];
  const holoBeacons = [];

  for (let i = 0; i < (buildings?.features || []).length; i++) {
    const f = buildings.features[i];
    const g = f?.geometry;
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) continue;
    const ring = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0]?.[0];
    if (!ring || ring.length < 3) continue;

    const first = ring[0];
    if (!isValidCoord(first)) continue;
    const inDistrict = isInTestZone(first[0], first[1]);

    const props = f.properties || {};
    const bType = String(props.building || '').toLowerCase();
    if (bType === 'roof' || bType === 'stadium') continue;

    const levels = parseFloat(props['building:levels']);
    const expH = parseFloat(props.height);
    const seed = hashString(props['@id'] || `m75_${i}`);
    const estH = Number.isFinite(expH)
      ? expH
      : Number.isFinite(levels)
        ? levels * 3.5
        : bType === 'commercial' || bType === 'office'
          ? 22 + seed * 24
          : 12 + seed * 14;

    if (!inDistrict && estH < 28) continue;

    let cx = 0;
    let cz = 0;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of ring) {
      if (!isValidCoord(c)) continue;
      const p = projection.project(c[0], c[1]);
      cx += p.x;
      cz += p.z;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    cx /= ring.length;
    cz /= ring.length;

    if (estH >= 22) {
      tallDistrictBuildings.push({ x: cx, z: cz, h: estH, name: props.name || props['@id'] });
      holoBeacons.push({ x: cx, y: estH + 4.5, z: cz });
      // Illuminated vertical & roofline architectural cyan/amber edge accents
      const w = Math.max(4, (maxX - minX) * 0.55);
      const d = Math.max(4, (maxZ - minZ) * 0.55);
      const yTop = estH + 0.3;
      towerEdgePositions.push(
        cx - w * 0.5, yTop, cz - d * 0.5, cx + w * 0.5, yTop, cz - d * 0.5,
        cx + w * 0.5, yTop, cz - d * 0.5, cx + w * 0.5, yTop, cz + d * 0.5,
        cx + w * 0.5, yTop, cz + d * 0.5, cx - w * 0.5, yTop, cz + d * 0.5,
        cx - w * 0.5, yTop, cz + d * 0.5, cx - w * 0.5, yTop, cz - d * 0.5
      );
    }

    if (inDistrict && estH >= 14) {
      gardenPads.push({ x: cx, y: estH + 0.15, z: cz, s: Math.min(8, Math.max(3, (maxX - minX) * 0.35)) });
    }
  }

  // Illuminated Cyan Rooftop Edge Highlights (selective on tall towers only)
  if (towerEdgePositions.length > 0) {
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.Float32BufferAttribute(towerEdgePositions, 3));
    group.add(
      new THREE.LineSegments(
        eg,
        new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.65 })
      )
    );
  }

  // Rooftop Sky-Gardens + Futuristic Solar Canopy Louvers
  if (gardenPads.length > 0) {
    const gPad = new THREE.BoxGeometry(1, 0.45, 1);
    const gMat = new THREE.MeshStandardMaterial({ color: 0x1e5c31, roughness: 0.88 });
    const gInst = new THREE.InstancedMesh(gPad, gMat, gardenPads.length);

    const solarG = new THREE.BoxGeometry(0.95, 0.14, 0.55).rotateX(0.22).translate(0, 0.75, 0);
    const solarMat = new THREE.MeshPhysicalMaterial({
      color: 0x102a4a,
      roughness: 0.12,
      metalness: 0.75,
      clearcoat: 0.9,
    });
    const solarInst = new THREE.InstancedMesh(solarG, solarMat, gardenPads.length);

    gardenPads.forEach((g, idx) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(g.s, 1, g.s);
      dummy.updateMatrix();
      gInst.setMatrixAt(idx, dummy.matrix);
      solarInst.setMatrixAt(idx, dummy.matrix);
    });
    gInst.instanceMatrix.needsUpdate = true;
    solarInst.instanceMatrix.needsUpdate = true;
    group.add(gInst, solarInst);
  }

  // Elevated Skybridges connecting nearby tall towers (distance 22m..68m)
  const skybridges = [];
  const usedPairs = new Set();
  for (let i = 0; i < tallDistrictBuildings.length; i++) {
    for (let j = i + 1; j < tallDistrictBuildings.length; j++) {
      const a = tallDistrictBuildings[i];
      const b = tallDistrictBuildings[j];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      if (dist >= 22 && dist <= 68 && !usedPairs.has(i) && skybridges.length < 18) {
        usedPairs.add(i);
        const y = Math.min(a.h, b.h) * 0.72;
        if (y < 14) continue;
        skybridges.push({
          x: (a.x + b.x) * 0.5,
          y,
          z: (a.z + b.z) * 0.5,
          len: dist,
          angle: Math.atan2(-(b.z - a.z), b.x - a.x),
        });
      }
    }
  }

  if (skybridges.length > 0) {
    const sbBody = new THREE.BoxGeometry(1, 2.6, 3.2);
    const sbGlow = new THREE.BoxGeometry(1, 0.25, 3.35).translate(0, -1.25, 0);
    const sbInst = new THREE.InstancedMesh(
      sbBody,
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.15,
        metalness: 0.65,
        transparent: true,
        opacity: 0.68,
      }),
      skybridges.length
    );
    const glowInst = new THREE.InstancedMesh(
      sbGlow,
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.55,
      }),
      skybridges.length
    );
    skybridges.forEach((sb, idx) => {
      dummy.position.set(sb.x, sb.y, sb.z);
      dummy.rotation.set(0, sb.angle, 0);
      dummy.scale.set(sb.len, 1, 1);
      dummy.updateMatrix();
      sbInst.setMatrixAt(idx, dummy.matrix);
      glowInst.setMatrixAt(idx, dummy.matrix);
    });
    sbInst.instanceMatrix.needsUpdate = true;
    glowInst.instanceMatrix.needsUpdate = true;
    group.add(sbInst, glowInst);
  }

  // 2. Holographic Digital Kiosks & Holo-Signboards at mapped shops in Fort 2075 District
  const holoScreens = [];
  for (const f of shops?.features || []) {
    if (f?.geometry?.type !== 'Point' || !isValidCoord(f.geometry.coordinates)) continue;
    const [lon, lat] = f.geometry.coordinates;
    if (!isInTestZone(lon, lat)) continue;
    const p = projection.project(lon, lat);
    const seed = hashString(f.properties?.['@id'] || `${lon}_${lat}`);
    holoScreens.push({ x: p.x, z: p.z, rot: seed * Math.PI * 2, isAmber: seed > 0.5 });
  }

  if (holoScreens.length > 0) {
    const screenGeom = new THREE.PlaneGeometry(2.6, 1.4);
    const screenMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const screenInst = new THREE.InstancedMesh(screenGeom, screenMat, holoScreens.length);
    const col = new THREE.Color();
    holoScreens.forEach((s, idx) => {
      dummy.position.set(s.x, 4.1, s.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      screenInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(s.isAmber ? 0xff9e2c : 0x00e5ff);
      screenInst.setColorAt(idx, col);
    });
    screenInst.instanceMatrix.needsUpdate = true;
    if (screenInst.instanceColor) screenInst.instanceColor.needsUpdate = true;
    group.add(screenInst);
  }

  // 3. Simulated Telemetry Data Arcs between Landmark Stations (labeled as simulated in HUD)
  const stationPts = [];
  for (const f of railway?.features || []) {
    if (f?.geometry?.type === 'Point' && isValidCoord(f.geometry.coordinates)) {
      stationPts.push(projection.project(f.geometry.coordinates[0], f.geometry.coordinates[1]));
    }
  }
  const arcPositions = [];
  for (let i = 0; i < stationPts.length - 1; i++) {
    const a = stationPts[i];
    const b = stationPts[i + 1];
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const y0 = Math.sin(t0 * Math.PI) * 95 + 12;
      const y1 = Math.sin(t1 * Math.PI) * 95 + 12;
      arcPositions.push(
        a.x + (b.x - a.x) * t0, y0, a.z + (b.z - a.z) * t0,
        a.x + (b.x - a.x) * t1, y1, a.z + (b.z - a.z) * t1
      );
    }
  }
  if (arcPositions.length > 0) {
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(arcPositions, 3));
    group.add(
      new THREE.LineSegments(
        ag,
        new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.32 })
      )
    );
  }

  // 4. Autonomous 2075 Vehicles moving along real mapped road polylines
  const routes = [];
  for (const f of roads?.features || []) {
    if (f?.geometry?.type !== 'LineString') continue;
    const hw = String(f.properties?.highway || '').toLowerCase();
    if (hw !== 'primary' && hw !== 'secondary' && hw !== 'motorway') continue;
    const coords = f.geometry.coordinates;
    if (!coords || coords.length < 2) continue;

    const pts = [];
    let totalLen = 0;
    for (let i = 0; i < coords.length; i++) {
      if (!isValidCoord(coords[i])) continue;
      const p = projection.project(coords[i][0], coords[i][1]);
      if (pts.length > 0) {
        totalLen += Math.hypot(p.x - pts[pts.length - 1].x, p.z - pts[pts.length - 1].z);
      }
      pts.push(p);
    }
    if (pts.length >= 2 && totalLen > 45) {
      routes.push({ pts, totalLen, isMajor: hw === 'primary' || hw === 'motorway' });
    }
  }

  const agents = [];
  for (let r = 0; r < routes.length && agents.length < 180; r++) {
    const rt = routes[r];
    const perRoute = rt.isMajor ? 2 : 1;
    for (let k = 0; k < perRoute; k++) {
      const seed = hashString(`ag_${r}_${k}`);
      const kind = seed < 0.25 ? 'shuttle' : seed < 0.65 ? 'taxi' : 'auto';
      agents.push({
        routeIdx: r,
        progress: (seed + k * 0.5) % 1,
        speed: (kind === 'shuttle' ? 18 : 26) / rt.totalLen,
        dir: k % 2 === 0 ? 1 : -1,
        laneOffset: (k % 2 === 0 ? 1 : -1) * 3.0,
        altitude: (kind === 'shuttle' ? 9.5 : kind === 'taxi' ? 6.5 : 4.2) + seed * 3.0,
        phase: seed * Math.PI * 2,
        kind,
      });
    }
  }

  const taxis = agents.filter((a) => a.kind === 'taxi');
  const autos = agents.filter((a) => a.kind === 'auto');
  const shuttles = agents.filter((a) => a.kind === 'shuttle');

  /**
   * Builds a sculpted aerodynamic vehicle profile extruded across width,
   * with separate tinted glass canopy, accent roof/nacelles, and LED lights.
   */
  const buildAerodynamicProfile = (pts2d, width, bevel = 0.08) => {
    const shape = new THREE.Shape(pts2d.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    g.translate(0, 0, -width * 0.5);
    return g;
  };

  // 1. Futuristic Kaali-Peeli Sky-Taxi (sleek black coupe + yellow roof + glass canopy + 4 hover pods)
  const buildSkyTaxi = () => {
    const body = safeMergeGeometries([
      buildAerodynamicProfile(
        [[-2.05, 0.25], [2.1, 0.25], [2.2, 0.55], [1.45, 0.88], [-1.5, 0.92], [-2.1, 0.65]],
        1.55,
        0.1
      ),
      // 4 corner hover-fan nacelles
      new THREE.CylinderGeometry(0.36, 0.32, 0.26, 12).translate(1.35, 0.22, 0.86),
      new THREE.CylinderGeometry(0.36, 0.32, 0.26, 12).translate(1.35, 0.22, -0.86),
      new THREE.CylinderGeometry(0.36, 0.32, 0.26, 12).translate(-1.35, 0.22, 0.86),
      new THREE.CylinderGeometry(0.36, 0.32, 0.26, 12).translate(-1.35, 0.22, -0.86),
    ]);
    const glass = buildAerodynamicProfile(
      [[-1.35, 0.88], [1.25, 0.86], [0.65, 1.38], [-0.85, 1.38]],
      1.36,
      0.06
    );
    const roof = buildAerodynamicProfile(
      [[-0.88, 1.34], [0.68, 1.34], [0.45, 1.46], [-0.65, 1.46]],
      1.26,
      0.04
    );
    const glow = safeMergeGeometries([
      new THREE.BoxGeometry(0.1, 0.14, 1.3).translate(2.22, 0.52, 0), // front LED bar
      new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).translate(1.35, 0.08, 0.86),
      new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).translate(1.35, 0.08, -0.86),
      new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).translate(-1.35, 0.08, 0.86),
      new THREE.CylinderGeometry(0.26, 0.26, 0.08, 10).translate(-1.35, 0.08, -0.86),
    ]);
    return { body, glass, roof, glow };
  };

  // 2. Futuristic Hover Auto-Rickshaw (teardrop green body + yellow canopy + curved windshield)
  const buildHoverAuto = () => {
    const body = safeMergeGeometries([
      buildAerodynamicProfile(
        [[-1.25, 0.22], [1.35, 0.22], [1.45, 0.58], [0.85, 0.85], [-1.15, 0.85]],
        1.25,
        0.08
      ),
      new THREE.CylinderGeometry(0.28, 0.24, 0.24, 10).translate(1.05, 0.2, 0),
      new THREE.CylinderGeometry(0.3, 0.26, 0.24, 10).translate(-0.95, 0.2, 0.68),
      new THREE.CylinderGeometry(0.3, 0.26, 0.24, 10).translate(-0.95, 0.2, -0.68),
    ]);
    const glass = buildAerodynamicProfile(
      [[-0.95, 0.82], [0.88, 0.82], [0.42, 1.48], [-0.88, 1.48]],
      1.12,
      0.05
    );
    const roof = buildAerodynamicProfile(
      [[-0.95, 1.45], [0.48, 1.45], [0.28, 1.62], [-0.85, 1.62]],
      1.22,
      0.06
    );
    const glow = safeMergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8).rotateZ(Math.PI / 2).translate(1.46, 0.5, 0),
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10).translate(1.05, 0.07, 0),
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10).translate(-0.95, 0.07, 0.68),
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10).translate(-0.95, 0.07, -0.68),
    ]);
    return { body, glass, roof, glow };
  };

  // 3. Autonomous Aerial BEST Transit Shuttle (sloped crimson fuselage + panoramic glass + hover pods)
  const buildSkyShuttle = () => {
    const body = safeMergeGeometries([
      buildAerodynamicProfile(
        [[-4.2, 0.35], [4.2, 0.35], [4.45, 0.95], [3.6, 1.45], [-3.8, 1.45], [-4.3, 0.9]],
        2.25,
        0.12
      ),
      new THREE.CylinderGeometry(0.55, 0.48, 0.38, 12).translate(2.7, 0.3, 1.25),
      new THREE.CylinderGeometry(0.55, 0.48, 0.38, 12).translate(2.7, 0.3, -1.25),
      new THREE.CylinderGeometry(0.55, 0.48, 0.38, 12).translate(-2.7, 0.3, 1.25),
      new THREE.CylinderGeometry(0.55, 0.48, 0.38, 12).translate(-2.7, 0.3, -1.25),
    ]);
    const glass = buildAerodynamicProfile(
      [[-3.7, 1.4], [3.65, 1.4], [2.9, 2.55], [-3.3, 2.55]],
      2.12,
      0.08
    );
    const roof = buildAerodynamicProfile(
      [[-3.35, 2.5], [2.95, 2.5], [2.5, 2.82], [-2.95, 2.82]],
      1.95,
      0.08
    );
    const glow = safeMergeGeometries([
      new THREE.BoxGeometry(0.12, 0.18, 1.9).translate(4.46, 0.85, 0),
      new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).translate(2.7, 0.1, 1.25),
      new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).translate(2.7, 0.1, -1.25),
      new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).translate(-2.7, 0.1, 1.25),
      new THREE.CylinderGeometry(0.42, 0.42, 0.1, 10).translate(-2.7, 0.1, -1.25),
    ]);
    return { body, glass, roof, glow };
  };

  const instantiateFleet = (count, geoms, bodyColor, roofColor, glowColor) => {
    if (count === 0) return null;
    const bodyI = new THREE.InstancedMesh(
      geoms.body,
      new THREE.MeshPhysicalMaterial({
        color: bodyColor,
        roughness: 0.22,
        metalness: 0.65,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      }),
      count
    );
    const glassI = new THREE.InstancedMesh(
      geoms.glass,
      new THREE.MeshPhysicalMaterial({
        color: 0x162b3d,
        roughness: 0.08,
        metalness: 0.85,
        clearcoat: 1.0,
        reflectivity: 1.0,
      }),
      count
    );
    const roofI = new THREE.InstancedMesh(
      geoms.roof,
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.35, metalness: 0.3 }),
      count
    );
    const glowI = new THREE.InstancedMesh(
      geoms.glow,
      new THREE.MeshStandardMaterial({
        color: glowColor,
        emissive: glowColor,
        emissiveIntensity: 0.85,
      }),
      count
    );
    group.add(bodyI, glassI, roofI, glowI);
    return { bodyI, glassI, roofI, glowI };
  };

  const taxiMeshes = instantiateFleet(taxis.length, buildSkyTaxi(), 0x141923, 0xfacc15, 0x38bdf8);
  const autoMeshes = instantiateFleet(autos.length, buildHoverAuto(), 0x0d6e44, 0xfbbf24, 0x00e5ff);
  const shuttleMeshes = instantiateFleet(shuttles.length, buildSkyShuttle(), 0xb91c1c, 0xe2e8f0, 0x38bdf8);

  function sampleRoute(rt, progress, laneOffset) {
    const targetDist = progress * rt.totalLen;
    let acc = 0;
    for (let i = 0; i < rt.pts.length - 1; i++) {
      const a = rt.pts[i];
      const b = rt.pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (acc + len >= targetDist || i === rt.pts.length - 2) {
        const t = len > 0 ? Math.min(1, Math.max(0, (targetDist - acc) / len)) : 0;
        const nx = len > 0 ? -dz / len : 0;
        const nz = len > 0 ? dx / len : 1;
        return {
          x: a.x + dx * t + nx * laneOffset,
          z: a.z + dz * t + nz * laneOffset,
          angle: Math.atan2(-dz, dx),
        };
      }
      acc += len;
    }
    return { x: rt.pts[0].x, z: rt.pts[0].z, angle: 0 };
  }

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    const updateGroup = (list, meshes) => {
      if (!meshes) return;
      for (let i = 0; i < list.length; i++) {
        const ag = list[i];
        ag.progress = (ag.progress + ag.speed * dt * ag.dir + 1) % 1;
        const pose = sampleRoute(routes[ag.routeIdx], ag.progress, ag.laneOffset);
        const hoverY = ag.altitude + Math.sin(elapsed * 2.2 + ag.phase) * 0.35;
        dummy.position.set(pose.x, hoverY, pose.z);
        dummy.rotation.set(0, pose.angle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        meshes.bodyI.setMatrixAt(i, dummy.matrix);
        meshes.glassI.setMatrixAt(i, dummy.matrix);
        meshes.roofI.setMatrixAt(i, dummy.matrix);
        meshes.glowI.setMatrixAt(i, dummy.matrix);
      }
      meshes.bodyI.instanceMatrix.needsUpdate = true;
      meshes.glassI.instanceMatrix.needsUpdate = true;
      meshes.roofI.instanceMatrix.needsUpdate = true;
      meshes.glowI.instanceMatrix.needsUpdate = true;
    };
    updateGroup(taxis, taxiMeshes);
    updateGroup(autos, autoMeshes);
    updateGroup(shuttles, shuttleMeshes);
  }

  // Initial pose
  update(0);

  return {
    group,
    update,
    stats: {
      skybridges: skybridges.length,
      rooftopGardens: gardenPads.length,
      holoScreens: holoScreens.length,
      autonomousVehicles: agents.length,
    },
  };
}
