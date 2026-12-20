import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import { buildPolylineRibbon, polygonCoordsToShape, safeMergeGeometries } from './geometryUtils.js';
import { buildMumbaiStreetAssets } from './mumbaiStreetAssets.js';

/**
 * Creates the Railway layer (tracks + stations) and detailed Street Infrastructure layer
 * (3-light traffic signals, bent-mast street lamps, cantilevered bus shelters, shopfronts, bridges).
 */
export function createInfrastructureLayers(
  { railway, roads, footpaths, trafficSignals, streetLamps, busStops, shops, bridges },
  projection,
  textureBank
) {
  const railwayGroup = new THREE.Group();
  railwayGroup.name = 'RailwayLayer';

  const infraGroup = new THREE.Group();
  infraGroup.name = 'StreetInfrastructureLayer';

  // --- 1. RAILWAY (Raised Ballast + Concrete Sleepers + Twin 3D Steel Rails + OHE Catenary + Local Trains) ---
  const railFeatures = railway?.features || [];
  const ballastGeoms = [];
  const sleeperPts = [];
  const railSegments = [];
  const oheMasts = [];
  const trainCoaches = [];
  const stationPoints = [];
  let trackCount = 0;

  for (let i = 0; i < railFeatures.length; i++) {
    const f = railFeatures[i];
    const geom = f?.geometry;
    if (!geom || !geom.coordinates) continue;
    const isSubway = f.properties?.railway === 'subway';

    if (geom.type === 'Point' && isValidCoord(geom.coordinates)) {
      stationPoints.push(projection.project(geom.coordinates[0], geom.coordinates[1]));
      continue;
    }

    const lines =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
          ? geom.coordinates
          : null;
    if (!lines) continue;

    for (const line of lines) {
      const pts = [];
      for (const c of line) {
        if (isValidCoord(c)) pts.push(projection.project(c[0], c[1]));
      }
      if (pts.length < 2) continue;

      const y = isSubway ? 0.08 : 0.36;
      const ballast = buildPolylineRibbon(pts, isSubway ? 2.6 : 3.8, y);
      if (ballast) ballastGeoms.push(ballast);

      if (!isSubway) {
        let mastDist = 0;
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k];
          const b = pts[k + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const len = Math.hypot(dx, dz);
          if (len < 0.5) continue;
          const angle = Math.atan2(-dz, dx);
          const nx = -dz / len;
          const nz = dx / len;
          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;

          // Twin steel rails (gauge ~1.676m Indian Broad Gauge)
          railSegments.push({ x: mx + nx * 0.84, y: y + 0.16, z: mz + nz * 0.84, len, angle });
          railSegments.push({ x: mx - nx * 0.84, y: y + 0.16, z: mz - nz * 0.84, len, angle });

          // Concrete railway sleepers every 2.4m
          const sCount = Math.min(80, Math.max(1, Math.floor(len / 2.4)));
          for (let s = 0; s < sCount; s++) {
            const t = (s + 0.5) / sCount;
            sleeperPts.push({ x: a.x + dx * t, y: y + 0.07, z: a.z + dz * t, angle });
          }

          // Overhead Equipment (OHE) catenary masts every 65m
          mastDist += len;
          if (mastDist >= 65) {
            mastDist = 0;
            oheMasts.push({ x: mx + nx * 2.1, y: 0, z: mz + nz * 2.1, angle });
          }

          // Place Mumbai Suburban EMU Local Train coaches along select straight track segments
          if (i % 7 === 1 && k === 0 && len >= 22 && trainCoaches.length < 48) {
            const coachCount = Math.min(6, Math.floor(len / 20));
            for (let c = 0; c < coachCount; c++) {
              const t = (c + 0.5) / coachCount;
              trainCoaches.push({
                x: a.x + dx * t,
                y: y + 0.25,
                z: a.z + dz * t,
                angle,
              });
            }
          }
        }
      }
      trackCount++;
    }
  }

  const mergedBallast = safeMergeGeometries(ballastGeoms);
  if (mergedBallast) {
    const ballastMesh = new THREE.Mesh(
      mergedBallast,
      new THREE.MeshStandardMaterial({ color: 0x7c756b, roughness: 0.94, metalness: 0.05 })
    );
    ballastMesh.receiveShadow = true;
    railwayGroup.add(ballastMesh);
  }

  if (sleeperPts.length > 0) {
    const sleeperGeom = new THREE.BoxGeometry(0.28, 0.14, 2.5);
    const sleeperInst = new THREE.InstancedMesh(
      sleeperGeom,
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 }),
      sleeperPts.length
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperPts.length; i++) {
      const s = sleeperPts[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, dummy.matrix);
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    railwayGroup.add(sleeperInst);
  }

  if (railSegments.length > 0) {
    const railGeom = new THREE.BoxGeometry(1, 0.18, 0.22);
    const railInst = new THREE.InstancedMesh(
      railGeom,
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.88 }),
      railSegments.length
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < railSegments.length; i++) {
      const r = railSegments[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.angle, 0);
      dummy.scale.set(r.len, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(i, dummy.matrix);
    }
    railInst.instanceMatrix.needsUpdate = true;
    railwayGroup.add(railInst);
  }

  if (oheMasts.length > 0) {
    const oheGeom = safeMergeGeometries([
      new THREE.BoxGeometry(0.22, 6.8, 0.22).translate(0, 3.4, 0),
      new THREE.BoxGeometry(0.16, 0.16, 2.5).translate(0, 6.2, -1.15),
    ]);
    const oheInst = new THREE.InstancedMesh(
      oheGeom,
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.78 }),
      oheMasts.length
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < oheMasts.length; i++) {
      const m = oheMasts[i];
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(0, m.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      oheInst.setMatrixAt(i, dummy.matrix);
    }
    oheInst.instanceMatrix.needsUpdate = true;
    railwayGroup.add(oheInst);
  }

  if (stationPoints.length > 0) {
    const stBaseGeom = new THREE.CylinderGeometry(7, 8, 1.8, 6);
    stBaseGeom.translate(0, 0.9, 0);
    const stMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.6,
    });
    const stInst = new THREE.InstancedMesh(stBaseGeom, stMat, stationPoints.length);
    const dummy = new THREE.Object3D();
    stationPoints.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.updateMatrix();
      stInst.setMatrixAt(idx, dummy.matrix);
    });
    stInst.instanceMatrix.needsUpdate = true;
    railwayGroup.add(stInst);
  }

  // Mumbai Suburban EMU Local Train Coaches (white/silver + purple-maroon livery)
  if (trainCoaches.length > 0) {
    const coachBody = new THREE.BoxGeometry(17.5, 3.2, 3.0).translate(0, 1.85, 0);
    const coachStripe = new THREE.BoxGeometry(17.6, 0.9, 3.06).translate(0, 2.0, 0);
    const bodyI = new THREE.InstancedMesh(
      coachBody,
      new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.4, metalness: 0.35 }),
      trainCoaches.length
    );
    const stripeI = new THREE.InstancedMesh(
      coachStripe,
      new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.5 }),
      trainCoaches.length
    );
    const dummy = new THREE.Object3D();
    trainCoaches.forEach((tc, idx) => {
      dummy.position.set(tc.x, tc.y, tc.z);
      dummy.rotation.set(0, tc.angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodyI.setMatrixAt(idx, dummy.matrix);
      stripeI.setMatrixAt(idx, dummy.matrix);
    });
    bodyI.instanceMatrix.needsUpdate = true;
    stripeI.instanceMatrix.needsUpdate = true;
    railwayGroup.add(bodyI, stripeI);
  }

  // --- 2. TRAFFIC SIGNALS (Detailed pole + arm + 3-aspect housing) ---
  const signalPoints = [];
  for (const f of trafficSignals?.features || []) {
    if (f?.geometry?.type === 'Point' && isValidCoord(f.geometry.coordinates)) {
      signalPoints.push(projection.project(f.geometry.coordinates[0], f.geometry.coordinates[1]));
    }
  }
  if (signalPoints.length > 0) {
    const poleGeom = safeMergeGeometries([
      new THREE.CylinderGeometry(0.11, 0.16, 5.4, 6).translate(0, 2.7, 0),
      new THREE.BoxGeometry(1.4, 0.12, 0.12).translate(0.65, 5.15, 0),
      new THREE.BoxGeometry(0.42, 1.35, 0.42).translate(1.2, 4.95, 0),
    ]);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3648, metalness: 0.72, roughness: 0.38 });
    const poles = new THREE.InstancedMesh(poleGeom, poleMat, signalPoints.length);

    const redLampGeom = new THREE.SphereGeometry(0.14, 6, 6).translate(1.2, 5.36, 0.22);
    const amberLampGeom = new THREE.SphereGeometry(0.14, 6, 6).translate(1.2, 4.95, 0.22);
    const greenLampGeom = new THREE.SphereGeometry(0.14, 6, 6).translate(1.2, 4.54, 0.22);

    const reds = new THREE.InstancedMesh(
      redLampGeom,
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      signalPoints.length
    );
    const ambers = new THREE.InstancedMesh(
      amberLampGeom,
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      signalPoints.length
    );
    const greens = new THREE.InstancedMesh(
      greenLampGeom,
      new THREE.MeshBasicMaterial({ color: 0x10b981 }),
      signalPoints.length
    );

    const dummy = new THREE.Object3D();
    signalPoints.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, (idx % 4) * (Math.PI * 0.5), 0);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);
      reds.setMatrixAt(idx, dummy.matrix);
      ambers.setMatrixAt(idx, dummy.matrix);
      greens.setMatrixAt(idx, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    reds.instanceMatrix.needsUpdate = true;
    ambers.instanceMatrix.needsUpdate = true;
    greens.instanceMatrix.needsUpdate = true;
    infraGroup.add(poles, reds, ambers, greens);
  }

  // --- 3. STREET LAMPS (Bent-mast LED luminaire) ---
  const lampFeatures = [];
  for (const f of streetLamps?.features || []) {
    if (f?.geometry?.type === 'Point' && isValidCoord(f.geometry.coordinates)) {
      const p = projection.project(f.geometry.coordinates[0], f.geometry.coordinates[1]);
      const dirDeg = parseFloat(f.properties?.['light:direction']) || 0;
      lampFeatures.push({ x: p.x, z: p.z, dirRad: (dirDeg * Math.PI) / 180 });
    }
  }
  if (lampFeatures.length > 0) {
    const mastGeom = safeMergeGeometries([
      new THREE.CylinderGeometry(0.09, 0.14, 6.8, 6).translate(0, 3.4, 0),
      new THREE.BoxGeometry(0.1, 0.1, 1.8).translate(0, 6.75, 0.85),
    ]);
    const bulbGeom = new THREE.BoxGeometry(0.45, 0.16, 0.85).translate(0, 6.68, 1.55);

    const masts = new THREE.InstancedMesh(
      mastGeom,
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 }),
      lampFeatures.length
    );
    const bulbs = new THREE.InstancedMesh(
      bulbGeom,
      new THREE.MeshStandardMaterial({
        color: 0xffdf8e,
        emissive: 0xffb703,
        emissiveIntensity: 1.5,
      }),
      lampFeatures.length
    );

    const dummy = new THREE.Object3D();
    lampFeatures.forEach((l, idx) => {
      dummy.position.set(l.x, 0, l.z);
      dummy.rotation.set(0, l.dirRad, 0);
      dummy.updateMatrix();
      masts.setMatrixAt(idx, dummy.matrix);
      bulbs.setMatrixAt(idx, dummy.matrix);
    });
    masts.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    infraGroup.add(masts, bulbs);
  }

  // --- 4. BUS STOPS (Cantilevered shelter + route fascia + platform pads) ---
  const busPoints = [];
  const busPadGeoms = [];
  for (const f of busStops?.features || []) {
    const g = f?.geometry;
    if (!g || !g.coordinates) continue;
    if (g.type === 'Point' && isValidCoord(g.coordinates)) {
      busPoints.push(projection.project(g.coordinates[0], g.coordinates[1]));
    } else if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      for (const poly of polys) {
        const shape = polygonCoordsToShape(poly, projection.project);
        if (!shape) continue;
        const pad = new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: false, steps: 1 });
        pad.rotateX(-Math.PI / 2);
        pad.translate(0, 0.08, 0);
        busPadGeoms.push(pad);
      }
    }
  }
  if (busPoints.length > 0) {
    const frameGeom = safeMergeGeometries([
      new THREE.BoxGeometry(4.2, 0.16, 1.8).translate(0, 2.65, 0),
      new THREE.BoxGeometry(4.0, 2.4, 0.12).translate(0, 1.3, -0.75),
      new THREE.CylinderGeometry(0.08, 0.08, 2.65, 6).translate(-1.8, 1.32, 0.65),
      new THREE.CylinderGeometry(0.08, 0.08, 2.65, 6).translate(1.8, 1.32, 0.65),
    ]);
    const fasciaGeom = new THREE.BoxGeometry(4.1, 0.18, 0.14).translate(0, 2.68, 0.92);

    const frames = new THREE.InstancedMesh(
      frameGeom,
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.6, roughness: 0.35 }),
      busPoints.length
    );
    const fascias = new THREE.InstancedMesh(
      fasciaGeom,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
      }),
      busPoints.length
    );

    const dummy = new THREE.Object3D();
    busPoints.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, (idx % 6) * 0.52, 0);
      dummy.updateMatrix();
      frames.setMatrixAt(idx, dummy.matrix);
      fascias.setMatrixAt(idx, dummy.matrix);
    });
    frames.instanceMatrix.needsUpdate = true;
    fascias.instanceMatrix.needsUpdate = true;
    infraGroup.add(frames, fascias);
  }
  const mergedBusPads = safeMergeGeometries(busPadGeoms);
  if (mergedBusPads) {
    infraGroup.add(
      new THREE.Mesh(
        mergedBusPads,
        new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.55, metalness: 0.3 })
      )
    );
  }

  // --- 5. SHOPS (Kiosk/awning shopfront + warm illuminated fascia) ---
  const shopPoints = [];
  const shopPadGeoms = [];
  for (const f of shops?.features || []) {
    const g = f?.geometry;
    if (!g || !g.coordinates) continue;
    if (g.type === 'Point' && isValidCoord(g.coordinates)) {
      shopPoints.push(projection.project(g.coordinates[0], g.coordinates[1]));
    } else if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      for (const poly of polys) {
        const shape = polygonCoordsToShape(poly, projection.project);
        if (!shape) continue;
        const pad = new THREE.ExtrudeGeometry(shape, { depth: 4.0, bevelEnabled: false, steps: 1 });
        pad.rotateX(-Math.PI / 2);
        shopPadGeoms.push(pad);
      }
    }
  }
  if (shopPoints.length > 0) {
    const bodyGeom = safeMergeGeometries([
      new THREE.BoxGeometry(2.6, 2.8, 2.2).translate(0, 1.4, 0),
      new THREE.BoxGeometry(2.9, 0.25, 1.1).translate(0, 2.45, 1.35),
    ]);
    const signGeom = new THREE.BoxGeometry(2.5, 0.36, 0.16).translate(0, 2.75, 1.15);

    const bodies = new THREE.InstancedMesh(
      bodyGeom,
      new THREE.MeshStandardMaterial({ color: 0x2d241c, roughness: 0.65, metalness: 0.25 }),
      shopPoints.length
    );
    const signs = new THREE.InstancedMesh(
      signGeom,
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.95,
      }),
      shopPoints.length
    );

    const dummy = new THREE.Object3D();
    shopPoints.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, (idx % 4) * (Math.PI * 0.5), 0);
      dummy.updateMatrix();
      bodies.setMatrixAt(idx, dummy.matrix);
      signs.setMatrixAt(idx, dummy.matrix);
    });
    bodies.instanceMatrix.needsUpdate = true;
    signs.instanceMatrix.needsUpdate = true;
    infraGroup.add(bodies, signs);
  }
  const mergedShopPads = safeMergeGeometries(shopPadGeoms);
  if (mergedShopPads) {
    infraGroup.add(
      new THREE.Mesh(
        mergedShopPads,
        new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 0.6, metalness: 0.25 })
      )
    );
  }

  // --- 6. BRIDGES (Polygons) ---
  const bridgeGeoms = [];
  let bridgeCount = 0;
  for (const f of bridges?.features || []) {
    const g = f?.geometry;
    if (!g || !g.coordinates) continue;
    const polys =
      g.type === 'Polygon'
        ? [g.coordinates]
        : g.type === 'MultiPolygon'
          ? g.coordinates
          : null;
    if (!polys) continue;
    for (const poly of polys) {
      const shape = polygonCoordsToShape(poly, projection.project);
      if (!shape) continue;
      const extr = new THREE.ExtrudeGeometry(shape, { depth: 3.0, bevelEnabled: false, steps: 1 });
      extr.rotateX(-Math.PI / 2);
      extr.translate(0, 3.2, 0);
      bridgeGeoms.push(extr);
      bridgeCount++;
    }
  }
  const mergedBridges = safeMergeGeometries(bridgeGeoms, { preserveUV: true });
  if (mergedBridges) {
    infraGroup.add(
      new THREE.Mesh(
        mergedBridges,
        textureBank?.materials?.metal ||
          new THREE.MeshStandardMaterial({ color: 0x26384d, roughness: 0.45, metalness: 0.55 })
      )
    );
  }

  // --- 7. MUMBAI TEST-ZONE STREET ASSETS & COVERED RAILWAY FOOT OVERBRIDGES ---
  if (footpaths) {
    const fobDeck = [];
    const fobRoof = [];
    const fobCanvas = document.createElement('canvas');
    fobCanvas.width = 256;
    fobCanvas.height = 64;
    const fCtx = fobCanvas.getContext('2d');
    fCtx.fillStyle = '#0284c7';
    fCtx.fillRect(0, 0, 128, 64);
    fCtx.fillStyle = '#e2e8f0';
    fCtx.fillRect(128, 0, 128, 64);
    const fobTex = new THREE.CanvasTexture(fobCanvas);
    fobTex.wrapS = fobTex.wrapT = THREE.RepeatWrapping;
    fobTex.repeat.set(4, 1);
    fobTex.colorSpace = THREE.SRGBColorSpace;

    for (const f of footpaths.features || []) {
      const p = f.properties || {};
      if ((p.bridge === 'yes' || p.covered === 'yes') && f.geometry?.type === 'LineString') {
        const coords = f.geometry.coordinates;
        for (let k = 0; k < coords.length - 1; k++) {
          if (!isValidCoord(coords[k]) || !isValidCoord(coords[k + 1])) continue;
          const a = projection.project(coords[k][0], coords[k][1]);
          const b = projection.project(coords[k + 1][0], coords[k + 1][1]);
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const len = Math.hypot(dx, dz);
          if (len < 3) continue;
          const angle = Math.atan2(-dz, dx);
          const mx = (a.x + b.x) * 0.5;
          const mz = (a.z + b.z) * 0.5;
          fobDeck.push({ x: mx, y: 6.0, z: mz, len, angle });
          fobRoof.push({ x: mx, y: 8.6, z: mz, len: len + 1.0, angle });
        }
      }
    }

    if (fobDeck.length > 0) {
      const deckG = new THREE.BoxGeometry(1, 0.35, 3.6);
      const roofG = new THREE.BoxGeometry(1, 0.35, 4.2);
      const deckI = new THREE.InstancedMesh(
        deckG,
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.5 }),
        fobDeck.length
      );
      const roofI = new THREE.InstancedMesh(
        roofG,
        new THREE.MeshStandardMaterial({ map: fobTex, roughness: 0.55, metalness: 0.2 }),
        fobRoof.length
      );
      deckI.castShadow = true;
      roofI.castShadow = true;
      const dummy = new THREE.Object3D();
      fobDeck.forEach((d, idx) => {
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, d.angle, 0);
        dummy.scale.set(d.len, 1, 1);
        dummy.updateMatrix();
        deckI.setMatrixAt(idx, dummy.matrix);
      });
      fobRoof.forEach((r, idx) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.angle, 0);
        dummy.scale.set(r.len, 1, 1);
        dummy.updateMatrix();
        roofI.setMatrixAt(idx, dummy.matrix);
      });
      deckI.instanceMatrix.needsUpdate = true;
      roofI.instanceMatrix.needsUpdate = true;
      railwayGroup.add(deckI, roofI);
    }
  }

  if (roads) {
    infraGroup.add(buildMumbaiStreetAssets({ roads, shops, busStops, trafficSignals }, projection, textureBank));
  }

  return {
    railwayGroup,
    infraGroup,
    stats: {
      trackCount,
      stationCount: stationPoints.length,
      signalCount: signalPoints.length,
      lampCount: lampFeatures.length,
      busStopCount: busPoints.length + busPadGeoms.length,
      shopCount: shopPoints.length + shopPadGeoms.length,
      bridgeCount,
    },
  };
}
