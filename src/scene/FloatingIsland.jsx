import React, { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import IndianTrees from './IndianTrees.jsx';
import MumbaiStreetLights from './MumbaiStreetLights.jsx';

function createLetterShape(char) {
  const s = new THREE.Shape();
  if (char === 'M') {
    s.moveTo(-1.3, 0);
    s.lineTo(-1.3, 3.6);
    s.lineTo(-0.6, 3.6);
    s.lineTo(0, 1.8);
    s.lineTo(0.6, 3.6);
    s.lineTo(1.3, 3.6);
    s.lineTo(1.3, 0);
    s.lineTo(0.7, 0);
    s.lineTo(0.7, 2.2);
    s.lineTo(0.18, 0.7);
    s.lineTo(-0.18, 0.7);
    s.lineTo(-0.7, 2.2);
    s.lineTo(-0.7, 0);
    s.closePath();
  } else if (char === 'U') {
    s.moveTo(-1.1, 3.6);
    s.lineTo(-0.5, 3.6);
    s.lineTo(-0.5, 0.9);
    s.lineTo(0.5, 0.9);
    s.lineTo(0.5, 3.6);
    s.lineTo(1.1, 3.6);
    s.lineTo(1.1, 0);
    s.lineTo(-1.1, 0);
    s.closePath();
  } else if (char === 'B') {
    s.moveTo(-1.05, 0);
    s.lineTo(-1.05, 3.6);
    s.lineTo(0.65, 3.6);
    s.lineTo(1.05, 3.0);
    s.lineTo(1.05, 2.15);
    s.lineTo(0.6, 1.8);
    s.lineTo(1.1, 1.45);
    s.lineTo(1.1, 0.55);
    s.lineTo(0.65, 0);
    s.closePath();
    const h1 = new THREE.Path();
    h1.moveTo(-0.45, 2.1);
    h1.lineTo(0.45, 2.1);
    h1.lineTo(0.45, 3.0);
    h1.lineTo(-0.45, 3.0);
    h1.closePath();
    const h2 = new THREE.Path();
    h2.moveTo(-0.45, 0.6);
    h2.lineTo(0.5, 0.6);
    h2.lineTo(0.5, 1.5);
    h2.lineTo(-0.45, 1.5);
    h2.closePath();
    s.holes.push(h1, h2);
  } else if (char === 'A') {
    s.moveTo(-1.2, 0);
    s.lineTo(-0.35, 3.6);
    s.lineTo(0.35, 3.6);
    s.lineTo(1.2, 0);
    s.lineTo(0.55, 0);
    s.lineTo(0.35, 0.9);
    s.lineTo(-0.35, 0.9);
    s.lineTo(-0.55, 0);
    s.closePath();
    const h = new THREE.Path();
    h.moveTo(-0.22, 1.5);
    h.lineTo(0.22, 1.5);
    h.lineTo(0, 2.65);
    h.closePath();
    s.holes.push(h);
  } else if (char === 'I') {
    s.moveTo(-0.45, 0);
    s.lineTo(-0.45, 3.6);
    s.lineTo(0.45, 3.6);
    s.lineTo(0.45, 0);
    s.closePath();
  }
  return s;
}

// Deterministic hash for organic rocky cliff displacement
function rockNoise(x, y, z) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

// Builds a twist-free horizontal rectangular prism swept along a 3D curve
function buildCurvedBoxStrip(curve, width, height, latOffset = 0, yTopOffset = 0, segments = 48) {
  const up = new THREE.Vector3(0, 1, 0);
  const halfW = width * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  const totalLen = curve.getLength();

  const rings = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    // Keep cross-section strictly level laterally (no Frenet twist)
    const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();
    const cx = p.x + right.x * latOffset;
    const cy = p.y + yTopOffset;
    const cz = p.z + right.z * latOffset;

    const tl = [cx - right.x * halfW, cy, cz - right.z * halfW];
    const tr = [cx + right.x * halfW, cy, cz + right.z * halfW];
    const br = [cx + right.x * halfW, cy - height, cz + right.z * halfW];
    const bl = [cx - right.x * halfW, cy - height, cz - right.z * halfW];
    rings.push({ tl, tr, br, bl, v: t * totalLen * 0.25 });
  }

  // Helper to emit a continuous quad strip between two ring vertex keys
  const addStrip = (k0, k1, uScale = 1) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const r = rings[i];
      positions.push(...r[k0], ...r[k1]);
      uvs.push(0, r.v, uScale, r.v);
    }
    for (let i = 0; i < segments; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  };

  // Top, bottom, left, right faces (outward-facing CCW winding)
  addStrip('tl', 'tr', width * 0.25);
  addStrip('br', 'bl', width * 0.25);
  addStrip('bl', 'tl', height * 0.25);
  addStrip('tr', 'br', height * 0.25);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildStratifiedCliffGeometry(shape) {
  const perim = shape.getSpacedPoints(260);
  if (perim.length > 1 && perim[0].distanceTo(perim[perim.length - 1]) < 0.001) {
    perim.pop();
  }
  const N = perim.length;

  // Reverse when signedArea < 0 so (x, y) is CCW in 2D.
  // Since we map (x, y) -> (x, effY, -y) to match shapeGeometry's rotation={[-Math.PI/2, 0, 0]},
  // let's compute normals and winding directly in 3D (x, z = -y)!
  const pts3D = perim.map((p) => ({ x: p.x, z: -p.y }));
  let signedAreaXZ = 0;
  for (let i = 0; i < N; i++) {
    const a = pts3D[i];
    const b = pts3D[(i + 1) % N];
    signedAreaXZ += a.x * b.z - b.x * a.z;
  }
  // Standardize so pts3D is CCW when viewed from +Y (signedAreaXZ < 0 in (x, z) right-handed):
  if (signedAreaXZ > 0) pts3D.reverse();

  // Multi-tiered geological strata profile: [y, radialOffset, noiseAmp, yJitterAmp]
  const rings = [
    [0.05, 0.02, 0.08, 0.0],     // 0: Top lip flush with urban deck
    [-0.25, 0.28, 0.32, 0.05],   // 1: Upper overhang strata
    [-0.75, 0.18, 0.42, 0.07],   // 2: Upper vertical rock crevice
    [-1.30, 0.38, 0.48, 0.08],   // 3: Mid-upper rock ledge
    [-1.85, 0.32, 0.45, 0.07],   // 4: Lower-upper cliff wall
    [-2.20, 1.85, 0.32, 0.03],   // 5: Stepped mid-cliff shelf (MUMBAI terrace)
    [-2.40, 2.15, 0.45, 0.06],   // 6: Outer lip of mid-cliff shelf
    [-2.95, 2.05, 0.55, 0.09],   // 7: Lower cliff wall
    [-3.50, 2.55, 0.58, 0.08],   // 8: Waterline rock apron
    [-4.20, 2.95, 0.45, 0.06],   // 9: Submerged rock skirt
    [-5.45, 3.20, 0.25, 0.0],    // 10: Anchored base
  ];
  const R = rings.length;

  const positions = [];
  const uvs = [];
  const indices = [];

  const cumDist = [0];
  for (let i = 1; i <= N; i++) {
    const prev = pts3D[i - 1];
    const curr = pts3D[i % N];
    cumDist.push(cumDist[i - 1] + Math.hypot(curr.x - prev.x, curr.z - prev.z));
  }

  for (let r = 0; r < R; r++) {
    const [baseY, baseOffset, noiseAmp, yJit] = rings[r];
    for (let i = 0; i <= N; i++) {
      const idx = i % N;
      const p = pts3D[idx];
      const pPrev = pts3D[(idx - 1 + N) % N];
      const pNext = pts3D[(idx + 1) % N];

      // For CCW in XZ viewed from +Y (signedAreaXZ < 0), outward normal is (-tz, tx)
      const tx = pNext.x - pPrev.x;
      const tz = pNext.z - pPrev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;

      const theta = (idx / N) * Math.PI * 2;
      const crag =
        Math.sin(theta * 18 + r * 1.7) * 0.42 +
        Math.cos(theta * 37 - r * 2.3) * 0.30 +
        rockNoise(p.x * 0.45, r * 1.5, p.z * 0.45) * 0.35;

      // Extra flat terrace right under MUMBAI letters (front z > 33, x in [-16, 6])
      const inMumbaiShelf = p.z > 33 && p.x > -16 && p.x < 6;
      const effOffset = baseOffset + (inMumbaiShelf && (r === 5 || r === 6) ? 0.95 : 0) + crag * noiseAmp;
      const effY = baseY + (inMumbaiShelf && r === 5 ? 0 : rockNoise(p.x * 0.55, r * 2.1, p.z * 0.55) * yJit);

      positions.push(p.x + nx * effOffset, effY, p.z + nz * effOffset);
      uvs.push(cumDist[i] * 0.14, -effY * 0.32);
    }
  }

  const stride = N + 1;
  for (let r = 0; r < R - 1; r++) {
    for (let i = 0; i < N; i++) {
      const a = r * stride + i;
      const b = (r + 1) * stride + i;
      const c = (r + 1) * stride + (i + 1);
      const d = r * stride + (i + 1);
      // Outward-facing winding for CCW in XZ viewed from +Y:
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDisplacedRockGeometry(radius = 1.0, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.78 + 0.38 * Math.abs(rockNoise(vx * 1.9, vy * 2.3, vz * 1.7));
    pos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export default function FloatingIsland({ isNight, showLayers }) {
  const waterRef = useRef();
  const foamRef = useRef();

  const [
    cliffAlbedo,
    cliffNormal,
    cliffRoughness,
    roadAsphaltAlbedo,
    roadAsphaltNormal,
    roadAsphaltRough,
    roadAsphaltAO,
    roadKerbAlbedo,
    roadPaverAlbedo,
    roadPaverNormal,
    roadPaverRough,
    sidewalkColor,
  ] = useLoader(THREE.TextureLoader, [
    '/textures/terrain/cliff_albedo.png',
    '/textures/terrain/cliff_normal.png',
    '/textures/terrain/cliff_roughness.png',
    '/textures/roads/road_asphalt_albedo.png',
    '/textures/roads/road_asphalt_normal.png',
    '/textures/roads/road_asphalt_roughness.png',
    '/textures/roads/road_asphalt_ao.png',
    '/textures/roads/road_kerb_albedo.png',
    '/textures/roads/road_pavers_albedo.png',
    '/textures/roads/road_pavers_normal.png',
    '/textures/roads/road_pavers_roughness.png',
    '/textures/sidewalks/sidewalk_color.jpg',
  ]);

  const waterNormal = useMemo(() => {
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
        const nx = Math.sin(u * 4 + v * 2) * 0.22 + Math.cos(u * 9 - v * 5) * 0.16;
        const ny = Math.cos(v * 5 + u * 3) * 0.22 + Math.sin(v * 11 + u * 4) * 0.16;
        const jitter = (((x * 374761393 + y * 668265263) ^ (x * y)) & 255) / 255 - 0.5;
        const idx = (y * S + x) * 4;
        d[idx] = Math.max(0, Math.min(255, Math.floor(((nx + jitter * 0.25) * 0.5 + 0.5) * 255)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.floor(((ny + jitter * 0.25) * 0.5 + 0.5) * 255)));
        d[idx + 2] = 248;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(32, 32);
    return tex;
  }, []);

  const marineDrivePaver = useMemo(() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    const nC = document.createElement('canvas');
    nC.width = S;
    nC.height = S;
    const nCtx = nC.getContext('2d');
    nCtx.fillStyle = 'rgb(128,128,255)';
    nCtx.fillRect(0, 0, S, S);

    ctx.fillStyle = '#5c5852'; // clean mortar seam
    ctx.fillRect(0, 0, S, S);

    const grid = 4;
    const cell = S / grid;
    const tones = ['#9c978f', '#918c84', '#a6a097', '#8a857e', '#9e968b', '#948f87'];
    let seed = 42;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let r = 0; r < grid; r++) {
      for (let col = 0; col < grid; col++) {
        const x = col * cell + 2;
        const y = r * cell + 2;
        const w = cell - 4;
        const h = cell - 4;
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.fillRect(x, y, w, h);
        for (let g = 0; g < 70; g++) {
          ctx.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,250,240,0.06)';
          ctx.fillRect(x + rnd() * w, y + rnd() * h, 2, 2);
        }
        nCtx.fillStyle = 'rgb(128,158,242)';
        nCtx.fillRect(x, y, w, 3);
        nCtx.fillStyle = 'rgb(128,98,242)';
        nCtx.fillRect(x, y + h - 3, w, 3);
        nCtx.fillStyle = 'rgb(98,128,242)';
        nCtx.fillRect(x, y, 3, h);
        nCtx.fillStyle = 'rgb(158,128,242)';
        nCtx.fillRect(x + w - 3, y, 3, h);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 34); // Exact 1:1 square aspect ratio on 3.7 x 65 walkway
    map.anisotropy = 8;

    const normalMap = new THREE.CanvasTexture(nC);
    normalMap.colorSpace = THREE.NoColorSpace;
    normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(2, 34);
    normalMap.anisotropy = 8;

    return { map, normalMap };
  }, []);

  useMemo(() => {
    [cliffAlbedo, roadAsphaltAlbedo, roadKerbAlbedo, roadPaverAlbedo, sidewalkColor].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
    });
    [
      cliffNormal,
      cliffRoughness,
      roadAsphaltNormal,
      roadAsphaltRough,
      roadAsphaltAO,
      roadPaverNormal,
      roadPaverRough,
    ].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.NoColorSpace;
    });
    cliffAlbedo.repeat.set(1, 1);
    cliffNormal.repeat.set(1, 1);
    cliffRoughness.repeat.set(1, 1);
    [roadAsphaltAlbedo, roadAsphaltNormal, roadAsphaltRough, roadAsphaltAO].forEach((t) => t.repeat.set(2, 12));
    roadKerbAlbedo.repeat.set(16, 1);
    [roadPaverAlbedo, roadPaverNormal, roadPaverRough].forEach((t) => t.repeat.set(2, 24));
    sidewalkColor.repeat.set(10, 10);
  }, [
    cliffAlbedo,
    cliffNormal,
    cliffRoughness,
    roadAsphaltAlbedo,
    roadAsphaltNormal,
    roadAsphaltRough,
    roadAsphaltAO,
    roadKerbAlbedo,
    roadPaverAlbedo,
    roadPaverNormal,
    roadPaverRough,
    sidewalkColor,
  ]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (waterNormal) {
      waterNormal.offset.x = (waterNormal.offset.x + dt * 0.018) % 1;
      waterNormal.offset.y = (waterNormal.offset.y + dt * 0.012) % 1;
    }
    if (waterRef.current) {
      waterRef.current.position.y = -3.55 + Math.sin(t * 1.2) * 0.035;
    }
  });

  // Sculpted organic rocky island plateau shape with natural coves & headlands
  const islandShape = useMemo(() => {
    const pts = [
      [-31, -38],
      [-16, -42],
      [-2, -43],
      [14, -40],
      [29, -37],
      [37, -26],
      [41, -12],
      [39, 4],
      [40, 18],
      [34, 31],
      [22, 39],
      [8, 41],
      [-6, 40],
      [-19, 36],
      [-28, 27],
      [-33, 14],
      [-34, -2],
      [-33, -19],
    ];
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      const midX = (curr[0] + next[0]) * 0.5;
      const midY = (curr[1] + next[1]) * 0.5;
      s.quadraticCurveTo(curr[0], curr[1], midX, midY);
    }
    s.closePath();
    return s;
  }, []);

  const stratifiedCliffGeo = useMemo(() => buildStratifiedCliffGeometry(islandShape), [islandShape]);
  const rockGeo = useMemo(() => createDisplacedRockGeometry(1.0, 1), []);
  const mossGeo = useMemo(() => createDisplacedRockGeometry(0.42, 1), []);

  // Scattered coastal rocks & pebbles hugging the lower cliff waterline (aligned with z = -p.y)
  const cliffBoulders = useMemo(() => {
    const perim = islandShape.getSpacedPoints(120);
    const list = [];
    for (let i = 0; i < perim.length; i++) {
      const px = perim[i].x;
      const pz = -perim[i].y;
      const len = Math.hypot(px, pz) || 1;
      const nx = px / len;
      const nz = pz / len;
      const distOut = 2.45 + Math.abs(rockNoise(px, i, pz)) * 0.75;
      const s = 0.42 + Math.abs(rockNoise(pz, px, i)) * 0.58;
      list.push({
        pos: [px + nx * distOut, -3.50 + rockNoise(i, px, pz) * 0.08, pz + nz * distOut],
        scale: [s * 1.2, s * 0.68, s * 1.1],
        rot: [i * 0.4, i * 0.9, i * 0.25],
      });
      if (i % 2 === 0) {
        const distOut2 = 3.05 + Math.abs(rockNoise(i * 2, px, pz)) * 0.75;
        const s2 = 0.18 + Math.abs(rockNoise(px, i * 3, pz)) * 0.25;
        list.push({
          pos: [px + nx * distOut2, -3.56, pz + nz * distOut2],
          scale: [s2 * 1.2, s2 * 0.6, s2 * 1.1],
          rot: [i * 0.7, i * 1.1, i * 0.5],
        });
      }
    }
    return list;
  }, [islandShape]);

  // Subtle organic moss clusters tucked along the outer cliff lip & MUMBAI terrace (aligned with z = -p.y)
  const mossTufts = useMemo(() => {
    const perim = islandShape.getSpacedPoints(220);
    const list = [];
    const greens = ['#466629', '#3b5721', '#537532', '#334a1c'];
    for (let i = 0; i < perim.length; i++) {
      const px = perim[i].x;
      const pz = -perim[i].y;
      const len = Math.hypot(px, pz) || 1;
      const nx = px / len;
      const nz = pz / len;
      // Skip Gateway landing steps area
      if (pz > 35 && px > 6 && px < 22) continue;
      // Outer cliff lip moss spilling slightly over the edge
      if (i % 2 === 0) {
        const s = 0.26 + Math.abs(rockNoise(px, i, pz)) * 0.22;
        list.push({
          pos: [px + nx * 0.18, 0.0, pz + nz * 0.18],
          scale: [s * 1.3, s * 0.45, s * 1.1],
          rot: [0, i * 0.7, 0],
          color: greens[i % greens.length],
        });
      }
      // Moss behind MUMBAI letters on mid-cliff shelf
      if (pz > 32 && px > -17 && px < 6 && i % 2 === 0) {
        const s2 = 0.30 + Math.abs(rockNoise(i, pz, px)) * 0.22;
        list.push({
          pos: [px + nx * 0.85, -2.14, pz + nz * 0.85],
          scale: [s2 * 1.3, s2 * 0.42, s2 * 1.2],
          rot: [0, i * 1.2, 0],
          color: greens[(i + 1) % greens.length],
        });
      }
    }
    return list;
  }, [islandShape]);

  // Authentic interlocked Marine Drive concrete tetrapods seated firmly along the curved west shoreline toe
  const marineTetrapods = useMemo(() => {
    const perim = islandShape.getSpacedPoints(220);
    const list = [];
    let count = 0;
    for (let i = 0; i < perim.length; i++) {
      const px = perim[i].x;
      const pz = -perim[i].y;
      // West (Marine Drive) coastline only, skipping the Haji Ali causeway gap (z = 3.5..8.5)
      if (px > -27 || pz < -25 || pz > 28) continue;
      if (pz > 3.5 && pz < 8.5) continue;
      if (i % 2 !== 0) continue;

      const len = Math.hypot(px, pz) || 1;
      const nx = px / len;
      const nz = pz / len;
      const isUpper = count % 2 === 0;
      const distOut = isUpper ? 1.75 : 2.35;
      const y = isUpper ? -2.92 : -3.32;
      list.push({
        key: `mtetra_${count}`,
        pos: [px + nx * distOut, y, pz + nz * distOut],
        rot: [(count * 0.7) % Math.PI, count * 1.15, (count * 0.5) % Math.PI],
        scale: isUpper ? 0.52 : 0.48,
      });
      count++;
    }
    return list;
  }, [islandShape]);

  // 3D MUMBAI Letters on front rocky cliff
  const mumbaiLetters = useMemo(() => {
    const word = ['M', 'U', 'M', 'B', 'A', 'I'];
    const xs = [-13, -7.8, -2.6, 2.6, 7.6, 11.4];
    return word.map((ch, idx) => ({
      ch,
      x: xs[idx],
      shape: createLetterShape(ch),
    }));
  }, []);

  // Graceful 90-degree curved Sea Link approach viaduct from Marine Drive [-25, 0, -30.5] to Sea Link [-46, 3.76, -41.5]
  const seaLinkRamp = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-25.0, 0.0, -30.5),
      new THREE.Vector3(-25.0, 0.42, -35.8),
      new THREE.Vector3(-28.8, 1.55, -40.5),
      new THREE.Vector3(-37.0, 3.05, -41.5),
      new THREE.Vector3(-46.0, 3.76, -41.5),
    ]);

    const deckGeo = buildCurvedBoxStrip(curve, 4.6, 0.72, 0, -0.01, 48);
    const asphaltGeo = buildCurvedBoxStrip(curve, 3.9, 0.03, 0, 0.015, 48);
    const medianGeo = buildCurvedBoxStrip(curve, 0.24, 0.28, 0, 0.285, 48);
    const leftBarrierGeo = buildCurvedBoxStrip(curve, 0.22, 0.36, -2.18, 0.35, 48);
    const rightBarrierGeo = buildCurvedBoxStrip(curve, 0.22, 0.36, 2.18, 0.35, 48);
    const leftRailGeo = buildCurvedBoxStrip(curve, 0.06, 0.05, -2.18, 0.56, 48);
    const rightRailGeo = buildCurvedBoxStrip(curve, 0.06, 0.05, 2.18, 0.56, 48);

    // Dashed lane markings positioned cleanly along both lanes
    const up = new THREE.Vector3(0, 1, 0);
    const dashes = [];
    for (let i = 1; i < 11; i++) {
      const t = i / 11;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
      const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();
      const yaw = Math.atan2(flatTan.x, flatTan.z);
      const pitch = -Math.asin(THREE.MathUtils.clamp(tan.y, -0.8, 0.8));
      [-1.05, 1.05].forEach((lat, li) => {
        dashes.push({
          key: `cd_${i}_${li}`,
          pos: [p.x + right.x * lat, p.y + 0.025, p.z + right.z * lat],
          rot: [pitch, yaw, 0],
        });
      });
    }

    // Coastal concrete support piers directly under the curved deck descending into the Arabian Sea
    const piers = [0.30, 0.56, 0.80].map((t, pi) => {
      const p = curve.getPointAt(t);
      const pierTop = p.y - 0.68;
      const pierBottom = -4.2;
      const h = pierTop - pierBottom;
      return {
        key: `cpier_${pi}`,
        pos: [p.x, pierBottom + h * 0.5, p.z],
        height: h,
      };
    });

    return {
      deckGeo,
      asphaltGeo,
      medianGeo,
      leftBarrierGeo,
      rightBarrierGeo,
      leftRailGeo,
      rightRailGeo,
      dashes,
      piers,
    };
  }, []);

  // Generic skyline towers removed so only authentic Mumbai landmarks are rendered

  // Palm & tropical trees on promenades & green setbacks (off all roads)
  const trees = useMemo(() => {
    const pts = [
      [-29.2, 18], [-29.2, 10], [-29.2, 2], [-29.2, -6], [-29.2, -14], [-29.2, -22],
      [-4, 29], [25, 28], [29, 6], [30, -4], [18, -19], [-10, -19],
      [-18, 16], [10, 14], [15, -8], [-8, -1], [-20, 27], [4, 35],
    ];
    return pts.map(([x, z], i) => ({ x, z, s: 0.85 + (i % 4) * 0.14, isPalm: i < 8 }));
  }, []);

  // Streetlights along Marine Drive promenade curb & Colaba sidewalk curb
  const streetlights = useMemo(() => {
    const pts = [];
    for (let z = -26; z <= 22; z += 7) {
      pts.push([-28.6, z, 0]);
    }
    for (let x = -18; x <= 22; x += 8) {
      pts.push([x, 18.4, Math.PI / 2]);
    }
    return pts;
  }, []);

  // Traffic Signals at major intersections
  const trafficSignals = useMemo(() => [
    [-21.2, 18.4, 0],
    [0.6, 18.4, Math.PI / 2],
    [-21.2, -20.8, -Math.PI / 2],
    [0.6, -20.8, Math.PI],
  ], []);

  // Miniature pedestrians on Gateway Plaza (z=26..36) & Marine Drive promenade (x=-29.2)
  const pedestrians = useMemo(() => {
    const list = [];
    const colors = ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#e2e8f0', '#a855f7'];
    for (let i = 0; i < 48; i++) {
      const isGateway = i < 28;
      const x = isGateway ? 7 + ((i * 7) % 15) : -29.2 + ((i % 3) - 1) * 0.45;
      const z = isGateway ? 26 + ((i * 5) % 10) : -20 + (i - 28) * 2.1;
      list.push({ x, z, color: colors[i % colors.length], id: i });
    }
    return list;
  }, []);

  return (
    <group name="FloatingMumbaiIsland">
      {/* High-Quality Reflective Arabian Sea Surface */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[-6, -3.55, 0]} receiveShadow>
        <planeGeometry args={[145, 130, 1, 1]} />
        <meshPhysicalMaterial
          color={isNight ? '#0a2238' : '#1b5a75'}
          roughness={0.12}
          metalness={0.28}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
          ior={1.333}
          reflectivity={0.95}
          normalMap={waterNormal}
          normalScale={[0.24, 0.24]}
        />
      </mesh>

      {/* Arabian Sea Diorama Water Volume */}
      <mesh position={[-6, -4.5, 0]} receiveShadow>
        <boxGeometry args={[145, 1.8, 130]} />
        <meshStandardMaterial color={isNight ? '#061524' : '#123e54'} roughness={0.35} metalness={0.2} />
      </mesh>

      {/* Diorama Ocean Base Rim */}
      <mesh position={[-6, -5.95, 0]} receiveShadow>
        <boxGeometry args={[146, 1.2, 131]} />
        <meshStandardMaterial color="#cbb89d" roughness={0.85} metalness={0.05} />
      </mesh>

      {/* Multi-Tiered Stratified Rocky Cliff Plinth (exact diorama cutaway base) */}
      <mesh geometry={stratifiedCliffGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#8f6f52"
          roughness={0.96}
          roughnessMap={cliffRoughness}
          metalness={0.04}
          map={cliffAlbedo}
          normalMap={cliffNormal}
          normalScale={[1.35, 1.35]}
        />
      </mesh>

      {/* Solid Inner Cliff Core (aligned with shapeGeometry rotation={[-Math.PI/2, 0, 0]}) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -5.4, 0]} scale={[0.92, 0.92, 1]} receiveShadow>
        <extrudeGeometry args={[islandShape, { depth: 5.3, bevelEnabled: false }]} />
        <meshStandardMaterial color="#594332" roughness={0.98} />
      </mesh>

      {/* Urban Ground Top Deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
        <shapeGeometry args={[islandShape]} />
        <meshStandardMaterial
          color="#b5aa99"
          roughness={0.9}
          map={sidewalkColor}
        />
      </mesh>

      {/* Lush Moss & Grass Lip around Upper Cliff Edge & Mid-Cliff Shelf */}
      {mossTufts.map((m, i) => (
        <mesh key={`moss_${i}`} geometry={mossGeo} position={m.pos} scale={m.scale} rotation={m.rot} receiveShadow>
          <meshStandardMaterial color={m.color} roughness={0.92} metalness={0.02} />
        </mesh>
      ))}

      {/* Cliffside Promenade Railing along Front Plaza Edge */}
      <group position={[-4.5, 0.06, 39.2]}>
        <mesh position={[0, 0.34, 0]} castShadow>
          <boxGeometry args={[23, 0.06, 0.08]} />
          <meshStandardMaterial color="#7a5c43" roughness={0.85} />
        </mesh>
        {Array.from({ length: 13 }).map((_, idx) => (
          <mesh key={`railp_${idx}`} position={[-11 + idx * 1.83, 0.17, 0]} castShadow>
            <boxGeometry args={[0.09, 0.34, 0.09]} />
            <meshStandardMaterial color="#6e523a" roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* Craggy Displaced Cliff Boulders & Scattered Pebbles */}
      {cliffBoulders.map((b, i) => (
        <mesh key={i} geometry={rockGeo} position={b.pos} scale={b.scale} rotation={b.rot} castShadow receiveShadow>
          <meshStandardMaterial
            color={i % 3 === 0 ? '#8c6e54' : i % 3 === 1 ? '#755b44' : '#9c7f63'}
            roughness={0.96}
            map={cliffAlbedo}
            normalMap={cliffNormal}
            normalScale={[0.9, 0.9]}
          />
        </mesh>
      ))}

      {/* Bold Cream/Ivory 3D MUMBAI Letters seated cleanly on the Stepped Mid-Cliff Shelf */}
      <group position={[-5.2, -2.18, 43.2]} scale={[0.56, 0.56, 0.56]}>
        {mumbaiLetters.map((l) => (
          <mesh
            key={l.ch + l.x}
            position={[l.x, 0, -l.x * l.x * 0.008]}
            rotation={[0, -l.x * 0.01, 0]}
            castShadow
            receiveShadow
          >
            <extrudeGeometry
              args={[l.shape, { depth: 1.55, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12 }]}
            />
            <meshStandardMaterial color="#f4ede0" roughness={0.44} metalness={0.06} />
          </mesh>
        ))}
      </group>

      {/* Authentic Indian Urban Roads, Kerbs, Interlocking Paver Footpaths & Street Furniture */}
      {showLayers.roads && (
        <group position={[0, 0.12, 0]} name="IndianUrbanRoads">
          {/* Marine Drive West Coastal Boulevard */}
          <mesh position={[-25, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[6.8, 64]} />
            <meshStandardMaterial
              color="#c8c6c2"
              roughness={isNight ? 0.45 : 0.9}
              metalness={isNight ? 0.18 : 0.04}
              map={roadAsphaltAlbedo}
              normalMap={roadAsphaltNormal}
              normalScale={[0.75, 0.75]}
              roughnessMap={roadAsphaltRough}
              aoMap={roadAsphaltAO}
              aoMapIntensity={0.65}
            />
          </mesh>

          {/* Authentic Marine Drive Promenade — Crisp 1:1 Square Granite-Basalt Slabs + Tactile Strip */}
          <mesh position={[-30.0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[3.7, 0.25, 65]} />
            <meshStandardMaterial
              color="#c4bfb6"
              map={marineDrivePaver.map}
              normalMap={marineDrivePaver.normalMap}
              normalScale={[0.55, 0.55]}
              roughness={0.62}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[-28.35, 0.215, 0]}>
            <boxGeometry args={[0.25, 0.02, 64]} />
            <meshStandardMaterial color="#eab308" roughness={0.62} />
          </mesh>

          {/* Cast-Iron Circular Tree Grates around Marine Drive Palms */}
          {[-22, -14, -6, 2, 10, 18].map((tz, gIdx) => (
            <mesh key={`mdgrate_${gIdx}`} position={[-29.2, 0.212, tz]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.22, 0.58, 16]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.45} />
            </mesh>
          ))}

          {/* Coastal Promenade Seating Benches facing the Arabian Sea */}
          {[-18, -10, -2, 12, 20].map((bz, bIdx) => (
            <group key={`mdbench_${bIdx}`} position={[-30.85, 0.22, bz]}>
              <mesh position={[0, 0.22, 0]} castShadow>
                <boxGeometry args={[0.42, 0.07, 1.55]} />
                <meshStandardMaterial color="#6e5038" roughness={0.78} />
              </mesh>
              {[-0.58, 0.58].map((lz, lIdx) => (
                <mesh key={`bl_${lIdx}`} position={[0, 0.1, lz]}>
                  <boxGeometry args={[0.36, 0.2, 0.12]} />
                  <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.42} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Iconic Marine Drive Low Stone Seating Parapet Seawall + Stainless 3-Rail Safety Railing */}
          {[
            [-31.6, 0.48, -14.0, 36.8],
            [-31.6, 0.48, 20.0, 24.8],
          ].map(([sx, sy, sz, len], sIdx) => (
            <group key={`seawall_${sIdx}`} position={[sx, sy, sz]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.62, 0.56, len]} />
                <meshStandardMaterial color="#7d776e" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.32, 0]} receiveShadow>
                <boxGeometry args={[0.72, 0.1, len + 0.1]} />
                <meshStandardMaterial color="#9e978d" roughness={0.8} />
              </mesh>
              {/* Brushed Stainless-Steel 3-Rail Promenade Safety Railing */}
              {[0.52, 0.68, 0.84].map((ry, rIdx) => (
                <mesh key={`ssrail_${rIdx}`} position={[0.16, ry, 0]}>
                  <boxGeometry args={[0.04, 0.04, len]} />
                  <meshStandardMaterial color="#d4dbe3" metalness={0.88} roughness={0.22} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Concrete Heritage Planter Boxes & Brushed Steel Dustbins */}
          {[-14, -6, 16].map((pz, pIdx) => (
            <group key={`mdplanter_${pIdx}`} position={[-30.85, 0.22, pz]}>
              <mesh position={[0, 0.18, 0]} castShadow>
                <boxGeometry args={[0.54, 0.36, 1.35]} />
                <meshStandardMaterial color="#9e968a" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.38, 0]}>
                <boxGeometry args={[0.42, 0.22, 1.18]} />
                <meshStandardMaterial color="#346630" roughness={0.92} />
              </mesh>
            </group>
          ))}
          {[-17, -1, 13].map((dz, dIdx) => (
            <mesh key={`mdbin_${dIdx}`} position={[-30.8, 0.36, dz]} castShadow>
              <cylinderGeometry args={[0.14, 0.13, 0.36, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}

          {/* Authentic interlocked Marine Drive concrete tetrapods seated firmly along the curved west shoreline toe */}
          {marineTetrapods.map((t) => (
            <group key={t.key} position={[t.pos[0], t.pos[1] - 0.12, t.pos[2]]} rotation={t.rot} scale={[t.scale, t.scale, t.scale]}>
              <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.2, 0.3, 1.05, 8]} />
                <meshStandardMaterial color="#716b62" roughness={0.94} />
              </mesh>
              {[0, 1, 2].map((aIdx) => (
                <mesh
                  key={`mtarm_${aIdx}`}
                  position={[
                    Math.cos((aIdx * Math.PI * 2) / 3) * 0.4,
                    -0.22,
                    Math.sin((aIdx * Math.PI * 2) / 3) * 0.4,
                  ]}
                  rotation={[
                    Math.sin((aIdx * Math.PI * 2) / 3) * 1.15,
                    0,
                    -Math.cos((aIdx * Math.PI * 2) / 3) * 1.15,
                  ]}
                  castShadow
                  receiveShadow
                >
                  <cylinderGeometry args={[0.2, 0.3, 1.02, 8]} />
                  <meshStandardMaterial color="#655f57" roughness={0.95} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Stone Bollards along the Walkway Edge */}
          {Array.from({ length: 16 }).map((_, bIdx) => {
            const bz = -28 + bIdx * 3.8;
            if (bz > 4 && bz < 8) return null;
            return (
              <mesh key={`mdb_${bIdx}`} position={[-30.9, 0.36, bz]} castShadow>
                <cylinderGeometry args={[0.1, 0.11, 0.38, 10]} />
                <meshStandardMaterial color="#68635c" roughness={0.86} />
              </mesh>
            );
          })}



          {/* Colaba / Gateway Avenue (South) */}
          <mesh position={[2, 0, 22]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[52, 6.4]} />
            <meshStandardMaterial
              color="#c8c6c2"
              roughness={0.9}
              map={roadAsphaltAlbedo}
              normalMap={roadAsphaltNormal}
              roughnessMap={roadAsphaltRough}
            />
          </mesh>

          {/* Central Fort Avenue (North-South, ends cleanly at North Cross Road z = -26.7) */}
          <mesh position={[4, 0, -0.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[5.8, 51.9]} />
            <meshStandardMaterial
              color="#c8c6c2"
              roughness={0.9}
              map={roadAsphaltAlbedo}
              normalMap={roadAsphaltNormal}
              roughnessMap={roadAsphaltRough}
            />
          </mesh>

          {/* North Cross Road */}
          <mesh position={[0, 0, -24]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[50, 5.4]} />
            <meshStandardMaterial
              color="#c8c6c2"
              roughness={0.9}
              map={roadAsphaltAlbedo}
              normalMap={roadAsphaltNormal}
              roughnessMap={roadAsphaltRough}
            />
          </mesh>

          {/* Black & Yellow Painted Mumbai 3D Kerbs (segmented cleanly between intersections) */}
          {/* Marine Drive East Kerb */}
          {[
            [-21.5, 28.55, 6.5],
            [-21.5, -1.25, 39.9],
            [-21.5, -29.3, 5.0],
            [1.0, -1.25, 39.9],
            [7.0, -1.25, 39.9],
          ].map(([kx, kz, len], i) => (
            <mesh key={`vk_${i}`} position={[kx, 0.07, kz]} receiveShadow>
              <boxGeometry args={[0.24, 0.14, len]} />
              <meshStandardMaterial map={roadKerbAlbedo} roughness={0.78} />
            </mesh>
          ))}
          {/* Colaba Ave & North Cross Rd Horizontal Kerbs */}
          {[
            [-10.25, 18.7, 22.5],
            [17.4, 18.7, 20.8],
            [3.15, 25.3, 49.3],
            [-10.25, -21.2, 22.5],
            [16.0, -21.2, 18.0],
            [1.75, -26.8, 46.5],
          ].map(([kx, kz, len], i) => (
            <mesh key={`hk_${i}`} position={[kx, 0.07, kz]} receiveShadow>
              <boxGeometry args={[len, 0.14, 0.24]} />
              <meshStandardMaterial map={roadKerbAlbedo} roughness={0.78} />
            </mesh>
          ))}

          {/* Sweeping Curved Sea Link Approach Viaduct from north end of Marine Drive [-25, 0, -30.5] to Sea Link [-46, 3.76, -41.5] */}
          <group name="SeaLinkCurvedApproachViaduct">
            <mesh geometry={seaLinkRamp.deckGeo} receiveShadow castShadow>
              <meshStandardMaterial color="#c8c2b6" roughness={0.85} />
            </mesh>
            <mesh geometry={seaLinkRamp.asphaltGeo} receiveShadow>
              <meshStandardMaterial
                color="#b8b6b2"
                roughness={0.88}
                map={roadAsphaltAlbedo}
                normalMap={roadAsphaltNormal}
                roughnessMap={roadAsphaltRough}
              />
            </mesh>
            <mesh geometry={seaLinkRamp.medianGeo} castShadow>
              <meshStandardMaterial color="#d4cec2" roughness={0.86} />
            </mesh>
            <mesh geometry={seaLinkRamp.leftBarrierGeo} castShadow>
              <meshStandardMaterial color="#b4aca0" roughness={0.82} />
            </mesh>
            <mesh geometry={seaLinkRamp.rightBarrierGeo} castShadow>
              <meshStandardMaterial color="#b4aca0" roughness={0.82} />
            </mesh>
            <mesh geometry={seaLinkRamp.leftRailGeo}>
              <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh geometry={seaLinkRamp.rightRailGeo}>
              <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.28} />
            </mesh>
            {seaLinkRamp.dashes.map((d) => (
              <mesh key={d.key} position={d.pos} rotation={d.rot}>
                <boxGeometry args={[0.11, 0.02, 1.4]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
            ))}
            {seaLinkRamp.piers.map((pier) => (
              <mesh key={pier.key} position={pier.pos} castShadow>
                <cylinderGeometry args={[0.56, 0.72, pier.height, 14]} />
                <meshStandardMaterial color="#9e978d" roughness={0.88} />
              </mesh>
            ))}
          </group>

          {/* Dashed Lane Dividers + Reflective Cat's-Eye Studs */}
          {[-24, -16, -8, 0, 8, 16].map((z) => (
            <React.Fragment key={`md_${z}`}>
              <mesh position={[-25, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.22, 3.6]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
              <mesh position={[-25, 0.05, z + 2.5]}>
                <boxGeometry args={[0.12, 0.03, 0.12]} />
                <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={isNight ? 1.8 : 0.3} />
              </mesh>
            </React.Fragment>
          ))}
          {[-18, -10, -2, 6, 14, 22].map((x) => (
            <mesh key={`ca_${x}`} position={[x, 0.04, 22]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[3.6, 0.22]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
            </mesh>
          ))}
          {[-16, -8, 0, 8, 14].map((z) => (
            <mesh key={`cf_${z}`} position={[4, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.2, 3.4]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
            </mesh>
          ))}

          {/* Zebra Crossings & Stop Lines */}
          {[-2, -1, 0, 1, 2].map((s) => (
            <React.Fragment key={s}>
              <mesh position={[4 + s * 0.9, 0.04, 18.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.45, 2.6]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
              <mesh position={[-25 + s * 0.9, 0.04, 18.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.45, 2.6]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[4, 0.04, 16.4]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[5.4, 0.35]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
          </mesh>

          {/* 3D Black-and-Yellow Speed Breakers */}
          <mesh position={[-10, 0.05, 22]} receiveShadow>
            <boxGeometry args={[0.6, 0.1, 6.2]} />
            <meshStandardMaterial map={roadKerbAlbedo} roughness={0.75} />
          </mesh>
          <mesh position={[4, 0.05, 6]} receiveShadow>
            <boxGeometry args={[5.6, 0.1, 0.6]} />
            <meshStandardMaterial map={roadKerbAlbedo} roughness={0.75} />
          </mesh>

          {/* Circular M.C.G.M. Cast-Iron Manhole Covers & Gutter Drainage Grates */}
          {[
            [-23.2, 12],
            [-23.2, -12],
            [2.4, 10],
            [5.6, -14],
            [-8, 20.5],
            [14, 20.5],
          ].map(([mx, mz], i) => (
            <group key={`mh_${i}`} position={[mx, 0.02, mz]}>
              <mesh>
                <cylinderGeometry args={[0.42, 0.44, 0.04, 12]} />
                <meshStandardMaterial color="#3f3f46" metalness={0.75} roughness={0.55} />
              </mesh>
            </group>
          ))}
          {[-18, -6, 6, 16].map((gz, i) => (
            <mesh key={`gr_${i}`} position={[-21.8, 0.02, gz]}>
              <boxGeometry args={[0.45, 0.03, 0.7]} />
              <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.6} />
            </mesh>
          ))}
        </group>
      )}

      {/* Authentic Mumbai Streetlights (LED, Heritage Victorian, Twin-Arm & High-Mast) */}
      <MumbaiStreetLights isNight={isNight} />

      {/* Traffic Signals */}
      {trafficSignals.map(([x, z, rot], i) => (
        <group key={`sig_${i}`} position={[x, 0, z]} rotation={[0, rot, 0]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 3.2, 6]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[0.45, 3.05, 0]}>
            <boxGeometry args={[0.9, 0.1, 0.1]} />
            <meshStandardMaterial color="#334155" metalness={0.75} />
          </mesh>
          <mesh position={[0.75, 2.75, 0]}>
            <boxGeometry args={[0.24, 0.62, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0.75, 2.94, 0.12]}>
            <sphereGeometry args={[0.06, 6, 6]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0.75, 2.75, 0.12]}>
            <sphereGeometry args={[0.06, 6, 6]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.8} />
          </mesh>
          <mesh position={[0.75, 2.56, 0.12]}>
            <sphereGeometry args={[0.06, 6, 6]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}

      {/* Extra generic skyline towers omitted — landmarks only */}

      {/* Authentic Indian Urban Trees (Banyan, Peepal, Neem, Rain Tree) & Coconut Palms */}
      <IndianTrees visible={showLayers.trees} />

      {/* Miniature Pedestrians */}
      {pedestrians.map((p) => (
        <group key={p.id} position={[p.x, 0.1, p.z]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.7, 6]} />
            <meshStandardMaterial color={p.color} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.92, 0]} castShadow>
            <sphereGeometry args={[0.13, 6, 6]} />
            <meshStandardMaterial color="#d4a373" roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
