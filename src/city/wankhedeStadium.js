import * as THREE from 'three';
import { ringToShapePoints, safeMergeGeometries } from './geometryUtils.js';

/**
 * Generates a realistic mowed cricket turf CanvasTexture with stripes,
 * 30-yard fielding circle, white boundary rope, and central clay pitch.
 */
function createCricketPitchTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#4e912c';
  ctx.fillRect(0, 0, S, S);

  const bands = 24;
  const bw = S / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(i * bw, 0, bw, S);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 14;
  for (let r = 80; r < 490; r += 55) {
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // White boundary line
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  // 30-yard inner fielding circle
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.ellipse(S / 2, S / 2, S * 0.21, S * 0.25, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Central clay cricket pitch square
  ctx.fillStyle = '#a88754';
  ctx.fillRect(S / 2 - 42, S / 2 - 80, 84, 160);
  ctx.fillStyle = '#d4b47c';
  ctx.fillRect(S / 2 - 11, S / 2 - 74, 22, 148);
  ctx.fillStyle = '#b99660';
  ctx.fillRect(S / 2 - 33, S / 2 - 72, 16, 144);
  ctx.fillRect(S / 2 + 17, S / 2 - 72, 16, 144);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(S / 2 - 12, S / 2 - 58, 24, 3);
  ctx.fillRect(S / 2 - 12, S / 2 + 55, 24, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a detailed royal-blue & concrete stepped seating CanvasTexture.
 */
function createSeatingBowlTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#17386b';
  ctx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 10) {
    ctx.fillStyle = y % 20 === 0 ? '#1d4ed8' : '#2563eb';
    ctx.fillRect(0, y, S, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, y + 6, S, 3);
  }

  for (let x = 0; x < S; x += 64) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x, 0, 6, S);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds the realistic 3D Wankhede Stadium landmark directly from its GeoJSON footprint
 * (relation/7432173): exposed royal-blue 3-tier seating bowl, open steel space-frame trusses
 * with concentric ring purlins, arched barrel-vault PTFE canopies on East/West stands,
 * glass MCA/Garware pavilion box, and multi-lamp floodlight pylons.
 */
export function createWankhedeStadium(polygonRings, projection) {
  const group = new THREE.Group();
  group.name = 'WankhedeStadium';

  const outerPts = ringToShapePoints(polygonRings[0], projection.project);
  const innerPts = polygonRings[1] ? ringToShapePoints(polygonRings[1], projection.project) : null;
  if (!outerPts || !innerPts) return null;

  if (THREE.ShapeUtils.isClockWise(outerPts)) outerPts.reverse();
  if (!THREE.ShapeUtils.isClockWise(innerPts)) innerPts.reverse();

  let cx = 0;
  let cz = 0;
  for (const p of innerPts) {
    cx += p.x;
    cz += -p.y;
  }
  cx /= innerPts.length;
  cz /= innerPts.length;

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of innerPts) {
    const px = p.x;
    const pz = -p.y;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const fieldRx = (maxX - minX) * 0.5;
  const fieldRz = (maxZ - minZ) * 0.5;

  // 1. Cricket Outfield Ground (fills inner hole cleanly)
  const fieldShape = new THREE.Shape(innerPts.slice().reverse());
  const fieldGeom = new THREE.ShapeGeometry(fieldShape, 1);
  fieldGeom.rotateX(-Math.PI / 2);
  fieldGeom.translate(0, 0.35, 0);
  const fPos = fieldGeom.attributes.position;
  const fUvs = new Float32Array(fPos.count * 2);
  for (let i = 0; i < fPos.count; i++) {
    fUvs[i * 2] = (fPos.getX(i) - cx) / (fieldRx * 2) + 0.5;
    fUvs[i * 2 + 1] = 1 - ((fPos.getZ(i) - cz) / (fieldRz * 2) + 0.5);
  }
  fieldGeom.setAttribute('uv', new THREE.BufferAttribute(fUvs, 2));
  const fieldMesh = new THREE.Mesh(
    fieldGeom,
    new THREE.MeshStandardMaterial({
      map: createCricketPitchTexture(),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  fieldMesh.receiveShadow = true;
  group.add(fieldMesh);

  // 2. Low Concourse Base (2.0m high so the stepped seating bowl inside is 100% open & visible!)
  const standShape = new THREE.Shape(outerPts);
  standShape.holes.push(new THREE.Path(innerPts));
  const baseSlabGeom = new THREE.ExtrudeGeometry(standShape, {
    depth: 1.8,
    bevelEnabled: false,
    steps: 1,
  });
  baseSlabGeom.rotateX(-Math.PI / 2);
  const baseSlab = new THREE.Mesh(
    baseSlabGeom,
    new THREE.MeshStandardMaterial({ color: 0xb0a99d, roughness: 0.88, metalness: 0.05 })
  );
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  // Outer perimeter architectural concourse wall & colonnade along outerPts only (never blocking inner bowl!)
  const outerWallGeoms = [];
  for (let i = 0; i < outerPts.length; i++) {
    const a = outerPts[i];
    const b = outerPts[(i + 1) % outerPts.length];
    const ax = a.x, az = -a.y;
    const bx = b.x, bz = -b.y;
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1.5) continue;
    const angle = Math.atan2(-dz, dx);
    const wall = new THREE.BoxGeometry(len, 19.5, 2.2);
    wall.rotateY(angle);
    wall.translate((ax + bx) * 0.5, 9.75, (az + bz) * 0.5);
    outerWallGeoms.push(wall);
  }
  const mergedOuterWall = safeMergeGeometries(outerWallGeoms);
  if (mergedOuterWall) {
    const outerMesh = new THREE.Mesh(
      mergedOuterWall,
      new THREE.MeshStandardMaterial({ color: 0xbdb6aa, roughness: 0.84, metalness: 0.08 })
    );
    outerMesh.castShadow = true;
    outerMesh.receiveShadow = true;
    group.add(outerMesh);
  }

  // 3. Exposed 3-Tier Royal-Blue Seating Bowl + Tier Fascia LED Ribbon Boards
  const seatTex = createSeatingBowlTexture();
  const tierMat = new THREE.MeshStandardMaterial({
    map: seatTex,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const tiers = [
    { rIn: 1.00, rOut: 1.11, yIn: 1.8, yOut: 7.4 },
    { rIn: 1.11, rOut: 1.22, yIn: 8.6, yOut: 14.5 },
    { rIn: 1.22, rOut: 1.33, yIn: 15.8, yOut: 22.0 },
  ];
  const bowlGeoms = [];
  const fasciaGeoms = [];
  const segs = 56;

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const t = tiers[tIdx];
    const pos = [];
    const uvs = [];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);

      const x0i = cx + c0 * fieldRx * t.rIn, z0i = cz + s0 * fieldRz * t.rIn;
      const x1i = cx + c1 * fieldRx * t.rIn, z1i = cz + s1 * fieldRz * t.rIn;
      const x0o = cx + c0 * fieldRx * t.rOut, z0o = cz + s0 * fieldRz * t.rOut;
      const x1o = cx + c1 * fieldRx * t.rOut, z1o = cz + s1 * fieldRz * t.rOut;

      const u0 = i / segs, u1 = (i + 1) / segs;
      pos.push(x0i, t.yIn, z0i, x0o, t.yOut, z0o, x1i, t.yIn, z1i);
      uvs.push(u0, 0, u0, 1, u1, 0);
      pos.push(x1i, t.yIn, z1i, x0o, t.yOut, z0o, x1o, t.yOut, z1o);
      uvs.push(u1, 0, u0, 1, u1, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    bowlGeoms.push(g);

    // Tier front advertising fascia strip (Air India / MCA blue-red rim)
    if (tIdx > 0) {
      const fRing = new THREE.CylinderGeometry(
        fieldRx * t.rIn,
        fieldRx * t.rIn,
        1.1,
        56,
        1,
        true
      );
      fRing.scale(1, 1, fieldRz / fieldRx);
      fRing.translate(cx, t.yIn - 0.5, cz);
      fasciaGeoms.push(fRing);
    }
  }

  const mergedBowl = safeMergeGeometries(bowlGeoms, { preserveUV: true });
  if (mergedBowl) {
    const bowlMesh = new THREE.Mesh(mergedBowl, tierMat);
    bowlMesh.castShadow = true;
    bowlMesh.receiveShadow = true;
    group.add(bowlMesh);
  }
  const mergedFascia = safeMergeGeometries(fasciaGeoms);
  if (mergedFascia) {
    group.add(
      new THREE.Mesh(
        mergedFascia,
        new THREE.MeshStandardMaterial({ color: 0x0f2a52, roughness: 0.5, side: THREE.DoubleSide })
      )
    );
  }

  // 4. Open Steel Space-Frame Truss Ring & Arched PTFE Barrel-Vault Canopies
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x5c6672,
    roughness: 0.42,
    metalness: 0.72,
  });
  const trussCount = 44;
  // Detailed radial steel truss rib (top chord + bottom chord + 6 diagonal web struts + support pier)
  const trussParts = [
    new THREE.BoxGeometry(0.42, 0.42, 26.0).translate(0, 1.3, 0),
    new THREE.BoxGeometry(0.36, 0.36, 26.0).translate(0, -0.9, 0),
    new THREE.BoxGeometry(0.55, 10.5, 0.55).translate(0, -5.8, 12.2),
  ];
  for (let s = -11; s <= 11; s += 3.6) {
    trussParts.push(new THREE.BoxGeometry(0.28, 2.3, 0.28).rotateX(0.45).translate(0, 0.2, s));
    trussParts.push(new THREE.BoxGeometry(0.28, 2.3, 0.28).rotateX(-0.45).translate(0, 0.2, s + 1.8));
  }
  const trussRibGeom = safeMergeGeometries(trussParts);
  const trussInst = new THREE.InstancedMesh(trussRibGeom, trussMat, trussCount);
  trussInst.castShadow = true;

  // Curved barrel-vault PTFE canopy shells (only over the outer ~60% of East & West curved stands!)
  const archGeom = new THREE.CylinderGeometry(5.6, 5.6, 15.5, 10, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  archGeom.rotateX(Math.PI / 2);
  archGeom.scale(1, 0.32, 1);
  archGeom.translate(0, 1.35, 5.2);

  const canopyPositions = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < trussCount; i++) {
    const ang = (i / trussCount) * Math.PI * 2;
    const rx = fieldRx * 1.19;
    const rz = fieldRz * 1.19;
    const px = cx + Math.cos(ang) * rx;
    const pz = cz + Math.sin(ang) * rz;

    dummy.position.set(px, 24.5, pz);
    dummy.lookAt(cx, 23.0, cz);
    dummy.rotateX(-0.07);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trussInst.setMatrixAt(i, dummy.matrix);

    // Leave North (ang ~ -PI/2) and South (ang ~ +PI/2) pavilion wind-tunnel gaps open!
    const cosAng = Math.abs(Math.cos(ang));
    if (cosAng > 0.34) {
      canopyPositions.push(dummy.matrix.clone());
    }
  }
  trussInst.instanceMatrix.needsUpdate = true;
  group.add(trussInst);

  if (canopyPositions.length > 0) {
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd1,
      roughness: 0.48,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const canopyInst = new THREE.InstancedMesh(archGeom, canopyMat, canopyPositions.length);
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;
    canopyPositions.forEach((m, idx) => canopyInst.setMatrixAt(idx, m));
    canopyInst.instanceMatrix.needsUpdate = true;
    group.add(canopyInst);
  }

  // 6 concentric steel ring purlins spanning the open space-frame canopy
  const purlinRadii = [1.02, 1.08, 1.14, 1.20, 1.27, 1.33];
  const purlinGeoms = [];
  for (const pr of purlinRadii) {
    const ring = new THREE.TorusGeometry(fieldRx * pr, 0.28, 6, 64);
    ring.rotateX(Math.PI / 2);
    ring.scale(1, 1, fieldRz / fieldRx);
    ring.translate(cx, 24.0 + (pr - 1.02) * 4.5, cz);
    purlinGeoms.push(ring);
  }
  const mergedPurlins = safeMergeGeometries(purlinGeoms);
  if (mergedPurlins) {
    const pMesh = new THREE.Mesh(mergedPurlins, trussMat);
    pMesh.castShadow = true;
    group.add(pMesh);
  }

  // 5. Four Tapered Steel Floodlight Towers with Multi-Lamp Lattice Racks
  const lightAngles = [Math.PI * 0.23, Math.PI * 0.77, Math.PI * 1.23, Math.PI * 1.77];
  const pylonGeom = new THREE.CylinderGeometry(0.45, 0.92, 54, 10).translate(0, 27, 0);
  const rackParts = [
    new THREE.BoxGeometry(10.5, 0.35, 1.2).translate(0, 52.0, 0), // catwalk platform
    new THREE.BoxGeometry(10.2, 0.3, 0.3).translate(0, 59.5, 0), // top bar
    new THREE.BoxGeometry(0.35, 8.2, 0.35).translate(-4.9, 55.8, 0),
    new THREE.BoxGeometry(0.35, 8.2, 0.35).translate(4.9, 55.8, 0),
  ];
  for (let r = 0; r < 5; r++) {
    rackParts.push(new THREE.BoxGeometry(9.8, 0.18, 0.2).translate(0, 53.0 + r * 1.55, 0));
  }
  const rackGeom = safeMergeGeometries(rackParts);

  const pylons = new THREE.InstancedMesh(
    pylonGeom,
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.65 }),
    4
  );
  const racks = new THREE.InstancedMesh(rackGeom, trussMat, 4);
  pylons.castShadow = true;

  // Individual circular floodlight lamps (5 rows x 8 cols per tower = 160 lamps)
  const lampGeom = new THREE.CylinderGeometry(0.36, 0.36, 0.45, 8).rotateX(Math.PI / 2);
  const lampInst = new THREE.InstancedMesh(
    lampGeom,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5d6,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    }),
    4 * 40
  );

  const towerDummy = new THREE.Object3D();
  const lampLocal = new THREE.Object3D();
  let lampIdx = 0;

  lightAngles.forEach((ang, idx) => {
    const px = cx + Math.cos(ang) * fieldRx * 1.34;
    const pz = cz + Math.sin(ang) * fieldRz * 1.34;
    towerDummy.position.set(px, 0, pz);
    towerDummy.lookAt(cx, 0, cz);
    towerDummy.scale.set(1, 1, 1);
    towerDummy.updateMatrix();
    pylons.setMatrixAt(idx, towerDummy.matrix);
    racks.setMatrixAt(idx, towerDummy.matrix);

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        lampLocal.position.set((c - 3.5) * 1.18, 53.0 + r * 1.55, 0.25);
        lampLocal.rotation.set(0.25, 0, 0);
        lampLocal.updateMatrix();
        const worldM = new THREE.Matrix4().multiplyMatrices(towerDummy.matrix, lampLocal.matrix);
        lampInst.setMatrixAt(lampIdx++, worldM);
      }
    }
  });
  pylons.instanceMatrix.needsUpdate = true;
  racks.instanceMatrix.needsUpdate = true;
  lampInst.instanceMatrix.needsUpdate = true;
  group.add(pylons, racks, lampInst);

  // 6. North/South Glass Pavilion Box & Stadium Scoreboards
  const glassPavilion = new THREE.Mesh(
    new THREE.BoxGeometry(26, 9, 10),
    new THREE.MeshPhysicalMaterial({
      color: 0x3b6078,
      roughness: 0.15,
      metalness: 0.65,
      clearcoat: 0.9,
    })
  );
  glassPavilion.position.set(cx, 19.5, cz - fieldRz * 1.24);
  group.add(glassPavilion);

  const sbMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x1e40af,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  for (const dir of [-1, 1]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(16, 6.5, 0.7), sbMat);
    sb.position.set(cx, 19.5, cz + dir * fieldRz * 1.15);
    group.add(sb);
  }

  return {
    group,
    center: { x: cx, z: cz },
  };
}

function createUnivTrackTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c5346';
  ctx.fillRect(0, 0, S, S);

  // Outer clay athletics oval
  ctx.fillStyle = '#9b523b';
  ctx.beginPath();
  ctx.roundRect(36, 26, S - 72, S - 52, 180);
  ctx.fill();

  // Track lane markings
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let inset = 48; inset <= 88; inset += 12) {
    ctx.beginPath();
    ctx.roundRect(inset, inset - 10, S - inset * 2, S - (inset - 10) * 2, 150);
    ctx.stroke();
  }

  // Inner patchy grass/earth field
  ctx.fillStyle = '#657845';
  ctx.beginPath();
  ctx.roundRect(102, 92, S - 204, S - 184, 120);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHockeyTurfTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8f3f2f';
  ctx.fillRect(0, 0, S, S);

  // Blue-emerald astro-turf hockey pitch
  ctx.fillStyle = '#0f7a58';
  ctx.fillRect(36, 28, S - 72, S - 56);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 36, S - 88, S - 72);
  // Halfway & 25-yard lines
  for (const y of [S * 0.28, S * 0.5, S * 0.72]) {
    ctx.beginPath();
    ctx.moveTo(44, y);
    ctx.lineTo(S - 44, y);
    ctx.stroke();
  }
  // Shooting D-circles
  ctx.beginPath();
  ctx.arc(S / 2, 36, 72, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(S / 2, S - 36, 72, Math.PI, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the immediate sports grounds & stands flanking Wankhede Stadium
 * (Mumbai University Ground to the north and Athletic/Hockey Ground to the south-east)
 * strictly bounded within the surrounding OSM parcels.
 */
export function createWankhedeSurroundings(projection) {
  const group = new THREE.Group();
  group.name = 'WankhedeSurroundings';

  // 1. Mumbai University Ground (North of Wankhede, West of Railway)
  const uSW = projection.project(72.82528, 18.93988);
  const uNE = projection.project(72.82624, 18.94115);
  const uW = Math.abs(uNE.x - uSW.x);
  const uD = Math.abs(uNE.z - uSW.z);
  const uGeom = new THREE.PlaneGeometry(uW, uD);
  uGeom.rotateX(-Math.PI / 2);
  const uMesh = new THREE.Mesh(
    uGeom,
    new THREE.MeshStandardMaterial({ map: createUnivTrackTexture(), roughness: 0.9 })
  );
  uMesh.position.set((uSW.x + uNE.x) * 0.5, 0.22, (uSW.z + uNE.z) * 0.5);
  uMesh.receiveShadow = true;
  group.add(uMesh);

  // Teal roof over University Ground Grandstand (way/207324964 east edge)
  const standRoof = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.6, uD * 0.65),
    new THREE.MeshStandardMaterial({ color: 0x0d7a72, roughness: 0.55, metalness: 0.2 })
  );
  standRoof.position.set(uSW.x - 5, 11.5, (uSW.z + uNE.z) * 0.5);
  standRoof.castShadow = true;
  group.add(standRoof);

  // 2. BHA Hockey / Athletic Field (South-East of Wankhede, East of Hockey Stand, West of Railway)
  const hSW = projection.project(72.82606, 18.93718);
  const hNE = projection.project(72.82672, 18.93802);
  const hW = Math.abs(hNE.x - hSW.x);
  const hD = Math.abs(hNE.z - hSW.z);
  const hGeom = new THREE.PlaneGeometry(hW, hD);
  hGeom.rotateX(-Math.PI / 2);
  const hMesh = new THREE.Mesh(
    hGeom,
    new THREE.MeshStandardMaterial({ map: createHockeyTurfTexture(), roughness: 0.85 })
  );
  hMesh.position.set((hSW.x + hNE.x) * 0.5, 0.22, (hSW.z + hNE.z) * 0.5);
  hMesh.receiveShadow = true;
  group.add(hMesh);

  // Hockey Stand stepped concrete seating (along way/511774434)
  const hStand = new THREE.Mesh(
    new THREE.BoxGeometry(8, 8.5, hD * 0.85),
    new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.6 })
  );
  hStand.position.set(hSW.x - 4.5, 4.25, (hSW.z + hNE.z) * 0.5);
  hStand.castShadow = true;
  group.add(hStand);

  // 3. Brabourne Stadium (CCI) Cricket Oval inside the crescent stand (way/28768699 & way/207358969)
  const bCenter = projection.project(72.82478, 18.93218);
  const bOval = new THREE.CircleGeometry(66, 36);
  bOval.rotateX(-Math.PI / 2);
  bOval.scale(1.0, 1, 0.92);
  const bMesh = new THREE.Mesh(
    bOval,
    new THREE.MeshStandardMaterial({ map: createUnivTrackTexture(), roughness: 0.9 })
  );
  bMesh.position.set(bCenter.x, 0.22, bCenter.z);
  bMesh.receiveShadow = true;
  group.add(bMesh);

  return group;
}
