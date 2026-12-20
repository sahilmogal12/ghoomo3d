import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { LANDMARKS } from '../data/landmarks.js';

// World-space triplanar UV unwrapper for consistent stone scale & GLB compatibility
function unwrapBoxUVs(geometry, scale = 0.28) {
  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    let u, v;
    if (nx >= ny && nx >= nz) {
      u = pz * scale;
      v = py * scale;
    } else if (ny >= nx && ny >= nz) {
      u = px * scale;
      v = pz * scale;
    } else {
      u = px * scale;
      v = py * scale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

let _gwInscriptionTex = null;
function getGatewayInscriptionTexture() {
  if (_gwInscriptionTex) return _gwInscriptionTex;
  const ic = document.createElement('canvas');
  ic.width = 512;
  ic.height = 160;
  const iCtx = ic.getContext('2d');
  iCtx.fillStyle = '#d3b07c';
  iCtx.fillRect(0, 0, 512, 160);
  iCtx.strokeStyle = '#7c6240';
  iCtx.lineWidth = 8;
  iCtx.strokeRect(8, 8, 496, 144);
  iCtx.fillStyle = '#62492d';
  iCtx.font = 'bold 17px serif';
  iCtx.textAlign = 'center';
  iCtx.fillText('ERECTED TO COMMEMORATE THE LANDING', 256, 48);
  iCtx.fillText('IN INDIA OF THEIR IMPERIAL MAJESTIES', 256, 76);
  iCtx.fillText('KING GEORGE V AND QUEEN MARY', 256, 104);
  iCtx.fillText('ON THE SECOND OF DECEMBER MCMXI', 256, 132);
  _gwInscriptionTex = new THREE.CanvasTexture(ic);
  _gwInscriptionTex.colorSpace = THREE.SRGBColorSpace;
  return _gwInscriptionTex;
}

let _gwBasaltCache = null;
function getGatewayBasaltTextures() {
  if (_gwBasaltCache) return _gwBasaltCache;

  const S = 1024;
  // 1. Large Dressed Yellow-Basalt Ashlar Blocks (Albedo + Normal)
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

  ctx.fillStyle = '#a89270'; // soft whisper-subtle mortar joint (clean architectural miniature look)
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const rowH = S / rows;
  const palette = ['#ccb48e', '#c7ae87', '#d1ba95', '#c2a882', '#c9b08a', '#bfa57f', '#d4be9a'];

  let seed = 17;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const baseW = S / cols;
    const offset = r % 2 === 0 ? 0 : baseW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const bx = Math.floor(col * baseW + offset + 1);
      const by = Math.floor(r * rowH + 1);
      const bw = Math.floor(baseW - 2);
      const bh = Math.floor(rowH - 2);
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(bx, by, bw, bh);

      // Fine soft sandstone grain
      for (let g = 0; g < 90; g++) {
        const gx = bx + rand() * bw;
        const gy = by + rand() * bh;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(80,62,38,0.045)' : 'rgba(255,248,232,0.055)';
        ctx.fillRect(gx, gy, 2 + rand() * 4, 2 + rand() * 3);
      }

      // Gentle normal bevel along stone seams
      nCtx.fillStyle = 'rgb(128,142,248)';
      nCtx.fillRect(bx, by, bw, 3);
      nCtx.fillStyle = 'rgb(128,114,248)';
      nCtx.fillRect(bx, by + bh - 3, bw, 3);
      nCtx.fillStyle = 'rgb(114,128,248)';
      nCtx.fillRect(bx, by, 3, bh);
      nCtx.fillStyle = 'rgb(142,128,248)';
      nCtx.fillRect(bx + bw - 3, by, 3, bh);
    }
  }

  for (let i = 0; i < 20; i++) {
    const sx = rand() * S;
    const grd = ctx.createLinearGradient(sx, 0, sx, S);
    grd.addColorStop(0, 'rgba(90,72,48,0.05)');
    grd.addColorStop(0.5, 'rgba(90,72,48,0.015)');
    grd.addColorStop(1, 'rgba(90,72,48,0.04)');
    ctx.fillStyle = grd;
    ctx.fillRect(sx, 0, 12 + rand() * 22, S);
  }

  const basaltAlbedo = new THREE.CanvasTexture(c);
  basaltAlbedo.colorSpace = THREE.SRGBColorSpace;
  basaltAlbedo.wrapS = basaltAlbedo.wrapT = THREE.RepeatWrapping;
  basaltAlbedo.anisotropy = 8;

  const basaltNormal = new THREE.CanvasTexture(nC);
  basaltNormal.colorSpace = THREE.NoColorSpace;
  basaltNormal.wrapS = basaltNormal.wrapT = THREE.RepeatWrapping;
  basaltNormal.anisotropy = 8;

  // 2. Clean Refined Limestone-Basalt Plaza Paving Slabs (subtle joints, zero heavy grid)
  const pC = document.createElement('canvas');
  pC.width = 512;
  pC.height = 512;
  const pCtx = pC.getContext('2d');
  pCtx.fillStyle = '#b4aa9b';
  pCtx.fillRect(0, 0, 512, 512);
  const slabPalette = ['#cbc2b4', '#c5bcad', '#d0c7b9', '#c1b8a9', '#c8bfb1'];
  const pGrid = 4;
  const slabS = 512 / pGrid;
  for (let py = 0; py < pGrid; py++) {
    for (let px = 0; px < pGrid; px++) {
      pCtx.fillStyle = slabPalette[(py * 3 + px * 5) % slabPalette.length];
      pCtx.fillRect(px * slabS + 1.5, py * slabS + 1.5, slabS - 3, slabS - 3);
      for (let g = 0; g < 45; g++) {
        pCtx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.025)' : 'rgba(255,250,240,0.035)';
        pCtx.fillRect(px * slabS + 3 + rand() * (slabS - 6), py * slabS + 3 + rand() * (slabS - 6), 3, 3);
      }
    }
  }
  const plazaAlbedo = new THREE.CanvasTexture(pC);
  plazaAlbedo.colorSpace = THREE.SRGBColorSpace;
  plazaAlbedo.wrapS = plazaAlbedo.wrapT = THREE.RepeatWrapping;
  plazaAlbedo.anisotropy = 8;

  _gwBasaltCache = { basaltAlbedo, basaltNormal, plazaAlbedo };
  return _gwBasaltCache;
}

function GatewayModel() {
  const [
    gwAlbedo,
    gwNormal,
    gwRoughness,
    gwAO,
    jaliAlbedo,
    jaliNormal,
    friezeAlbedo,
    friezeNormal,
  ] = useTexture([
    '/textures/gateway/sandstone_albedo.png',
    '/textures/gateway/sandstone_normal.png',
    '/textures/gateway/sandstone_roughness.png',
    '/textures/gateway/sandstone_ao.png',
    '/textures/gateway/jali_albedo.png',
    '/textures/gateway/jali_normal.png',
    '/textures/gateway/frieze_albedo.png',
    '/textures/gateway/frieze_normal.png',
  ]);

  useMemo(() => {
    [gwAlbedo, jaliAlbedo, friezeAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [gwNormal, gwRoughness, gwAO, jaliNormal, friezeNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    friezeAlbedo.repeat.set(2, 1);
    friezeNormal.repeat.set(2, 1);
  }, [gwAlbedo, gwNormal, gwRoughness, gwAO, jaliAlbedo, jaliNormal, friezeAlbedo, friezeNormal]);

  const inscriptionTex = useMemo(() => getGatewayInscriptionTexture(), []);
  const { basaltAlbedo, basaltNormal, plazaAlbedo } = useMemo(() => getGatewayBasaltTextures(), []);

  // Pre-unwrapped geometries with consistent world-space stone UV scale
  const geometries = useMemo(() => {
    const cs = new THREE.Shape();
    cs.moveTo(-3.35, 0);
    cs.lineTo(-3.35, 9.7);
    cs.lineTo(3.35, 9.7);
    cs.lineTo(3.35, 0);
    cs.lineTo(2.05, 0);
    cs.lineTo(2.05, 3.85);
    cs.quadraticCurveTo(1.95, 5.45, 0, 6.25);
    cs.quadraticCurveTo(-1.95, 5.45, -2.05, 3.85);
    cs.lineTo(-2.05, 0);
    cs.closePath();
    const centerArchGeom = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(cs, {
        depth: 4.5,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 2,
      }),
      0.13
    );

    const ws = new THREE.Shape();
    ws.moveTo(-2.0, 0);
    ws.lineTo(-2.0, 7.1);
    ws.lineTo(2.0, 7.1);
    ws.lineTo(2.0, 0);
    ws.lineTo(0.72, 0);
    ws.lineTo(0.72, 2.35);
    ws.quadraticCurveTo(0.58, 2.95, 0, 3.2);
    ws.quadraticCurveTo(-0.58, 2.95, -0.72, 2.35);
    ws.lineTo(-0.72, 0);
    ws.closePath();
    const sideWingGeom = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(ws, {
        depth: 3.1,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.07,
        bevelSegments: 2,
      }),
      0.13
    );

    const chhatriPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.58, 0.0),
      new THREE.Vector2(0.64, 0.18),
      new THREE.Vector2(0.6, 0.38),
      new THREE.Vector2(0.46, 0.6),
      new THREE.Vector2(0.24, 0.78),
      new THREE.Vector2(0.08, 0.88),
      new THREE.Vector2(0.0, 0.92),
    ];
    const chhatriDomeGeom = unwrapBoxUVs(new THREE.LatheGeometry(chhatriPts, 24), 0.35);

    const ma = new THREE.Shape();
    ma.moveTo(-2.32, 0);
    ma.lineTo(-2.32, 3.85);
    ma.quadraticCurveTo(-2.22, 5.75, 0, 6.62);
    ma.quadraticCurveTo(2.22, 5.75, 2.32, 3.85);
    ma.lineTo(2.32, 0);
    ma.lineTo(2.04, 0);
    ma.lineTo(2.04, 3.85);
    ma.quadraticCurveTo(1.94, 5.45, 0, 6.24);
    ma.quadraticCurveTo(-1.94, 5.45, -2.04, 3.85);
    ma.lineTo(-2.04, 0);
    ma.closePath();
    const mainArchMouldingGeom = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(ma, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.035,
        bevelSegments: 2,
      }),
      0.32
    );
    mainArchMouldingGeom.translate(0, 0, -0.11);

    return {
      centerArchGeom,
      mainArchMouldingGeom,
      chhatriDomeGeom,
      sideWingGeom,
      plazaGeom: unwrapBoxUVs(new THREE.BoxGeometry(17.0, 0.5, 11.2), 0.11),
      plinthLowerGeom: unwrapBoxUVs(new THREE.CylinderGeometry(0.92, 1.12, 0.9, 8), 0.14),
      plinthUpperGeom: unwrapBoxUVs(new THREE.CylinderGeometry(0.76, 0.92, 0.58, 8), 0.14),
      bastionShaftGeom: unwrapBoxUVs(new THREE.CylinderGeometry(0.66, 0.7, 6.0, 8), 0.13),
      bastionUpperGeom: unwrapBoxUVs(new THREE.CylinderGeometry(0.64, 0.66, 2.3, 8), 0.13),
      chhatriPillarGeom: unwrapBoxUVs(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), 0.26),
      wingDomeGeom: unwrapBoxUVs(
        new THREE.SphereGeometry(1.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
        0.26
      ),
      centerParapetFrontGeom: unwrapBoxUVs(new THREE.BoxGeometry(6.4, 0.44, 0.24), 0.26),
      centerParapetSideGeom: unwrapBoxUVs(new THREE.BoxGeometry(0.24, 0.44, 4.4), 0.26),
      wingParapetFrontGeom: unwrapBoxUVs(new THREE.BoxGeometry(4.05, 0.4, 0.2), 0.26),
      wingParapetSideGeom: unwrapBoxUVs(new THREE.BoxGeometry(0.2, 0.4, 3.1), 0.26),
    };
  }, []);

  const sandstonePBR = {
    color: '#dfd0b5',
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: [0.38, 0.38],
    roughnessMap: gwRoughness,
    roughness: 0.88,
    aoMap: gwAO,
    aoMapIntensity: 0.5,
    metalness: 0.02,
  };
  const brassFinialMat = { color: '#d4a644', metalness: 0.86, roughness: 0.26 };

  return (
    <group name="GatewayOfIndia">
      {/* Stepped Waterfront Plaza (Large Dressed Basalt Paving Slabs), Solid Foundation Skirt & Sea Landing Steps */}
      <mesh geometry={geometries.plazaGeom} position={[0, 0.25, 0]} receiveShadow castShadow>
        <meshStandardMaterial map={plazaAlbedo} roughness={0.88} metalness={0.03} />
      </mesh>
      <mesh position={[0, -0.55, 0]} receiveShadow castShadow>
        <boxGeometry args={[16.9, 1.15, 11.1]} />
        <meshStandardMaterial color="#8f816d" roughness={0.94} />
      </mesh>
      {[0, 1, 2].map((step) => (
        <mesh key={step} position={[0, -0.15 - step * 0.22, 5.9 + step * 0.65]} receiveShadow>
          <boxGeometry args={[11 - step * 0.8, 0.85, 0.78]} />
          <meshStandardMaterial color="#a89880" roughness={0.9} />
        </mesh>
      ))}

      {/* Central Triumphal Block & Attic Story */}
      <mesh geometry={geometries.centerArchGeom} position={[0, 0.5, -2.25]} castShadow receiveShadow>
        <meshStandardMaterial {...sandstonePBR} />
      </mesh>

      {/* Layered Archivolts, Engaged Columns, Carved Rosettes, Framed Inscription, Chajja Eaves & Corbels */}
      {[-2.35, 2.35].map((fz, fIdx) => (
        <group key={`face_${fIdx}`} position={[0, 0, fz]}>
          <mesh geometry={geometries.mainArchMouldingGeom} position={[0, 0.5, 0]} castShadow>
            <meshStandardMaterial {...sandstonePBR} color="#e5cfa8" />
          </mesh>
          {[-2.52, 2.52].map((cx, cIdx) => (
            <group key={`col_${cIdx}`} position={[cx, 0.5, 0]}>
              <mesh position={[0, 2.4, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.19, 4.8, 12]} />
                <meshStandardMaterial {...sandstonePBR} />
              </mesh>
              <mesh position={[0, 4.9, 0]}>
                <cylinderGeometry args={[0.26, 0.18, 0.26, 12]} />
                <meshStandardMaterial color="#b5976d" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.18, 0]}>
                <boxGeometry args={[0.46, 0.36, 0.46]} />
                <meshStandardMaterial color="#9e825d" roughness={0.85} />
              </mesh>
            </group>
          ))}
          {[-1.78, 1.78].map((mx, mIdx) => (
            <group key={`med_${mIdx}`} position={[mx, 6.28, fz > 0 ? 0.05 : -0.05]}>
              <mesh>
                <torusGeometry args={[0.28, 0.065, 8, 18]} />
                <meshStandardMaterial color="#c4a678" roughness={0.76} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.1, 12]} />
                <meshStandardMaterial color="#a8885c" roughness={0.8} />
              </mesh>
            </group>
          ))}
          <group position={[0, 8.95, 0]}>
            <mesh>
              <boxGeometry args={[4.76, 1.56, 0.16]} />
              <meshStandardMaterial color="#9e825d" roughness={0.84} />
            </mesh>
            <mesh position={[0, 0, fz > 0 ? 0.07 : -0.07]}>
              <boxGeometry args={[4.46, 1.32, 0.08]} />
              <meshStandardMaterial map={inscriptionTex} roughness={0.85} />
            </mesh>
          </group>
          {/* Sloped Chajja Eave + 9 Corbel Brackets */}
          <mesh position={[0, 7.68, fz > 0 ? 0.24 : -0.24]} rotation={[fz > 0 ? 0.28 : -0.28, 0, 0]} castShadow>
            <boxGeometry args={[6.1, 0.16, 0.8]} />
            <meshStandardMaterial color="#7a6448" roughness={0.82} />
          </mesh>
          {[-2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4].map((bx, bIdx) => (
            <mesh key={`br_${bIdx}`} position={[bx, 7.36, 0]} castShadow>
              <boxGeometry args={[0.16, 0.46, 0.32]} />
              <meshStandardMaterial color="#b5976d" roughness={0.82} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Hollow Crenellated Kangura Battlement Parapet around Central Roof + Flagpole */}
      <group position={[0, 10.2, 0]}>
        {[-2.2, 2.2].map((pz, i) => (
          <React.Fragment key={`cpz_${i}`}>
            <mesh geometry={geometries.centerParapetFrontGeom} position={[0, 0.22, pz]} castShadow>
              <meshStandardMaterial {...sandstonePBR} />
            </mesh>
            {[-2.6, -2.0, -1.4, -0.8, -0.2, 0.4, 1.0, 1.6, 2.2, 2.8].map((mx, j) => (
              <mesh key={`cm_${j}`} position={[mx, 0.54, pz]} castShadow>
                <boxGeometry args={[0.28, 0.22, 0.22]} />
                <meshStandardMaterial color="#9e825d" roughness={0.85} />
              </mesh>
            ))}
          </React.Fragment>
        ))}
        {[-3.15, 3.15].map((px, i) => (
          <mesh key={`cpx_${i}`} geometry={geometries.centerParapetSideGeom} position={[px, 0.22, 0]} castShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
        ))}
        <mesh position={[0, 1.8, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 3.4, 6]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.3} />
        </mesh>
      </group>

      {/* 4 Massive Fluted Octagonal Corner Bastions + Stepped Plinths + Open Chhatris */}
      {[
        [-3.35, -2.2],
        [3.35, -2.2],
        [-3.35, 2.2],
        [3.35, 2.2],
      ].map(([tx, tz], i) => (
        <group key={`bastion_${i}`} position={[tx, 0.5, tz]}>
          <mesh geometry={geometries.plinthLowerGeom} position={[0, 0.45, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
          <mesh geometry={geometries.plinthUpperGeom} position={[0, 1.18, 0]} castShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
          <mesh geometry={geometries.bastionShaftGeom} position={[0, 4.4, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
          {[2.6, 5.2].map((by, bIdx) => (
            <mesh key={`bband_${bIdx}`} position={[0, by, 0]}>
              <cylinderGeometry args={[0.76, 0.72, 0.22, 8]} />
              <meshStandardMaterial color="#8f7858" roughness={0.82} />
            </mesh>
          ))}
          <mesh position={[0, 7.35, 0]}>
            <cylinderGeometry args={[0.85, 0.68, 0.35, 8]} />
            <meshStandardMaterial color="#876f50" roughness={0.8} />
          </mesh>
          <mesh geometry={geometries.bastionUpperGeom} position={[0, 8.65, 0]} castShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
          <group position={[0, 9.85, 0]}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((pIdx) => {
              const ang = (pIdx / 8) * Math.PI * 2;
              return (
                <mesh
                  key={pIdx}
                  geometry={geometries.chhatriPillarGeom}
                  position={[Math.cos(ang) * 0.44, 0.55, Math.sin(ang) * 0.44]}
                  castShadow
                >
                  <meshStandardMaterial {...sandstonePBR} />
                </mesh>
              );
            })}
            <mesh position={[0, 1.15, 0]}>
              <cylinderGeometry args={[0.76, 0.62, 0.22, 8]} />
              <meshStandardMaterial color="#7a6448" roughness={0.78} />
            </mesh>
            <mesh geometry={geometries.chhatriDomeGeom} position={[0, 1.24, 0]} castShadow>
              <meshStandardMaterial {...sandstonePBR} color="#dec49c" />
            </mesh>
            <mesh position={[0, 2.2, 0]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial {...brassFinialMat} />
            </mesh>
            <mesh position={[0, 2.48, 0]}>
              <coneGeometry args={[0.065, 0.46, 8]} />
              <meshStandardMaterial {...brassFinialMat} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Two Lower Flanking Side Wings with Jali Lattice Screens & Hollow Parapet + Dome */}
      {[-5.3, 5.3].map((wx, wIdx) => (
        <group key={`wing_${wIdx}`} position={[wx, 0.5, 0]}>
          <mesh geometry={geometries.sideWingGeom} position={[0, 0, -1.55]} castShadow receiveShadow>
            <meshStandardMaterial {...sandstonePBR} />
          </mesh>
          {[-1.66, 1.66].map((fz, fIdx) => (
            <group key={`wf_${fIdx}`} position={[0, 0, fz]}>
              <group position={[0, 4.1, 0]}>
                <mesh>
                  <boxGeometry args={[1.86, 1.54, 0.18]} />
                  <meshStandardMaterial color="#9e825d" roughness={0.84} />
                </mesh>
                <mesh position={[0, 0, fz > 0 ? 0.04 : -0.04]}>
                  <boxGeometry args={[1.62, 1.32, 0.12]} />
                  <meshStandardMaterial
                    map={jaliAlbedo}
                    normalMap={jaliNormal}
                    normalScale={[0.95, 0.95]}
                    roughness={0.82}
                  />
                </mesh>
                {[-0.5, 0, 0.5].map((jx, jIdx) => (
                  <mesh key={`jv_${jIdx}`} position={[jx, 0, fz > 0 ? 0.11 : -0.11]}>
                    <boxGeometry args={[0.055, 1.32, 0.045]} />
                    <meshStandardMaterial color="#c4a678" roughness={0.8} />
                  </mesh>
                ))}
                {[-0.32, 0.32].map((jy, jIdx) => (
                  <mesh key={`jh_${jIdx}`} position={[0, jy, fz > 0 ? 0.11 : -0.11]}>
                    <boxGeometry args={[1.62, 0.055, 0.045]} />
                    <meshStandardMaterial color="#c4a678" roughness={0.8} />
                  </mesh>
                ))}
              </group>
              {/* Wing Chajja Eave + Corbels */}
              <mesh position={[0, 5.58, fz > 0 ? 0.2 : -0.2]} rotation={[fz > 0 ? 0.28 : -0.28, 0, 0]} castShadow>
                <boxGeometry args={[4.15, 0.15, 0.65]} />
                <meshStandardMaterial color="#7a6448" roughness={0.82} />
              </mesh>
              {[-1.6, -1.0, -0.4, 0.2, 0.8, 1.4].map((bx, bIdx) => (
                <mesh key={`wbr_${bIdx}`} position={[bx, 5.28, 0]} castShadow>
                  <boxGeometry args={[0.14, 0.38, 0.26]} />
                  <meshStandardMaterial color="#b5976d" roughness={0.82} />
                </mesh>
              ))}
              {/* Carved Relief Frieze Band */}
              <mesh position={[0, 6.32, 0]}>
                <boxGeometry args={[3.7, 0.62, 0.1]} />
                <meshStandardMaterial
                  map={friezeAlbedo}
                  normalMap={friezeNormal}
                  normalScale={[0.75, 0.75]}
                  roughness={0.84}
                />
              </mesh>
            </group>
          ))}
          <group position={[0, 7.1, 0]}>
            {[-1.52, 1.52].map((pz, i) => (
              <React.Fragment key={`wpz_${i}`}>
                <mesh geometry={geometries.wingParapetFrontGeom} position={[0, 0.2, pz]} castShadow>
                  <meshStandardMaterial {...sandstonePBR} />
                </mesh>
                {[-1.6, -1.0, -0.4, 0.2, 0.8, 1.4].map((mx, j) => (
                  <mesh key={`wm_${j}`} position={[mx, 0.48, pz]} castShadow>
                    <boxGeometry args={[0.26, 0.18, 0.18]} />
                    <meshStandardMaterial color="#9e825d" roughness={0.85} />
                  </mesh>
                ))}
              </React.Fragment>
            ))}
            <mesh
              geometry={geometries.wingParapetSideGeom}
              position={[wIdx === 0 ? -1.92 : 1.92, 0.2, 0]}
              castShadow
            >
              <meshStandardMaterial {...sandstonePBR} />
            </mesh>
            <mesh geometry={geometries.wingDomeGeom} position={[0, 0.05, 0]} castShadow>
              <meshStandardMaterial {...sandstonePBR} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function LuxuryResidentialTower({ position, isNight }) {
  const [
    travAlbedo,
    travNormal,
    travRough,
    granAlbedo,
    granNormal,
    granRough,
    woodAlbedo,
    woodNormal,
  ] = useTexture([
    '/textures/luxury/travertine_albedo.png',
    '/textures/luxury/travertine_normal.png',
    '/textures/luxury/travertine_roughness.png',
    '/textures/highrise/dark_stone_albedo.png',
    '/textures/highrise/dark_stone_normal.png',
    '/textures/highrise/dark_stone_roughness.png',
    '/textures/luxury/wood_slat_albedo.png',
    '/textures/luxury/wood_slat_normal.png',
  ]);

  useMemo(() => {
    [travAlbedo, granAlbedo, woodAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [travNormal, travRough, granNormal, granRough, woodNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
  }, [travAlbedo, travNormal, travRough, granAlbedo, granNormal, granRough, woodAlbedo, woodNormal]);

  const geos = useMemo(() => {
    const makeRoundedSlab = (w, d, r, h) => {
      const s = new THREE.Shape();
      const hw = w / 2, hd = d / 2;
      s.moveTo(-hw + r, -hd);
      s.lineTo(hw - r, -hd);
      s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r);
      s.quadraticCurveTo(hw, hd, hw - r, hd);
      s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r);
      s.lineTo(-hw, -hd + r);
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 });
      g.rotateX(-Math.PI / 2);
      return unwrapBoxUVs(g, 0.35);
    };
    return {
      balconySlab: makeRoundedSlab(5.6, 5.6, 0.9, 0.24),
      woodSoffit: makeRoundedSlab(5.4, 5.4, 0.85, 0.05),
      glassRail: makeRoundedSlab(5.52, 5.52, 0.88, 0.45),
      coreGlass: unwrapBoxUVs(new THREE.BoxGeometry(4.4, 17.6, 4.4), 0.35),
      graniteSpine: unwrapBoxUVs(new THREE.BoxGeometry(1.15, 18.0, 4.75), 0.38),
    };
  }, []);

  const travMat = {
    color: '#efe2cb',
    map: travAlbedo,
    normalMap: travNormal,
    normalScale: [0.65, 0.65],
    roughnessMap: travRough,
    roughness: 0.8,
  };
  const graniteMat = {
    color: '#767c85',
    map: granAlbedo,
    normalMap: granNormal,
    normalScale: [0.7, 0.7],
    roughnessMap: granRough,
    roughness: 0.65,
  };
  const woodMat = {
    map: woodAlbedo,
    normalMap: woodNormal,
    normalScale: [0.75, 0.75],
    roughness: 0.75,
  };
  const champagneMat = { color: '#caa774', metalness: 0.86, roughness: 0.24 };
  const glassWallMat = {
    color: '#1b2b38',
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    emissive: '#ffcf87',
    emissiveIntensity: isNight ? 0.85 : 0.22,
  };

  return (
    <group position={position} name="LuxuryResidentialTower">
      {/* Floor-to-Ceiling Reflective Glass Core with Warm Interior Glow */}
      <mesh geometry={geos.coreGlass} position={[0, 8.8, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...glassWallMat} />
      </mesh>

      {/* Dark Granite Vertical Accent Spine & Champagne Corner Fins */}
      <mesh geometry={geos.graniteSpine} position={[0, 9.0, 0]} castShadow>
        <meshStandardMaterial {...graniteMat} />
      </mesh>
      <mesh geometry={geos.graniteSpine} position={[0, 9.0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <meshStandardMaterial {...graniteMat} />
      </mesh>
      {[-2.25, 2.25].map((fx) =>
        [-2.25, 2.25].map((fz) => (
          <mesh key={`fin_${fx}_${fz}`} position={[fx, 9.0, fz]} castShadow>
            <boxGeometry args={[0.1, 18.0, 0.1]} />
            <meshStandardMaterial {...champagneMat} />
          </mesh>
        ))
      )}

      {/* 6 Tiers of Curved Travertine Balconies, Wood Soffits, Glass Railings & Planters */}
      {[2.4, 5.2, 8.0, 10.8, 13.6, 16.4].map((by, idx) => (
        <group key={`luxf_${idx}`} position={[0, by, 0]}>
          <mesh geometry={geos.balconySlab} position={[0, 0, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...travMat} />
          </mesh>
          <mesh geometry={geos.woodSoffit} position={[0, -0.05, 0]}>
            <meshStandardMaterial {...woodMat} />
          </mesh>
          <mesh geometry={geos.glassRail} position={[0, 0.24, 0]}>
            <meshPhysicalMaterial color="#88b8d0" transparent opacity={0.38} roughness={0.08} clearcoat={1.0} />
          </mesh>
          <mesh geometry={geos.balconySlab} position={[0, 0.68, 0]} scale={[0.99, 0.22, 0.99]}>
            <meshStandardMaterial {...champagneMat} />
          </mesh>
          {/* Balcony Greenery Planters */}
          <mesh position={[1.95, 0.38, 1.95]} castShadow>
            <dodecahedronGeometry args={[0.26, 1]} />
            <meshStandardMaterial color="#2f5e2c" roughness={0.85} />
          </mesh>
          <mesh position={[-1.95, 0.38, 1.95]} castShadow>
            <dodecahedronGeometry args={[0.22, 1]} />
            <meshStandardMaterial color="#3b6b34" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Detailed Rooftop Pergola with Wood Slats, Parapet & HVAC */}
      <mesh geometry={geos.balconySlab} position={[0, 18.0, 0]} castShadow>
        <meshStandardMaterial {...travMat} />
      </mesh>
      <mesh geometry={geos.woodSoffit} position={[0, 18.75, 0]} scale={[0.92, 1.6, 0.92]} castShadow>
        <meshStandardMaterial {...woodMat} />
      </mesh>
      <mesh position={[0, 18.4, 0]} castShadow>
        <boxGeometry args={[2.4, 0.75, 2.4]} />
        <meshStandardMaterial {...graniteMat} />
      </mesh>
    </group>
  );
}

function TajPalaceModel({ isNight, facadeTex, facadeEmi }) {
  const [
    tajStoneAlbedo,
    tajStoneNormal,
    tajStoneRough,
    tajDomeAlbedo,
    tajDomeNormal,
    tajDomeRough,
  ] = useTexture([
    '/textures/taj/taj_stone_albedo.png',
    '/textures/taj/taj_stone_normal.png',
    '/textures/taj/taj_stone_roughness.png',
    '/textures/taj/taj_dome_albedo.png',
    '/textures/taj/taj_dome_normal.png',
    '/textures/taj/taj_dome_roughness.png',
  ]);

  useMemo(() => {
    [tajStoneAlbedo, tajDomeAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [tajStoneNormal, tajStoneRough, tajDomeNormal, tajDomeRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [tajStoneAlbedo, tajStoneNormal, tajStoneRough, tajDomeAlbedo, tajDomeNormal, tajDomeRough]);

  const geos = useMemo(() => {
    // True onion dome lathe profile (bulbous lower curve tapering to cupola base)
    const onionPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(2.35, 0.0),
      new THREE.Vector2(2.55, 0.65),
      new THREE.Vector2(2.45, 1.45),
      new THREE.Vector2(2.05, 2.35),
      new THREE.Vector2(1.38, 3.15),
      new THREE.Vector2(0.68, 3.65),
      new THREE.Vector2(0.55, 3.8),
    ];
    const mainDomeGeo = new THREE.LatheGeometry(onionPts, 32);

    // Exact-profile TubeGeometry rib hugging the onion dome contour
    const ribCurve = new THREE.CatmullRomCurve3(
      onionPts.slice(1).map((p) => new THREE.Vector3(p.x + 0.03, p.y, 0))
    );
    const mainRibGeo = new THREE.TubeGeometry(ribCurve, 20, 0.055, 6, false);

    const smallOnionPts = onionPts.map((p) => new THREE.Vector2(p.x * 0.36, p.y * 0.38));
    const smallDomeGeo = new THREE.LatheGeometry(smallOnionPts, 20);
    const smallRibCurve = new THREE.CatmullRomCurve3(
      smallOnionPts.slice(1).map((p) => new THREE.Vector3(p.x + 0.02, p.y, 0))
    );
    const smallRibGeo = new THREE.TubeGeometry(smallRibCurve, 14, 0.026, 5, false);

    const cupolaPts = onionPts.map((p) => new THREE.Vector2(p.x * 0.28, p.y * 0.28));
    const cupolaDomeGeo = new THREE.LatheGeometry(cupolaPts, 18);

    // Beveled Pointed Moorish Arch Surround (ExtrudeGeometry)
    const archShape = new THREE.Shape();
    archShape.moveTo(-0.52, -0.55);
    archShape.lineTo(-0.52, 0.15);
    archShape.quadraticCurveTo(-0.52, 0.55, 0, 0.78);
    archShape.quadraticCurveTo(0.52, 0.55, 0.52, 0.15);
    archShape.lineTo(0.52, -0.55);
    archShape.lineTo(0.38, -0.55);
    archShape.lineTo(0.38, 0.14);
    archShape.quadraticCurveTo(0.38, 0.44, 0, 0.62);
    archShape.quadraticCurveTo(-0.38, 0.44, -0.38, 0.14);
    archShape.lineTo(-0.38, -0.55);
    archShape.closePath();
    const archFrameGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    archFrameGeo.translate(0, 0, -0.07);

    // Pitched red roof prism for side courtyard wings (exact 3.8 x 6.4 footprint + eave overhang)
    const wingRoofShape = new THREE.Shape();
    wingRoofShape.moveTo(-2.08, 0);
    wingRoofShape.lineTo(0, 1.35);
    wingRoofShape.lineTo(2.08, 0);
    wingRoofShape.closePath();
    const wingRoofGeo = new THREE.ExtrudeGeometry(wingRoofShape, { depth: 6.68, bevelEnabled: false });
    wingRoofGeo.translate(0, 0, -3.34);

    // Pitched red roof prism along X
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.45, 0);
    roofShape.lineTo(0, 1.45);
    roofShape.lineTo(2.45, 0);
    roofShape.closePath();
    const pitchedRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 16.4, bevelEnabled: false });
    pitchedRoofGeo.translate(0, 0, -8.2);
    pitchedRoofGeo.rotateY(Math.PI / 2);

    // Triangular gable prism
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.75, 0);
    gableShape.lineTo(0, 0.85);
    gableShape.lineTo(0.75, 0);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    gableGeo.translate(0, 0, -0.225);

    const endTowerOnionPts = onionPts.map((p) => new THREE.Vector2(p.x * 0.56, p.y * 0.56));
    const endTowerDomeGeo = new THREE.LatheGeometry(endTowerOnionPts, 24);
    const endTowerRibCurve = new THREE.CatmullRomCurve3(
      endTowerOnionPts.slice(1).map((p) => new THREE.Vector3(p.x + 0.025, p.y, 0))
    );
    const endTowerRibGeo = new THREE.TubeGeometry(endTowerRibCurve, 16, 0.032, 5, false);

    return {
      mainDomeGeo,
      mainRibGeo,
      smallDomeGeo,
      smallRibGeo,
      cupolaDomeGeo,
      archFrameGeo,
      pitchedRoofGeo,
      wingRoofGeo,
      gableGeo,
      endTowerDomeGeo,
      endTowerRibGeo,
      balusterGeo: new THREE.CylinderGeometry(0.022, 0.03, 0.22, 6),
      corbelGeo: new THREE.BoxGeometry(0.08, 0.12, 0.16),
      roofRidgeGeo: new THREE.BoxGeometry(0.05, 0.06, 2.75),
      mainWallGeo: unwrapBoxUVs(new THREE.BoxGeometry(16.4, 8.6, 4.6), 0.32),
      drumGeo: unwrapBoxUVs(new THREE.BoxGeometry(4.8, 2.7, 4.8), 0.32),
      turretGeo: unwrapBoxUVs(new THREE.CylinderGeometry(0.76, 0.82, 2.6, 12), 0.32),
      endTowerGeo: unwrapBoxUVs(new THREE.CylinderGeometry(1.18, 1.24, 9.2, 16), 0.32),
      sideWingGeo: unwrapBoxUVs(new THREE.BoxGeometry(3.8, 7.8, 6.4), 0.32),
    };
  }, []);

  const stoneMat = {
    color: '#a8a196',
    map: tajStoneAlbedo,
    normalMap: tajStoneNormal,
    normalScale: [1.15, 1.15],
    roughnessMap: tajStoneRough,
    roughness: 0.96,
    metalness: 0.03,
  };

  const domeMat = {
    color: '#c42e24',
    map: tajDomeAlbedo,
    normalMap: tajDomeNormal,
    normalScale: [0.68, 0.68],
    roughnessMap: tajDomeRough,
    roughness: 0.66,
    metalness: 0.14,
  };

  const trimMat = { color: '#f3efe6', roughness: 0.6, metalness: 0.04 };
  const brassMat = { color: '#d4a843', roughness: 0.25, metalness: 0.86 };
  const glassMat = {
    color: '#0d141d',
    roughness: 0.14,
    metalness: 0.72,
    emissive: '#ffcf87',
    emissiveIntensity: isNight ? 0.68 : 0.04,
  };

  const balusterRef = useRef();
  const corbelRef = useRef();
  const ridgeRef = useRef();

  const { balusterMatrices, corbelMatrices, ridgeMatrices } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const bMats = [];
    const cMats = [];
    const rMats = [];

    [-6.8, -5.2, -3.6, 3.6, 5.2, 6.8].forEach((bx) => {
      [2.4, 3.9, 5.4].forEach((by) => {
        for (let k = -4; k <= 4; k++) {
          dummy.position.set(bx + k * 0.12, by, 5.14);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bMats.push(dummy.matrix.clone());
        }
      });
    });
    [2.15, 3.65, 5.15, 6.65].forEach((fy) => {
      for (let k = -13; k <= 13; k++) {
        dummy.position.set(k * 0.135, fy, 5.04);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bMats.push(dummy.matrix.clone());
      }
    });

    [3.38, 4.88, 6.38, 7.88, 8.78].forEach((cy) => {
      for (let x = -7.8; x <= 7.8; x += 0.55) {
        dummy.position.set(x, cy, 4.68);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cMats.push(dummy.matrix.clone());
      }
    });

    for (let x = -7.8; x <= 7.8; x += 0.45) {
      dummy.position.set(x, 9.52, 3.42);
      dummy.rotation.set(0.54, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());

      dummy.position.set(x, 9.52, 0.98);
      dummy.rotation.set(-0.54, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());
    }

    return { balusterMatrices: bMats, corbelMatrices: cMats, ridgeMatrices: rMats };
  }, []);

  useLayoutEffect(() => {
    if (balusterRef.current) {
      balusterMatrices.forEach((m, i) => balusterRef.current.setMatrixAt(i, m));
      balusterRef.current.instanceMatrix.needsUpdate = true;
    }
    if (corbelRef.current) {
      corbelMatrices.forEach((m, i) => corbelRef.current.setMatrixAt(i, m));
      corbelRef.current.instanceMatrix.needsUpdate = true;
    }
    if (ridgeRef.current) {
      ridgeMatrices.forEach((m, i) => ridgeRef.current.setMatrixAt(i, m));
      ridgeRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [balusterMatrices, corbelMatrices, ridgeMatrices]);

  return (
    <group name="TajMahalPalace">
      {/* Courtyard Stone Plinth & Pool */}
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[17.8, 0.4, 13.0]} />
        <meshStandardMaterial color="#b8ae9c" roughness={0.88} />
      </mesh>
      {/* Courtyard Reflective Pool with Carved White Marble Coping Border */}
      <group position={[0, 0.42, -3.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6.5, 4.2]} />
          <meshPhysicalMaterial
            color="#155e8a"
            roughness={0.08}
            metalness={0.18}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
            ior={1.333}
            reflectivity={0.95}
          />
        </mesh>
        {[-2.2, 2.2].map((pz, i) => (
          <mesh key={`pcopz_${i}`} position={[0, 0.06, pz]} receiveShadow>
            <boxGeometry args={[6.9, 0.14, 0.24]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        ))}
        {[-3.35, 3.35].map((px, i) => (
          <mesh key={`pcopx_${i}`} position={[px, 0.06, 0]} receiveShadow>
            <boxGeometry args={[0.24, 0.14, 4.64]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        ))}
      </group>

      {/* Trimmed Green Promenade Hedges Flanking Entrance */}
      {[-5.3, 5.3].map((hx, i) => (
        <mesh key={`hedge_${i}`} position={[hx, 0.56, 4.95]} castShadow receiveShadow>
          <boxGeometry args={[5.8, 0.34, 0.42]} />
          <meshStandardMaterial color="#2e5e22" roughness={0.92} />
        </mesh>
      ))}

      {/* Main Symmetrical Heritage Palace Wing (Facing Front +Z) */}
      <mesh geometry={geos.mainWallGeo} position={[0, 4.5, 2.2]} castShadow receiveShadow>
        <meshStandardMaterial {...stoneMat} />
      </mesh>

      {/* Instanced 3D Balusters, Cornice Corbels & Roof Tile Ridges */}
      <instancedMesh ref={balusterRef} args={[geos.balusterGeo, null, balusterMatrices.length]} castShadow>
        <meshStandardMaterial {...trimMat} />
      </instancedMesh>
      <instancedMesh ref={corbelRef} args={[geos.corbelGeo, null, corbelMatrices.length]} castShadow>
        <meshStandardMaterial {...trimMat} />
      </instancedMesh>
      <instancedMesh ref={ridgeRef} args={[geos.roofRidgeGeo, null, ridgeMatrices.length]} castShadow>
        <meshStandardMaterial color="#8f1e18" roughness={0.62} />
      </instancedMesh>

      {/* Twin Prominent End Cylindrical Corner Towers with Balconies, Arched Windows & Ribbed Red Domes */}
      {[-8.2, 8.2].map((tx, tIdx) => (
        <group key={`endtower_${tIdx}`} position={[tx, 0.4, 2.2]}>
          <mesh geometry={geos.endTowerGeo} position={[0, 4.6, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...stoneMat} />
          </mesh>
          {[1.55, 3.05, 4.55, 6.05, 7.55, 9.15].map((cy, cIdx) => (
            <mesh key={`tc_${cIdx}`} position={[0, cy, 0]}>
              <cylinderGeometry args={[1.36, 1.24, 0.2, 16]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((tw) => (
            <group key={`etw_${tw}`} rotation={[0, (tw / 8) * Math.PI * 2, 0]}>
              <mesh position={[0, 8.35, 1.18]}>
                <boxGeometry args={[0.36, 0.95, 0.08]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.archFrameGeo} position={[0, 8.35, 1.2]} scale={[0.42, 0.72, 0.6]}>
                <meshStandardMaterial {...trimMat} />
              </mesh>
            </group>
          ))}
          <mesh geometry={geos.endTowerDomeGeo} position={[0, 9.25, 0]} castShadow>
            <meshStandardMaterial {...domeMat} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((vr) => (
            <mesh
              key={`etvr_${vr}`}
              geometry={geos.endTowerRibGeo}
              position={[0, 9.25, 0]}
              rotation={[0, (vr / 8) * Math.PI * 2, 0]}
            >
              <meshStandardMaterial color="#8c231c" roughness={0.55} />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((hr) => (
            <mesh key={`ethr_${hr}`} position={[0, 9.6 + hr * 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.36 - hr * 0.17, 0.028, 6, 20]} />
              <meshStandardMaterial color="#8c231c" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 11.45, 0]}>
            <cylinderGeometry args={[0.34, 0.42, 0.18, 12]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0, 11.78, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial {...brassMat} />
          </mesh>
          <mesh position={[0, 12.42, 0]}>
            <coneGeometry args={[0.1, 1.2, 8]} />
            <meshStandardMaterial {...brassMat} />
          </mesh>
        </group>
      ))}

      {/* Rear Courtyard Side Wings (Complete 4-floor arched windows, cornices & red pitched roofs) */}
      {[-6.2, 6.2].map((wx) => (
        <group key={wx} position={[wx, 4.1, -2.6]}>
          <mesh geometry={geos.sideWingGeo} castShadow receiveShadow>
            <meshStandardMaterial {...stoneMat} />
          </mesh>
          {/* Horizontal White Cornices on all 4 wing faces */}
          {[-2.2, -0.7, 0.8, 2.3, 3.8].map((cy, cIdx) => (
            <mesh key={`wcor_${cIdx}`} position={[0, cy, 0]} castShadow>
              <boxGeometry args={[4.05, 0.16, 6.65]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
          ))}
          {/* Side Wing Pitched Red Roof (exact rectangular fit over 3.8 x 6.4 wing) */}
          <mesh geometry={geos.wingRoofGeo} position={[0, 3.88, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...domeMat} />
          </mesh>
          <mesh position={[0, 5.24, 0]} castShadow>
            <boxGeometry args={[0.16, 0.12, 6.72]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          {/* Individual Framed Arched Windows on Outer Side & Rear Faces */}
          {[-1.5, 0.0, 1.5, 3.0].map((wy, fIdx) => (
            <React.Fragment key={`wf_${fIdx}`}>
              {[-1.9, 0, 1.9].map((wz, wIdx) => (
                <group key={`sow_${fIdx}_${wIdx}`} position={[wx > 0 ? 1.92 : -1.92, wy, wz]} rotation={[0, wx > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                  <mesh>
                    <boxGeometry args={[0.78, 0.92, 0.08]} />
                    <meshStandardMaterial {...glassMat} />
                  </mesh>
                  <mesh geometry={geos.archFrameGeo} position={[0, 0.06, 0.03]} scale={[0.78, 0.72, 0.55]}>
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                  <mesh position={[0, 0, 0.05]}>
                    <boxGeometry args={[0.04, 0.86, 0.04]} />
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                  <mesh position={[0, -0.46, 0.06]}>
                    <boxGeometry args={[0.92, 0.12, 0.14]} />
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                </group>
              ))}
              {[-1.0, 1.0].map((rx, rIdx) => (
                <group key={`srw_${fIdx}_${rIdx}`} position={[rx, wy, -3.22]} rotation={[0, Math.PI, 0]}>
                  <mesh>
                    <boxGeometry args={[0.78, 0.92, 0.08]} />
                    <meshStandardMaterial {...glassMat} />
                  </mesh>
                  <mesh geometry={geos.archFrameGeo} position={[0, 0.06, 0.03]} scale={[0.78, 0.72, 0.55]}>
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                  <mesh position={[0, 0, 0.05]}>
                    <boxGeometry args={[0.04, 0.86, 0.04]} />
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                </group>
              ))}
            </React.Fragment>
          ))}
        </group>
      ))}

      {/* Main Rear Courtyard Facade (z = -0.1) — Cornices & Arched Windows */}
      <group position={[0, 0.4, -0.12]} rotation={[0, Math.PI, 0]}>
        {[1.55, 3.05, 4.55, 6.05, 7.55, 8.45].map((cy, i) => (
          <mesh key={`rcor_${i}`} position={[0, cy, 0.08]}>
            <boxGeometry args={[16.5, 0.16, 0.24]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        ))}
        {[2.25, 3.75, 5.25, 6.75].map((fy, fIdx) =>
          [-3.2, -1.6, 0, 1.6, 3.2].map((wx, wIdx) => (
            <group key={`rearw_${fIdx}_${wIdx}`} position={[wx, fy, 0.04]}>
              <mesh>
                <boxGeometry args={[0.88, 0.98, 0.08]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.archFrameGeo} position={[0, 0.06, 0.03]} scale={[0.88, 0.78, 0.55]}>
                <meshStandardMaterial {...trimMat} />
              </mesh>
              <mesh position={[0, 0, 0.05]}>
                <boxGeometry args={[0.04, 0.92, 0.04]} />
                <meshStandardMaterial {...trimMat} />
              </mesh>
            </group>
          ))
        )}
      </group>

      {/* Symmetrical Front Facade Architectural Detailing (z = 4.52) */}
      <group position={[0, 0.4, 4.52]}>
        {/* Ground Floor Pointed Moorish Arcade (11 deep recessed arches with white archivolts) */}
        {[-7.2, -5.8, -4.4, -3.0, -1.5, 0, 1.5, 3.0, 4.4, 5.8, 7.2].map((ax, i) => (
          <group key={`arc_${i}`} position={[ax, 0.72, 0]}>
            <mesh position={[0, 0, -0.06]}>
              <boxGeometry args={[0.92, 1.35, 0.24]} />
              <meshStandardMaterial color="#151210" roughness={0.9} />
            </mesh>
            <mesh geometry={geos.archFrameGeo} position={[0, 0.12, 0.04]} scale={[0.98, 1.02, 1.0]}>
              <meshStandardMaterial {...trimMat} />
            </mesh>
            {/* Carved Circular Spandrel Medallions flanking the arch */}
            {[-0.42, 0.42].map((mx, mIdx) => (
              <mesh key={`med_${mIdx}`} position={[mx, 0.66, 0.08]}>
                <torusGeometry args={[0.075, 0.022, 6, 12]} />
                <meshStandardMaterial {...trimMat} />
              </mesh>
            ))}
            {[-0.5, 0.5].map((px, pIdx) => (
              <mesh key={`apil_${pIdx}`} position={[px, 0, 0.06]}>
                <boxGeometry args={[0.14, 1.38, 0.16]} />
                <meshStandardMaterial {...stoneMat} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Horizontal White Cornices & Floor Mouldings */}
        {[1.55, 3.05, 4.55, 6.05, 7.55, 8.45].map((cy, i) => (
          <mesh key={`cor_${i}`} position={[0, cy, 0.12]} castShadow>
            <boxGeometry args={[16.7, 0.18, 0.34]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        ))}

        {/* Central Projecting Pavilion (4 Tiers of Triple Moorish Pointed Arches + Steep Pinnacle Gable) */}
        <group position={[0, 0, 0.28]}>
          <mesh position={[0, 4.3, -0.1]} castShadow receiveShadow>
            <boxGeometry args={[4.15, 8.5, 0.48]} />
            <meshStandardMaterial {...stoneMat} />
          </mesh>
          {[2.2, 3.7, 5.2, 6.7].map((fy, fIdx) => (
            <group key={`cfloor_${fIdx}`} position={[0, fy, 0.15]}>
              {[-1.25, 0, 1.25].map((wx, wIdx) => (
                <group key={`cw_${wIdx}`} position={[wx, 0, 0]}>
                  {/* Recessed Glass + Multi-Pane White Mullions & Transom */}
                  <mesh>
                    <boxGeometry args={[wIdx === 1 ? 1.26 : 0.86, 1.06, 0.12]} />
                    <meshStandardMaterial {...glassMat} />
                  </mesh>
                  {[-0.25, 0, 0.25].map((mx, mIdx) => (
                    <mesh key={`cmul_${mIdx}`} position={[mx, 0.05, 0.065]}>
                      <boxGeometry args={[0.04, 0.92, 0.04]} />
                      <meshStandardMaterial {...trimMat} />
                    </mesh>
                  ))}
                  <mesh position={[0, 0.16, 0.065]}>
                    <boxGeometry args={[wIdx === 1 ? 1.24 : 0.84, 0.038, 0.04]} />
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                  {/* Beveled Pointed Moorish Arch Surround */}
                  <mesh
                    geometry={geos.archFrameGeo}
                    position={[0, 0.08, 0.05]}
                    scale={[wIdx === 1 ? 1.28 : 0.9, 0.92, 0.85]}
                  >
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                  {/* White Stone Balustrade */}
                  <mesh position={[0, -0.45, 0.09]}>
                    <boxGeometry args={[wIdx === 1 ? 1.32 : 0.92, 0.26, 0.1]} />
                    <meshStandardMaterial {...trimMat} />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
          {/* Central Steep Triangular White-Trimmed Stone Gable + Dual Sloping Bargeboards + Stepped Pinnacle */}
          <mesh geometry={geos.gableGeo} position={[0, 8.45, 0.02]} scale={[2.4, 2.2, 1.1]} castShadow>
            <meshStandardMaterial {...stoneMat} />
          </mesh>
          <mesh position={[-0.92, 9.38, 0.2]} rotation={[0, 0, 0.8]}>
            <boxGeometry args={[2.65, 0.16, 0.24]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0.92, 9.38, 0.2]} rotation={[0, 0, -0.8]}>
            <boxGeometry args={[2.65, 0.16, 0.24]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0, 10.65, 0.06]} castShadow>
            <boxGeometry args={[0.36, 0.85, 0.36]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        </group>

        {/* Left & Right Symmetrical Projecting Jharokha Bay Balconies (3 bays per side, 3 floors + Gable) */}
        {[-6.8, -5.2, -3.6, 3.6, 5.2, 6.8].map((bx, bIdx) => (
          <group key={`bay_${bIdx}`} position={[bx, 0, 0.34]}>
            {[2.35, 3.85, 5.35].map((by, fIdx) => (
              <group key={`bf_${fIdx}`} position={[0, by, 0]}>
                {/* Recessed Glass + Corner Stone Piers + White Mullion */}
                <mesh position={[0, 0.1, 0]} castShadow>
                  <boxGeometry args={[1.05, 0.92, 0.48]} />
                  <meshStandardMaterial {...glassMat} />
                </mesh>
                {[-0.5, 0.5].map((px, pIdx) => (
                  <mesh key={`bpier_${pIdx}`} position={[px, 0.1, 0.12]}>
                    <boxGeometry args={[0.12, 0.96, 0.28]} />
                    <meshStandardMaterial {...stoneMat} />
                  </mesh>
                ))}
                <mesh position={[0, 0.1, 0.25]}>
                  <boxGeometry args={[0.05, 0.88, 0.04]} />
                  <meshStandardMaterial {...trimMat} />
                </mesh>
                {/* Carved White Stone Balustrade */}
                <mesh position={[0, -0.35, 0.18]}>
                  <boxGeometry args={[1.18, 0.34, 0.34]} />
                  <meshStandardMaterial {...trimMat} />
                </mesh>
                {/* Sloped Red Chhajja Eave */}
                <mesh position={[0, 0.62, 0.12]} rotation={[0.35, 0, 0]} castShadow>
                  <boxGeometry args={[1.22, 0.12, 0.56]} />
                  <meshStandardMaterial {...domeMat} />
                </mesh>
              </group>
            ))}
            {/* Top Red Triangular Jharokha Roof Gable + Dual Sloping White Bargeboards */}
            <mesh geometry={geos.gableGeo} position={[0, 6.25, 0.12]} scale={[0.88, 1.05, 1.15]} castShadow>
              <meshStandardMaterial {...domeMat} />
            </mesh>
            <mesh position={[-0.36, 6.72, 0.36]} rotation={[0, 0, 0.88]}>
              <boxGeometry args={[1.1, 0.085, 0.12]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
            <mesh position={[0.36, 6.72, 0.36]} rotation={[0, 0, -0.88]}>
              <boxGeometry args={[1.1, 0.085, 0.12]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>

            {/* 4th Floor Arched Window with Beveled Moorish Surround & Mullion */}
            <group position={[0, 6.85, -0.2]}>
              <mesh>
                <boxGeometry args={[0.85, 0.95, 0.12]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh position={[0, 0, 0.065]}>
                <boxGeometry args={[0.04, 0.9, 0.04]} />
                <meshStandardMaterial {...trimMat} />
              </mesh>
              <mesh geometry={geos.archFrameGeo} position={[0, 0.08, 0.04]} scale={[0.88, 0.78, 0.65]}>
                <meshStandardMaterial {...trimMat} />
              </mesh>
            </group>

            {/* 5th Floor Wide Mullioned Gallery + Roofline Gable */}
            <group position={[0, 7.98, -0.18]}>
              <mesh>
                <boxGeometry args={[1.38, 0.72, 0.12]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              {[-0.4, 0, 0.4].map((mx, mIdx) => (
                <mesh key={`g5m_${mIdx}`} position={[mx, 0, 0.065]}>
                  <boxGeometry args={[0.045, 0.72, 0.04]} />
                  <meshStandardMaterial {...trimMat} />
                </mesh>
              ))}
              <mesh position={[0, -0.38, 0.08]}>
                <boxGeometry args={[1.45, 0.16, 0.14]} />
                <meshStandardMaterial {...trimMat} />
              </mesh>
            </group>
            <mesh geometry={geos.gableGeo} position={[0, 8.45, -0.16]} scale={[1.05, 0.95, 1.0]} castShadow>
              <meshStandardMaterial {...trimMat} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Main Pitched Red Roof */}
      <mesh geometry={geos.pitchedRoofGeo} position={[0, 8.8, 2.2]} castShadow>
        <meshStandardMaterial {...domeMat} />
      </mesh>

      {/* Flanking End Roof Cupolas with White Spires */}
      {[-6.6, 6.6].map((ex, i) => (
        <group key={`endcup_${i}`} position={[ex, 9.75, 2.2]}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.55, 0.68, 0.7, 12]} />
            <meshStandardMaterial {...domeMat} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.62, 0.58, 0.12, 12]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0, 1.42, 0]}>
            <coneGeometry args={[0.11, 1.35, 8]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
        </group>
      ))}

      {/* Central Stone Masonry Drum + Iconic Red Onion Dome + Exact Ribs + Windowed Lantern + 4 Corner Turrets */}
      <group position={[0, 8.8, 2.2]}>
        <mesh geometry={geos.drumGeo} position={[0, 1.35, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...stoneMat} />
        </mesh>
        {/* Twin Gothic Arched Mullioned Windows on Drum Faces */}
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rotY, fIdx) => (
          <group key={`drumwin_${fIdx}`} rotation={[0, rotY, 0]}>
            <mesh position={[0, 1.45, 2.42]}>
              <boxGeometry args={[1.45, 1.25, 0.08]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            {[-0.38, 0, 0.38].map((mx, mIdx) => (
              <mesh key={`dm_${mIdx}`} position={[mx, 1.45, 2.47]}>
                <boxGeometry args={[0.06, 1.26, 0.04]} />
                <meshStandardMaterial {...trimMat} />
              </mesh>
            ))}
            <mesh position={[0, 2.15, 2.45]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.92, 0.92, 0.08]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.75, 0]}>
          <boxGeometry args={[5.18, 0.28, 5.18]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>

        {/* Decorative Circular White Moulding Base under Main Dome */}
        <mesh position={[0, 2.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.38, 0.14, 10, 32]} />
          <meshStandardMaterial {...trimMat} />
        </mesh>

        {/* Large Red Onion-Shaped Main Dome */}
        <mesh geometry={geos.mainDomeGeo} position={[0, 2.85, 0]} castShadow>
          <meshStandardMaterial {...domeMat} />
        </mesh>
        {/* 16 Exact-Profile Vertical Decorative Ribs */}
        {Array.from({ length: 16 }).map((_, rIdx) => (
          <mesh
            key={`rib_${rIdx}`}
            geometry={geos.mainRibGeo}
            position={[0, 2.85, 0]}
            rotation={[0, (rIdx / 16) * Math.PI * 2, 0]}
            castShadow
          >
            <meshStandardMaterial color="#871c16" roughness={0.54} />
          </mesh>
        ))}
        {/* Horizontal Segmented Masonry Rings on Main Dome */}
        {[
          { y: 3.65, r: 2.54 },
          { y: 4.55, r: 2.38 },
          { y: 5.45, r: 1.85 },
        ].map((ring, idx) => (
          <mesh key={`mdring_${idx}`} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[ring.r, 0.032, 6, 32]} />
            <meshStandardMaterial color="#7d1914" roughness={0.58} />
          </mesh>
        ))}

        {/* Top Octagonal Windowed Lantern Cupola + Small Red Dome + Multi-Tiered Finial */}
        <group position={[0, 6.62, 0]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.7, 0.74, 0.96, 8]} />
            <meshStandardMaterial {...stoneMat} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((lIdx) => (
            <group key={`lwin_${lIdx}`} rotation={[0, (lIdx / 8) * Math.PI * 2, 0]}>
              <mesh position={[0, 0.48, 0.67]}>
                <boxGeometry args={[0.24, 0.48, 0.06]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.98, 0]}>
            <cylinderGeometry args={[0.84, 0.72, 0.16, 8]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh geometry={geos.cupolaDomeGeo} position={[0, 1.05, 0]} castShadow>
            <meshStandardMaterial {...domeMat} />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.26, 0.34, 0.12, 10]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0, 2.38, 0]}>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshStandardMaterial {...trimMat} />
          </mesh>
          <mesh position={[0, 2.9, 0]}>
            <coneGeometry args={[0.1, 0.95, 8]} />
            <meshStandardMaterial {...brassMat} />
          </mesh>
        </group>

        {/* 4 Surrounding Corner Stone Turrets with Arched Windows, Ribbed Red Domes & Ornate Spires */}
        {[
          [-2.2, -2.2],
          [2.2, -2.2],
          [-2.2, 2.2],
          [2.2, 2.2],
        ].map(([tx, tz], i) => (
          <group key={`ctur_${i}`} position={[tx, 0.2, tz]}>
            <mesh geometry={geos.turretGeo} position={[0, 1.3, 0]} castShadow>
              <meshStandardMaterial {...stoneMat} />
            </mesh>
            {/* Recessed Arched Turret Windows around Drum */}
            {[0, 1, 2, 3, 4, 5].map((tw) => (
              <group key={`tw_${tw}`} rotation={[0, (tw / 6) * Math.PI * 2, 0]}>
                <mesh position={[0, 1.65, 0.78]}>
                  <boxGeometry args={[0.26, 0.65, 0.06]} />
                  <meshStandardMaterial {...glassMat} />
                </mesh>
                <mesh position={[0, 2.02, 0.79]} rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[0.18, 0.18, 0.06]} />
                  <meshStandardMaterial {...trimMat} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 2.65, 0]}>
              <cylinderGeometry args={[0.94, 0.78, 0.22, 12]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
            <mesh geometry={geos.smallDomeGeo} position={[0, 2.74, 0]} castShadow>
              <meshStandardMaterial {...domeMat} />
            </mesh>
            {/* Vertical + Horizontal Masonry Ribs on Turret Domes */}
            {[0, 1, 2, 3, 4, 5].map((vr) => (
              <mesh
                key={`tvr_${vr}`}
                geometry={geos.smallRibGeo}
                position={[0, 2.74, 0]}
                rotation={[0, (vr / 6) * Math.PI * 2, 0]}
              >
                <meshStandardMaterial color="#8c231c" roughness={0.55} />
              </mesh>
            ))}
            {[0, 1, 2].map((hr) => (
              <mesh key={`hr_${hr}`} position={[0, 3.02 + hr * 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.88 - hr * 0.12, 0.026, 6, 16]} />
                <meshStandardMaterial color="#8c231c" roughness={0.6} />
              </mesh>
            ))}
            <mesh position={[0, 4.18, 0]}>
              <cylinderGeometry args={[0.28, 0.34, 0.14, 10]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
            <mesh position={[0, 4.46, 0]}>
              <sphereGeometry args={[0.11, 8, 8]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
            <mesh position={[0, 4.96, 0]}>
              <coneGeometry args={[0.09, 1.05, 8]} />
              <meshStandardMaterial {...trimMat} />
            </mesh>
          </group>
        ))}
      </group>

    </group>
  );
}

let _indianFlagTex = null;
function getIndianFlagTexture() {
  if (_indianFlagTex) return _indianFlagTex;
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Official 3:2 Indian National Flag bands
  ctx.fillStyle = '#FF9933';
  ctx.fillRect(0, 0, 384, 85.3);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 85.3, 384, 85.4);
  ctx.fillStyle = '#138808';
  ctx.fillRect(0, 170.7, 384, 85.3);

  // Navy Blue Ashoka Chakra with 24 spokes
  const cx = 192;
  const cy = 128;
  const r = 34;
  ctx.strokeStyle = '#000080';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#000080';
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    ctx.stroke();
  }

  _indianFlagTex = new THREE.CanvasTexture(c);
  _indianFlagTex.colorSpace = THREE.SRGBColorSpace;
  _indianFlagTex.anisotropy = 8;
  return _indianFlagTex;
}

function CSMTModel({ isNight }) {
  const csmtFlagRef = useRef();
  const indianFlagTex = useMemo(() => getIndianFlagTexture(), []);
  useFrame(({ clock }) => {
    if (csmtFlagRef.current) {
      csmtFlagRef.current.rotation.y = Math.sin(clock.elapsedTime * 1.75) * 0.14;
    }
  });
  const [
    sandAlbedo,
    sandNormal,
    sandRough,
    basaltAlbedo,
    basaltNormal,
    basaltRough,
    terraAlbedo,
    terraNormal,
    terraRough,
  ] = useTexture([
    '/textures/csmt/csmt_sandstone_albedo.png',
    '/textures/csmt/csmt_sandstone_normal.png',
    '/textures/csmt/csmt_sandstone_roughness.png',
    '/textures/csmt/csmt_basalt_albedo.png',
    '/textures/csmt/csmt_basalt_normal.png',
    '/textures/csmt/csmt_basalt_roughness.png',
    '/textures/csmt/csmt_terracotta_albedo.png',
    '/textures/csmt/csmt_terracotta_normal.png',
    '/textures/csmt/csmt_terracotta_roughness.png',
  ]);

  useMemo(() => {
    [sandAlbedo, basaltAlbedo, terraAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [sandNormal, sandRough, basaltNormal, basaltRough, terraNormal, terraRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [sandAlbedo, sandNormal, sandRough, basaltAlbedo, basaltNormal, basaltRough, terraAlbedo, terraNormal, terraRough]);

  const clockTex = useMemo(() => getRajabaiClockTexture(), []);
  const { basaltAlbedo: csmtStoneAlbedo, basaltNormal: csmtStoneNormal } = useMemo(
    () => getGatewayBasaltTextures(),
    []
  );

  const geos = useMemo(() => {
    // Central ribbed dome lathe profile
    const domePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(2.35, 0.0),
      new THREE.Vector2(2.42, 0.55),
      new THREE.Vector2(2.15, 1.45),
      new THREE.Vector2(1.52, 2.35),
      new THREE.Vector2(0.68, 3.05),
      new THREE.Vector2(0.35, 3.35),
    ];
    const mainDomeGeo = new THREE.LatheGeometry(domePts, 16);
    const mainRibCurve = new THREE.CatmullRomCurve3(
      domePts.slice(1).map((p) => new THREE.Vector3(p.x + 0.04, p.y, 0))
    );
    const mainRibGeo = new THREE.TubeGeometry(mainRibCurve, 18, 0.065, 6, false);

    const sideDomePts = domePts.map((p) => new THREE.Vector2(p.x * 0.55, p.y * 0.55));
    const sideDomeGeo = new THREE.LatheGeometry(sideDomePts, 16);

    // Beveled Gothic Pointed Arch Surround for Portico & Wing Colonnades
    const aShape = new THREE.Shape();
    aShape.moveTo(-0.54, -0.95);
    aShape.lineTo(-0.54, 0.35);
    aShape.quadraticCurveTo(-0.5, 0.85, 0, 1.15);
    aShape.quadraticCurveTo(0.5, 0.85, 0.54, 0.35);
    aShape.lineTo(0.54, -0.95);
    aShape.lineTo(0.39, -0.95);
    aShape.lineTo(0.39, 0.34);
    aShape.quadraticCurveTo(0.36, 0.72, 0, 0.96);
    aShape.quadraticCurveTo(-0.36, 0.72, -0.39, 0.34);
    aShape.lineTo(-0.39, -0.95);
    aShape.closePath();
    const csmtArchGeo = new THREE.ExtrudeGeometry(aShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    csmtArchGeo.translate(0, 0, -0.08);

    // Central Clock Gable
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.35, 0);
    gableShape.lineTo(0, 2.65);
    gableShape.lineTo(2.35, 0);
    gableShape.closePath();
    const centerGableGeo = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.45, bevelEnabled: false }),
      0.32
    );
    centerGableGeo.translate(0, 0, -0.225);

    // Wing Rose-Window Gable
    const wingGableShape = new THREE.Shape();
    wingGableShape.moveTo(-1.45, 0);
    wingGableShape.lineTo(0, 1.65);
    wingGableShape.lineTo(1.45, 0);
    wingGableShape.closePath();
    const wingGableGeo = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(wingGableShape, { depth: 0.35, bevelEnabled: false }),
      0.32
    );
    wingGableGeo.translate(0, 0, -0.175);

    // Pitched Terracotta Wing Roofs
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.6, 0);
    roofShape.lineTo(0, 1.85);
    roofShape.lineTo(2.6, 0);
    roofShape.closePath();
    const wingRoofGeo = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(roofShape, { depth: 12.8, bevelEnabled: false }),
      0.42
    );
    wingRoofGeo.translate(0, 0, -6.4);
    wingRoofGeo.rotateY(Math.PI / 2);

    return {
      mainDomeGeo,
      mainRibGeo,
      sideDomeGeo,
      csmtArchGeo,
      centerGableGeo,
      wingGableGeo,
      wingRoofGeo,
      mainBodyGeo: unwrapBoxUVs(new THREE.BoxGeometry(13.2, 7.6, 5.2), 0.32),
      plinthGeo: unwrapBoxUVs(new THREE.BoxGeometry(14.8, 1.4, 6.2), 0.32),
      porticoGeo: unwrapBoxUVs(new THREE.BoxGeometry(4.6, 8.8, 2.2), 0.32),
      drumGeo: unwrapBoxUVs(new THREE.CylinderGeometry(2.3, 2.45, 3.2, 8), 0.32),
      sideTowerBaseGeo: unwrapBoxUVs(new THREE.BoxGeometry(2.8, 9.2, 3.4), 0.32),
      sideTowerBelfryGeo: unwrapBoxUVs(new THREE.CylinderGeometry(1.25, 1.35, 2.1, 8), 0.35),
      roofRidgeGeo: new THREE.BoxGeometry(0.055, 0.06, 3.15),
      corbelGeo: new THREE.BoxGeometry(0.08, 0.14, 0.18),
    };
  }, []);

  const csmtRidgeRef = useRef();
  const csmtCorbelRef = useRef();
  const { csmtRidgeMats, csmtCorbelMats } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const rMats = [];
    const cMats = [];

    // 3D pitched roof tile ridges along front & rear slopes of wingRoofGeo (12.8 wide)
    for (let x = -6.1; x <= 6.1; x += 0.44) {
      dummy.position.set(x, 9.94, 1.5);
      dummy.rotation.set(0.62, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());

      dummy.position.set(x, 9.94, -1.1);
      dummy.rotation.set(-0.62, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());
    }

    // Cornice corbel brackets along wing & portico cornices
    [3.32, 8.52].forEach((cy) => {
      [-4.4, 4.4].forEach((wx) => {
        for (let k = -2.0; k <= 2.0; k += 0.44) {
          dummy.position.set(wx + k, cy, 2.98);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          cMats.push(dummy.matrix.clone());
        }
      });
    });
    [3.28, 7.82].forEach((cy) => {
      for (let k = -2.2; k <= 2.2; k += 0.44) {
        dummy.position.set(k, cy, 4.46);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cMats.push(dummy.matrix.clone());
      }
    });

    return { csmtRidgeMats: rMats, csmtCorbelMats: cMats };
  }, []);

  useLayoutEffect(() => {
    if (csmtRidgeRef.current) {
      csmtRidgeMats.forEach((m, i) => csmtRidgeRef.current.setMatrixAt(i, m));
      csmtRidgeRef.current.instanceMatrix.needsUpdate = true;
    }
    if (csmtCorbelRef.current) {
      csmtCorbelMats.forEach((m, i) => csmtCorbelRef.current.setMatrixAt(i, m));
      csmtCorbelRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [csmtRidgeMats, csmtCorbelMats]);

  const sandstoneMat = {
    color: '#d4be98',
    map: csmtStoneAlbedo,
    normalMap: csmtStoneNormal,
    normalScale: [0.32, 0.32],
    roughnessMap: sandRough,
    roughness: 0.9,
    metalness: 0.02,
  };

  const basaltMat = {
    color: '#c4bdb0',
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: basaltRough,
    roughness: 0.85,
    metalness: 0.05,
  };

  const terracottaMat = {
    color: '#bf5a40',
    map: terraAlbedo,
    normalMap: terraNormal,
    normalScale: [0.95, 0.95],
    roughnessMap: terraRough,
    roughness: 0.86,
    metalness: 0.03,
  };

  const carvedMat = { color: '#decba8', roughness: 0.8, metalness: 0.03 };
  const glassMat = {
    color: '#12171e',
    roughness: 0.2,
    metalness: 0.65,
    emissive: '#ffd591',
    emissiveIntensity: isNight ? 0.6 : 0.03,
  };

  return (
    <group name="CSMT_Terminus">
      {/* Heritage Entrance Plaza & Dark Basalt Plinth */}
      <mesh position={[0, 0.14, 1.2]} receiveShadow>
        <boxGeometry args={[16.8, 0.28, 12.2]} />
        <meshStandardMaterial color="#b9aa92" roughness={0.88} />
      </mesh>
      <mesh geometry={geos.plinthGeo} position={[0, 0.95, 0.4]} castShadow receiveShadow>
        <meshStandardMaterial {...basaltMat} />
      </mesh>

      {/* Instanced 3D Roof Tile Ridges & Cornice Corbel Brackets (Taj-level detail) */}
      <instancedMesh ref={csmtRidgeRef} args={[geos.roofRidgeGeo, null, csmtRidgeMats.length]} castShadow>
        <meshStandardMaterial color="#8f3825" roughness={0.65} />
      </instancedMesh>
      <instancedMesh ref={csmtCorbelRef} args={[geos.corbelGeo, null, csmtCorbelMats.length]} castShadow>
        <meshStandardMaterial {...carvedMat} />
      </instancedMesh>

      {/* Trimmed Heritage Green Entrance Hedges flanking CSMT Forecourt */}
      {[-4.6, 4.6].map((hx, hIdx) => (
        <mesh key={`chedge_${hIdx}`} position={[hx, 0.44, 4.55]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.34, 0.44]} />
          <meshStandardMaterial color="#2e5e22" roughness={0.92} />
        </mesh>
      ))}

      {/* Main Symmetrical Heritage Building Core */}
      <mesh geometry={geos.mainBodyGeo} position={[0, 5.2, 0.2]} castShadow receiveShadow>
        <meshStandardMaterial {...sandstoneMat} />
      </mesh>

      {/* Projecting Central Entrance Portico */}
      <mesh geometry={geos.porticoGeo} position={[0, 4.7, 3.2]} castShadow receiveShadow>
        <meshStandardMaterial {...sandstoneMat} />
      </mesh>

      {/* Central Portico Arches, Twin Windows & Roman Clock Gable */}
      <group position={[0, 0.3, 4.34]}>
        {/* Ground Triple Pointed Entrance Arches (beveled Gothic archivolts) */}
        {[-1.35, 0, 1.35].map((ax, i) => (
          <group key={`ca_${i}`} position={[ax, 1.25, 0]}>
            <mesh>
              <boxGeometry args={[0.92, 1.85, 0.16]} />
              <meshStandardMaterial color="#161412" roughness={0.9} />
            </mesh>
            <mesh geometry={geos.csmtArchGeo} position={[0, 0.05, 0.06]} scale={[1.05, 1.0, 1.0]}>
              <meshStandardMaterial {...carvedMat} />
            </mesh>
          </group>
        ))}

        {/* Horizontal Carved Cornice & Corner Engaged Columns on Central Portico */}
        <mesh position={[0, 3.1, 0.08]} castShadow>
          <boxGeometry args={[4.85, 0.24, 0.3]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        {[-2.28, 2.28].map((cx, cIdx) => (
          <mesh key={`pcol_${cIdx}`} position={[cx, 4.35, 0.02]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 8.6, 10]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
        ))}

        {/* Second-Floor Paired Pointed Gothic Windows with Mullions */}
        {[-1.05, 1.05].map((wx, i) => (
          <group key={`cw_${i}`} position={[wx, 4.85, 0]}>
            <mesh position={[0, -0.05, 0.02]}>
              <boxGeometry args={[1.08, 1.95, 0.1]} />
              <meshStandardMaterial {...glassMat} />
            </mesh>
            <mesh geometry={geos.csmtArchGeo} position={[0, 0.05, 0.06]} scale={[1.28, 1.08, 1.0]}>
              <meshStandardMaterial {...carvedMat} />
            </mesh>
            <mesh position={[0, -0.05, 0.08]}>
              <boxGeometry args={[0.05, 1.92, 0.04]} />
              <meshStandardMaterial {...carvedMat} />
            </mesh>
            <mesh position={[0, 0.25, 0.08]}>
              <boxGeometry args={[1.04, 0.05, 0.04]} />
              <meshStandardMaterial {...carvedMat} />
            </mesh>
          </group>
        ))}

        {/* Central Cornice + Steep Clock Gable + Sloping Bargeboards + Pinnacle + Brass-Bezelled Clock */}
        <mesh position={[0, 7.65, 0.06]} castShadow>
          <boxGeometry args={[4.9, 0.28, 0.3]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh geometry={geos.centerGableGeo} position={[0, 7.75, -0.18]} castShadow>
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh position={[-1.18, 9.08, 0.06]} rotation={[0, 0, 0.85]}>
          <boxGeometry args={[3.45, 0.16, 0.18]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh position={[1.18, 9.08, 0.06]} rotation={[0, 0, -0.85]}>
          <boxGeometry args={[3.45, 0.16, 0.18]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh position={[0, 10.62, 0.02]} castShadow>
          <coneGeometry args={[0.16, 0.65, 6]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh position={[0, 8.75, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.74, 0.74, 0.12, 28]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh position={[0, 8.75, 0.145]}>
          <circleGeometry args={[0.6, 28]} />
          <meshStandardMaterial
            color="#ffffff"
            map={clockTex}
            roughness={0.5}
            emissive="#fff6dc"
            emissiveMap={clockTex}
            emissiveIntensity={isNight ? 0.92 : 0.22}
          />
        </mesh>
        <mesh position={[0, 8.75, 0.15]}>
          <torusGeometry args={[0.63, 0.05, 8, 28]} />
          <meshStandardMaterial color="#d4a843" metalness={0.85} roughness={0.26} />
        </mesh>
        <mesh position={[0, 8.75, 0.17]} rotation={[0, 0, 0.78]}>
          <boxGeometry args={[0.04, 0.38, 0.02]} />
          <meshStandardMaterial color="#18181b" roughness={0.4} />
        </mesh>
        <mesh position={[0.08, 8.83, 0.175]} rotation={[0, 0, -0.78]}>
          <boxGeometry args={[0.03, 0.48, 0.02]} />
          <meshStandardMaterial color="#18181b" roughness={0.4} />
        </mesh>
      </group>

      {/* Symmetrical Left & Right Heritage Arcaded Wings */}
      {[-4.4, 4.4].map((wx, wIdx) => (
        <group key={`wing_${wIdx}`} position={[wx, 0.3, 2.85]}>
          {/* Ground Basalt-Framed Arcade & Upper Open Arched Loggia */}
          {[-1.3, 0, 1.3].map((ax, aIdx) => (
            <React.Fragment key={`wa_${aIdx}`}>
              {/* Ground Arcade */}
              <mesh position={[ax, 1.35, 0]}>
                <boxGeometry args={[0.9, 1.9, 0.2]} />
                <meshStandardMaterial color="#161412" roughness={0.9} />
              </mesh>
              <mesh position={[ax - 0.52, 1.35, 0.06]}>
                <cylinderGeometry args={[0.1, 0.12, 1.95, 8]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              {/* 2nd Floor Open Arched Colonnade with Beveled Gothic Arch + Mullions */}
              <mesh position={[ax, 4.65, 0]}>
                <boxGeometry args={[0.88, 2.1, 0.16]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.csmtArchGeo} position={[ax, 4.72, 0.06]} scale={[0.98, 1.05, 0.9]}>
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              <mesh position={[ax, 4.6, 0.09]}>
                <boxGeometry args={[0.04, 1.98, 0.035]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              <mesh position={[ax, 4.92, 0.09]}>
                <boxGeometry args={[0.82, 0.04, 0.035]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              {/* Upper Gallery Arched Colonnade + Mullion */}
              <mesh position={[ax, 7.25, 0]}>
                <boxGeometry args={[0.82, 1.25, 0.14]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.csmtArchGeo} position={[ax, 7.28, 0.05]} scale={[0.92, 0.64, 0.7]}>
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              <mesh position={[ax, 7.22, 0.08]}>
                <boxGeometry args={[0.038, 1.18, 0.03]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
            </React.Fragment>
          ))}
          {/* Wing Horizontal Cornices */}
          <mesh position={[0, 3.1, 0.1]}>
            <boxGeometry args={[4.4, 0.24, 0.28]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          <mesh position={[0, 8.3, 0.1]}>
            <boxGeometry args={[4.4, 0.26, 0.32]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          {/* Wing Triangular Rose-Window Gable + Sloping Bargeboards + Stained-Glass Rose */}
          <mesh geometry={geos.wingGableGeo} position={[0, 8.4, -0.05]} castShadow>
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          <mesh position={[-0.72, 9.22, 0.13]} rotation={[0, 0, 0.85]}>
            <boxGeometry args={[2.15, 0.13, 0.14]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          <mesh position={[0.72, 9.22, 0.13]} rotation={[0, 0, -0.85]}>
            <boxGeometry args={[2.15, 0.13, 0.14]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          <group position={[0, 9.05, 0.15]}>
            <mesh>
              <torusGeometry args={[0.4, 0.065, 8, 24]} />
              <meshStandardMaterial {...carvedMat} />
            </mesh>
            <mesh>
              <circleGeometry args={[0.37, 24]} />
              <meshStandardMaterial
                color="#1e3a5f"
                roughness={0.22}
                metalness={0.55}
                emissive="#fbbf24"
                emissiveIntensity={isNight ? 0.55 : 0.05}
              />
            </mesh>
            {[0, 1, 2, 3].map((sp) => (
              <mesh key={`rsp_${sp}`} position={[0, 0, 0.02]} rotation={[0, 0, (sp * Math.PI) / 4]}>
                <boxGeometry args={[0.04, 0.74, 0.03]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Steep Pitched Terracotta Barrel-Tile Roof + Ridge Crest */}
      <mesh geometry={geos.wingRoofGeo} position={[0, 9.0, 0.2]} castShadow>
        <meshStandardMaterial {...terracottaMat} />
      </mesh>
      <mesh position={[0, 10.88, 0.2]} castShadow>
        <boxGeometry args={[12.85, 0.16, 0.18]} />
        <meshStandardMaterial {...carvedMat} />
      </mesh>

      {/* Rear Heritage Facade Arched Windows (facing Mumbai Local Train platforms) */}
      <group position={[0, 0.3, -2.42]} rotation={[0, Math.PI, 0]}>
        {[-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8].map((rx, rIdx) => (
          <React.Fragment key={`rwin_${rIdx}`}>
            {[2.4, 5.6].map((ry, fIdx) => (
              <group key={`rf_${rIdx}_${fIdx}`} position={[rx, ry, 0]}>
                <mesh>
                  <boxGeometry args={[0.82, 1.65, 0.08]} />
                  <meshStandardMaterial {...glassMat} />
                </mesh>
                <mesh geometry={geos.csmtArchGeo} position={[0, 0.05, 0.03]} scale={[0.92, 0.85, 0.6]}>
                  <meshStandardMaterial {...carvedMat} />
                </mesh>
              </group>
            ))}
          </React.Fragment>
        ))}
      </group>

      {/* Grand Central Octagonal Drum, Ribbed Dome, Pinnacles & Statue Finial */}
      <group position={[0, 9.0, 1.4]}>
        <mesh geometry={geos.drumGeo} position={[0, 1.6, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        {/* 8 Lancet Windows + 8 Corner Buttress Pinnacles on Octagonal Drum */}
        {Array.from({ length: 8 }).map((_, i) => {
          const ang = (i / 8) * Math.PI * 2;
          const angMid = ang + Math.PI / 8;
          return (
            <React.Fragment key={`cdrum_${i}`}>
              <group
                position={[Math.cos(angMid) * 2.24, 1.7, Math.sin(angMid) * 2.24]}
                rotation={[0, -angMid + Math.PI / 2, 0]}
              >
                <mesh>
                  <boxGeometry args={[0.65, 1.75, 0.08]} />
                  <meshStandardMaterial {...glassMat} />
                </mesh>
                <mesh geometry={geos.csmtArchGeo} position={[0, 0.05, 0.04]} scale={[0.76, 0.92, 0.6]}>
                  <meshStandardMaterial {...carvedMat} />
                </mesh>
              </group>
              <group position={[Math.cos(ang) * 2.66, 1.55, Math.sin(ang) * 2.66]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.13, 0.17, 2.7, 6]} />
                  <meshStandardMaterial {...carvedMat} />
                </mesh>
                <mesh position={[0, 1.68, 0]}>
                  <coneGeometry args={[0.17, 0.72, 6]} />
                  <meshStandardMaterial {...carvedMat} />
                </mesh>
              </group>
            </React.Fragment>
          );
        })}

        {/* Carved Circular Base Moulding + Main Ribbed Weathered-Basalt & Sandstone Dome */}
        <mesh position={[0, 3.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.32, 0.12, 8, 28]} />
          <meshStandardMaterial {...carvedMat} />
        </mesh>
        <mesh geometry={geos.mainDomeGeo} position={[0, 3.2, 0]} castShadow>
          <meshStandardMaterial {...basaltMat} />
        </mesh>
        {/* 8 Exact-Profile TubeGeometry Stone Ribs + 3 Horizontal Masonry Bands */}
        {Array.from({ length: 8 }).map((_, rIdx) => (
          <mesh
            key={`drib_${rIdx}`}
            geometry={geos.mainRibGeo}
            position={[0, 3.2, 0]}
            rotation={[0, (rIdx / 8) * Math.PI * 2, 0]}
            castShadow
          >
            <meshStandardMaterial {...carvedMat} />
          </mesh>
        ))}
        {[
          { y: 3.95, r: 2.38 },
          { y: 4.82, r: 2.08 },
          { y: 5.68, r: 1.48 },
        ].map((ring, idx) => (
          <mesh key={`cdring_${idx}`} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[ring.r, 0.032, 6, 32]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
        ))}

        {/* Top Octagonal Columned Lantern & Gilded Statue of Progress Finial */}
        <group position={[0, 6.52, 0]}>
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.46, 0.065, 8, 16]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.38, 0.62, 8]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          {Array.from({ length: 8 }).map((_, cIdx) => {
            const ang = (cIdx / 8) * Math.PI * 2;
            return (
              <mesh key={`lc_${cIdx}`} position={[Math.cos(ang) * 0.42, 0.4, Math.sin(ang) * 0.42]}>
                <cylinderGeometry args={[0.035, 0.04, 0.62, 6]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.85, 0]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color="#d4a843" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 1.38, 0]}>
            <coneGeometry args={[0.11, 0.95, 8]} />
            <meshStandardMaterial color="#d4a843" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Indian National Flag (Tiranga) flying atop the Central Dome */}
          <group position={[0, 1.82, 0]} name="CSMTIndianFlag">
            <mesh position={[0, 0.78, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.032, 1.55, 8]} />
              <meshStandardMaterial color="#dbe2ea" metalness={0.86} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.58, 0]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#d4a843" metalness={0.9} roughness={0.2} />
            </mesh>
            <group ref={csmtFlagRef} position={[0.025, 1.08, 0]}>
              <mesh position={[0.6, 0, 0]} castShadow>
                <boxGeometry args={[1.2, 0.8, 0.022]} />
                <meshStandardMaterial map={indianFlagTex} roughness={0.58} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Two Flanking Square-to-Octagonal Gothic Side Towers with String Courses */}
      {[-6.8, 6.8].map((tx, tIdx) => (
        <group key={`stow_${tIdx}`} position={[tx, 0.3, 1.6]}>
          <mesh geometry={geos.sideTowerBaseGeo} position={[0, 4.6, 0]} castShadow receiveShadow>
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          {[2.0, 4.8, 8.0].map((sy, sIdx) => (
            <mesh key={`tsc_${sIdx}`} position={[0, sy, 0]}>
              <boxGeometry args={[2.98, 0.2, 3.58]} />
              <meshStandardMaterial {...carvedMat} />
            </mesh>
          ))}
          {/* Tower Recessed Arched Windows with Beveled Gothic Surrounds & Mullions */}
          {[3.2, 6.6].map((wy, wIdx) => (
            <group key={`tw_${wIdx}`} position={[0, wy, 1.72]}>
              <mesh>
                <boxGeometry args={[1.02, 1.68, 0.1]} />
                <meshStandardMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.csmtArchGeo} position={[0, 0.04, 0.04]} scale={[1.18, 0.88, 0.8]}>
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              <mesh position={[0, 0, 0.06]}>
                <boxGeometry args={[0.045, 1.62, 0.035]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
              <mesh position={[0, 0.22, 0.06]}>
                <boxGeometry args={[0.98, 0.045, 0.035]} />
                <meshStandardMaterial {...carvedMat} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 9.2, 0]}>
            <boxGeometry args={[3.1, 0.32, 3.7]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          {/* Octagonal Belfry Stage with 8 Arched Windows + Corner Pinnacles + Ribbed Bell Dome */}
          <mesh geometry={geos.sideTowerBelfryGeo} position={[0, 10.4, 0]} castShadow>
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          {Array.from({ length: 8 }).map((_, bIdx) => {
            const ang = (bIdx / 8) * Math.PI * 2;
            return (
              <group
                key={`sbw_${bIdx}`}
                position={[Math.cos(ang) * 1.26, 10.35, Math.sin(ang) * 1.26]}
                rotation={[0, -ang + Math.PI / 2, 0]}
              >
                <mesh>
                  <boxGeometry args={[0.38, 0.92, 0.08]} />
                  <meshStandardMaterial {...glassMat} />
                </mesh>
                <mesh geometry={geos.csmtArchGeo} position={[0, 0.04, 0.03]} scale={[0.48, 0.5, 0.5]}>
                  <meshStandardMaterial {...carvedMat} />
                </mesh>
              </group>
            );
          })}
          {[
            [-1.15, -1.15],
            [1.15, -1.15],
            [-1.15, 1.15],
            [1.15, 1.15],
          ].map(([px, pz], pIdx) => (
            <mesh key={`tp_${pIdx}`} position={[px, 10.3, pz]}>
              <coneGeometry args={[0.2, 1.4, 6]} />
              <meshStandardMaterial {...carvedMat} />
            </mesh>
          ))}
          <mesh position={[0, 11.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.32, 0.08, 8, 24]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
          <mesh geometry={geos.sideDomeGeo} position={[0, 11.45, 0]} castShadow>
            <meshStandardMaterial {...basaltMat} />
          </mesh>
          {Array.from({ length: 8 }).map((_, srIdx) => (
            <mesh
              key={`sdrib_${srIdx}`}
              geometry={geos.mainRibGeo}
              position={[0, 11.45, 0]}
              rotation={[0, (srIdx / 8) * Math.PI * 2, 0]}
              scale={[0.55, 0.55, 0.55]}
            >
              <meshStandardMaterial {...carvedMat} />
            </mesh>
          ))}
          <mesh position={[0, 13.7, 0]}>
            <coneGeometry args={[0.1, 0.9, 6]} />
            <meshStandardMaterial {...carvedMat} />
          </mesh>
        </group>
      ))}

      {/* Twin Arched Iron-and-Glass Train Shed Canopies behind Station */}
      {[-2.8, 2.8].map((sx, i) => (
        <mesh key={`shed_${i}`} position={[sx, 2.6, -5.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[2.6, 2.6, 6.2, 14, 1, true, 0, Math.PI]} />
          <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.45} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Forecourt Station Palm Trees */}
      {[-7.2, 7.2].map((px, i) => (
        <group key={`spalm_${i}`} position={[px, 0.2, 5.8]} scale={[0.75, 0.75, 0.75]}>
          <mesh position={[0, 2.0, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.2, 4.0, 6]} />
            <meshStandardMaterial color="#614933" roughness={0.92} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((f) => (
            <mesh key={f} position={[0, 4.0, 0]} rotation={[0.4, (f / 6) * Math.PI * 2, 0]} castShadow>
              <boxGeometry args={[0.36, 0.07, 1.8]} />
              <meshStandardMaterial color="#2f5e2c" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function SeaLinkModel({ isNight }) {
  const [
    concAlbedo,
    concNormal,
    concRough,
    concAO,
    pierAlbedo,
    pierNormal,
    pierRough,
    asphaltAlbedo,
    asphaltNormal,
    stripeAlbedo,
  ] = useTexture([
    '/textures/sealink/sealink_concrete_albedo.png',
    '/textures/sealink/sealink_concrete_normal.png',
    '/textures/sealink/sealink_concrete_roughness.png',
    '/textures/sealink/sealink_concrete_ao.png',
    '/textures/sealink/sealink_pier_albedo.png',
    '/textures/sealink/sealink_pier_normal.png',
    '/textures/sealink/sealink_pier_roughness.png',
    '/textures/roads/road_asphalt_albedo.png',
    '/textures/roads/road_asphalt_normal.png',
    '/textures/sealink/sealink_stripe_albedo.png',
  ]);

  useMemo(() => {
    [concAlbedo, pierAlbedo, asphaltAlbedo, stripeAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [concNormal, concRough, concAO, pierNormal, pierRough, asphaltNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    asphaltAlbedo.repeat.set(1, 8);
    asphaltNormal.repeat.set(1, 8);
    stripeAlbedo.repeat.set(10, 1);
  }, [concAlbedo, concNormal, concRough, concAO, pierAlbedo, pierNormal, pierRough, asphaltAlbedo, asphaltNormal, stripeAlbedo]);

  const { deckGeo, cableData } = useMemo(() => {
    const dg = unwrapBoxUVs(new THREE.BoxGeometry(4.6, 0.72, 34), 0.28);

    // Exact 3D stay-cable transforms from pylon upper anchor zone to deck anchor sleeves
    const cables = [];
    const up = new THREE.Vector3(0, 1, 0);
    [-5.5, 5.5].forEach((pylonZ) => {
      [-2.15, 2.15].forEach((sideX) => {
        const legTopX = sideX * 0.22;
        [-8.8, -6.8, -4.8, -2.8, 2.8, 4.8, 6.8, 8.8].forEach((dz, k) => {
          const anchorY = 14.2 - (Math.abs(dz) / 9) * 2.2;
          const start = new THREE.Vector3(legTopX, anchorY, pylonZ);
          const end = new THREE.Vector3(sideX, 3.85, pylonZ + dz);
          const dir = new THREE.Vector3().subVectors(end, start);
          const len = dir.length();
          const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
          const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
          const euler = new THREE.Euler().setFromQuaternion(quat);
          cables.push({
            pos: [mid.x, mid.y, mid.z],
            rot: [euler.x, euler.y, euler.z],
            len,
            anchorPos: [end.x, end.y + 0.12, end.z],
            key: `${pylonZ}_${sideX}_${k}`,
          });
        });
      });
    });

    return { deckGeo: dg, cableData: cables };
  }, []);

  const concreteMat = {
    color: '#dad4c8',
    map: concAlbedo,
    normalMap: concNormal,
    normalScale: [0.75, 0.75],
    roughnessMap: concRough,
    aoMap: concAO,
    aoMapIntensity: 0.7,
    roughness: 0.88,
  };
  const pierMat = {
    color: '#b4aca0',
    map: pierAlbedo,
    normalMap: pierNormal,
    normalScale: [0.85, 0.85],
    roughnessMap: pierRough,
    roughness: 0.9,
  };
  const steelMat = { color: '#cbd5e1', metalness: 0.82, roughness: 0.28 };

  return (
    <group rotation={[0, Math.PI / 2, 0]} name="BandraWorliSeaLink">
      {/* Elevated Concrete Box-Girder Bridge Deck & Asphalt Roadway */}
      <mesh geometry={deckGeo} position={[0, 3.5, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...concreteMat} />
      </mesh>
      <mesh position={[0, 3.88, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.9, 33.8]} />
        <meshStandardMaterial map={asphaltAlbedo} normalMap={asphaltNormal} roughness={0.85} />
      </mesh>
      {/* Central Median Barrier & White Lane Dashes */}
      <mesh position={[0, 4.02, 0]} castShadow>
        <boxGeometry args={[0.24, 0.28, 33.8]} />
        <meshStandardMaterial {...concreteMat} />
      </mesh>
      {[-14, -10, -6, -2, 2, 6, 10, 14].map((dz) => (
        <React.Fragment key={`ld_${dz}`}>
          <mesh position={[-1.05, 3.9, dz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.1, 1.8]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
          </mesh>
          <mesh position={[1.05, 3.9, dz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.1, 1.8]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Sidewalk Warning-Stripe Barriers & Galvanized Steel Railings */}
      {[-2.18, 2.18].map((bx, i) => (
        <group key={`bar_${i}`} position={[bx, 4.05, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.36, 33.8]} />
            <meshStandardMaterial map={stripeAlbedo} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <boxGeometry args={[0.06, 0.05, 33.8]} />
            <meshStandardMaterial {...steelMat} />
          </mesh>
        </group>
      ))}

      {/* Under-Deck Transverse Box Ribs & Warm Night Accent Illumination */}
      {[-12, -8, -4, 0, 4, 8, 12].map((rz) => (
        <mesh key={`rib_${rz}`} position={[0, 3.05, rz]}>
          <boxGeometry args={[4.2, 0.22, 0.35]} />
          <meshStandardMaterial
            color="#948c80"
            emissive="#ffb85c"
            emissiveIntensity={isNight ? 0.55 : 0}
            roughness={0.8}
          />
        </mesh>
      ))}

      {/* Bridge Deck Streetlights */}
      {[-12, -6, 0, 6, 12].map((lz) => (
        <group key={`bsl_${lz}`} position={[0, 4.15, lz]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.06, 1.8, 6]} />
            <meshStandardMaterial {...steelMat} />
          </mesh>
          <mesh position={[0, 1.78, 0]}>
            <boxGeometry args={[1.1, 0.05, 0.08]} />
            <meshStandardMaterial {...steelMat} />
          </mesh>
          {[-0.5, 0.5].map((lx, k) => (
            <mesh key={k} position={[lx, 1.73, 0]}>
              <sphereGeometry args={[0.08, 6, 6]} />
              <meshStandardMaterial color="#fef3c7" emissive="#ffb84d" emissiveIntensity={isNight ? 2.0 : 0.1} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Approach Hammerhead Support Piers & Coastal Pile Caps */}
      {[-12.5, 12.5].map((pz) => (
        <group key={`apier_${pz}`} position={[0, 0, pz]}>
          <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 0.65, 3.4, 10]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          <mesh position={[0, -1.2, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[1.3, 1.5, 2.2, 10]} />
            <meshStandardMaterial {...pierMat} />
          </mesh>
        </group>
      ))}

      {/* Two Iconic A-Shaped Concrete Pylons with V-Shaped Lower Piers & Pile Caps */}
      {[-5.5, 5.5].map((zOff, idx) => (
        <group key={`pylon_${idx}`} position={[0, 0, zOff]}>
          {/* Heavy Coastal Pile Caps in Arabian Sea */}
          {[-2.2, 2.2].map((px, k) => (
            <mesh key={`cap_${k}`} position={[px, -1.2, 0]} receiveShadow castShadow>
              <cylinderGeometry args={[1.15, 1.35, 2.2, 10]} />
              <meshStandardMaterial {...pierMat} />
            </mesh>
          ))}
          {/* V-Shaped Lower Concrete Legs below Deck */}
          <mesh position={[-1.9, 1.35, 0]} rotation={[0, 0, 0.14]} castShadow>
            <boxGeometry args={[0.68, 4.6, 0.95]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          <mesh position={[1.9, 1.35, 0]} rotation={[0, 0, -0.14]} castShadow>
            <boxGeometry args={[0.68, 4.6, 0.95]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          {/* A-Shaped Upper Pylon Legs above Deck */}
          <mesh position={[-1.35, 9.4, 0]} rotation={[0, 0, -0.16]} castShadow>
            <boxGeometry args={[0.58, 12.0, 0.88]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          <mesh position={[1.35, 9.4, 0]} rotation={[0, 0, 0.16]} castShadow>
            <boxGeometry args={[0.58, 12.0, 0.88]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          {/* Pylon Cross-Struts & Apex Beacon */}
          <mesh position={[0, 12.4, 0]} castShadow>
            <boxGeometry args={[1.4, 0.45, 0.72]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          <mesh position={[0, 15.1, 0]} castShadow>
            <boxGeometry args={[0.95, 1.2, 0.85]} />
            <meshStandardMaterial {...concreteMat} />
          </mesh>
          <mesh position={[0, 15.85, 0]}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshStandardMaterial color="#fde047" emissive="#ff9e2c" emissiveIntensity={isNight ? 2.2 : 0.2} />
          </mesh>
        </group>
      ))}

      {/* 64 Individual 3D Radiating Steel Stay Cables & Deck Anchor Sleeves */}
      {cableData.map((c) => (
        <React.Fragment key={c.key}>
          <mesh position={c.pos} rotation={c.rot}>
            <cylinderGeometry args={[0.032, 0.032, c.len, 5]} />
            <meshStandardMaterial {...steelMat} />
          </mesh>
          <mesh position={c.anchorPos}>
            <cylinderGeometry args={[0.075, 0.09, 0.25, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.35} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
}

let _rajabaiClockTex = null;
function getRajabaiClockTexture() {
  if (_rajabaiClockTex) return _rajabaiClockTex;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;

  // Warm ivory dial
  ctx.fillStyle = '#faf3e0';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Outer & inner chapter rings
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 168, 0, Math.PI * 2);
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const r1 = i % 5 === 0 ? 222 : 228;
    ctx.lineWidth = i % 5 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.lineTo(cx + Math.cos(ang) * 236, cy + Math.sin(ang) * 236);
    ctx.stroke();
  }

  // Roman numerals I..XII
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#141210';
  ctx.font = 'bold 34px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numerals.forEach((num, i) => {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * 198, cy + Math.sin(ang) * 198);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillText(num, 0, 0);
    ctx.restore();
  });

  // Inner Gothic rosette spokes
  ctx.strokeStyle = '#3b332b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 168, cy + Math.sin(ang) * 168);
    ctx.stroke();
  }

  // Ornate black hour & minute hands (approx 9:25)
  ctx.strokeStyle = '#111111';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 105, cy - 28);
  ctx.stroke();

  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 125, cy + 88);
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  _rajabaiClockTex = new THREE.CanvasTexture(c);
  _rajabaiClockTex.colorSpace = THREE.SRGBColorSpace;
  return _rajabaiClockTex;
}

function RajabaiTowerModel({ isNight }) {
  const [rajAlbedo, rajNormal, rajRough] = useTexture([
    '/textures/rajabai/rajabai_stone_albedo.png',
    '/textures/rajabai/rajabai_stone_normal.png',
    '/textures/rajabai/rajabai_stone_roughness.png',
  ]);

  useMemo(() => {
    rajAlbedo.colorSpace = THREE.SRGBColorSpace;
    rajAlbedo.wrapS = rajAlbedo.wrapT = THREE.RepeatWrapping;
    rajAlbedo.anisotropy = 8;
    [rajNormal, rajRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [rajAlbedo, rajNormal, rajRough]);

  const clockTex = useMemo(() => getRajabaiClockTexture(), []);
  const { basaltAlbedo: csmtStoneAlbedo, basaltNormal: csmtStoneNormal } = useMemo(
    () => getGatewayBasaltTextures(),
    []
  );

  const geos = useMemo(() => {
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.15, 0);
    gableShape.lineTo(0, 1.75);
    gableShape.lineTo(1.15, 0);
    gableShape.closePath();
    const clockGableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
    clockGableGeo.translate(0, 0, -0.12);

    const gothicArchShape = new THREE.Shape();
    gothicArchShape.moveTo(-0.46, -0.5);
    gothicArchShape.lineTo(-0.46, 0.14);
    gothicArchShape.quadraticCurveTo(-0.44, 0.56, 0, 0.78);
    gothicArchShape.quadraticCurveTo(0.44, 0.56, 0.46, 0.14);
    gothicArchShape.lineTo(0.46, -0.5);
    gothicArchShape.lineTo(0.32, -0.5);
    gothicArchShape.lineTo(0.32, 0.14);
    gothicArchShape.quadraticCurveTo(0.3, 0.42, 0, 0.6);
    gothicArchShape.quadraticCurveTo(-0.3, 0.42, -0.32, 0.14);
    gothicArchShape.lineTo(-0.32, -0.5);
    gothicArchShape.closePath();
    const gothicArchGeo = new THREE.ExtrudeGeometry(gothicArchShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    gothicArchGeo.translate(0, 0, -0.07);

    const belfryGableShape = new THREE.Shape();
    belfryGableShape.moveTo(-0.52, 0);
    belfryGableShape.lineTo(0, 1.15);
    belfryGableShape.lineTo(0.52, 0);
    belfryGableShape.closePath();
    const belfryGableGeo = new THREE.ExtrudeGeometry(belfryGableShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    belfryGableGeo.translate(0, 0, -0.07);

    return {
      clockGableGeo,
      belfryGableGeo,
      gothicArchGeo,
      lowerShaftGeo: unwrapBoxUVs(new THREE.BoxGeometry(3.5, 3.6, 3.5), 0.32),
      midShaftGeo: unwrapBoxUVs(new THREE.BoxGeometry(3.2, 8.2, 3.2), 0.32),
      clockShaftGeo: unwrapBoxUVs(new THREE.BoxGeometry(3.1, 3.8, 3.1), 0.32),
      spireCoreGeo: unwrapBoxUVs(new THREE.CylinderGeometry(0.18, 1.12, 4.6, 8), 0.4),
      spireRibGeo: new THREE.TubeGeometry(
        new THREE.LineCurve3(new THREE.Vector3(1.12, 2.65, 0), new THREE.Vector3(0.18, 7.25, 0)),
        4,
        0.045,
        6,
        false
      ),
    };
  }, []);

  const brownStone = {
    color: '#c2a684',
    map: rajAlbedo,
    normalMap: rajNormal,
    normalScale: [0.5, 0.5],
    roughnessMap: rajRough,
    roughness: 0.92,
    metalness: 0.02,
  };

  const creamStone = { color: '#dac8aa', roughness: 0.84, metalness: 0.02 };
  const darkWindow = {
    color: '#171514',
    roughness: 0.3,
    metalness: 0.45,
    emissive: '#ffd591',
    emissiveIntensity: isNight ? 0.55 : 0.02,
  };

  const fourSides = [
    [0, 0],
    [Math.PI / 2, 1],
    [Math.PI, 2],
    [-Math.PI / 2, 3],
  ];

  return (
    <group name="RajabaiClockTower">
      {/* University Campus Greenery, Heritage Pathway & Mature Palm Trees */}
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[6.8, 0.14, 6.8]} />
        <meshStandardMaterial color="#3b6b34" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.15, 2.2]} receiveShadow>
        <boxGeometry args={[2.2, 0.06, 2.4]} />
        <meshStandardMaterial color="#c4b299" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[4.4, 0.5, 4.4]} />
        <meshStandardMaterial {...brownStone} />
      </mesh>
      {[
        [-2.7, 2.5, 0.85],
        [2.7, -2.5, 0.75],
      ].map(([px, pz, sc], i) => (
        <group key={`rpalm_${i}`} position={[px, 0.1, pz]} scale={[sc, sc, sc]}>
          <mesh position={[0, 2.1, 0]} rotation={[0.04, i * 1.4, 0.04]} castShadow>
            <cylinderGeometry args={[0.1, 0.19, 4.3, 10]} />
            <meshStandardMaterial color="#614933" roughness={0.92} />
          </mesh>
          <group position={[0.1, 4.25, 0.08]}>
            {Array.from({ length: 10 }).map((_, f) => (
              <group key={f} rotation={[0, (f / 10) * Math.PI * 2, 0]}>
                <mesh position={[0, -0.05, 0.82]} rotation={[0.38, 0, 0]} castShadow>
                  <boxGeometry args={[0.26, 0.04, 1.55]} />
                  <meshStandardMaterial color={f % 2 === 0 ? '#2f6b2c' : '#3a7a34'} roughness={0.85} />
                </mesh>
                <mesh position={[0, -0.45, 1.62]} rotation={[0.85, 0, 0]} castShadow>
                  <boxGeometry args={[0.16, 0.03, 0.72]} />
                  <meshStandardMaterial color="#275c24" roughness={0.88} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ))}

      {/* Stage 1: Lower Base Tower with Gothic Portal */}
      <mesh geometry={geos.lowerShaftGeo} position={[0, 2.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...brownStone} />
      </mesh>
      {fourSides.map(([ry, idx]) => (
        <group key={`p1_${idx}`} rotation={[0, ry, 0]}>
          <mesh position={[0, 1.85, 1.78]}>
            <boxGeometry args={[1.05, 1.85, 0.1]} />
            <meshStandardMaterial {...darkWindow} />
          </mesh>
          <mesh geometry={geos.gothicArchGeo} position={[0, 2.02, 1.8]} scale={[1.45, 1.65, 1.2]} castShadow>
            <meshStandardMaterial {...creamStone} />
          </mesh>
        </group>
      ))}

      {/* Lower Corbeled Gothic Balcony Band (y = 4.1) */}
      <mesh position={[0, 4.15, 0]} castShadow>
        <boxGeometry args={[4.15, 0.45, 4.15]} />
        <meshStandardMaterial {...creamStone} />
      </mesh>
      {[-1.5, -0.75, 0, 0.75, 1.5].map((cx) =>
        [-2.05, 2.05].map((cz) => (
          <mesh key={`bc_${cx}_${cz}`} position={[cx, 3.82, cz]}>
            <boxGeometry args={[0.18, 0.28, 0.2]} />
            <meshStandardMaterial {...creamStone} />
          </mesh>
        ))
      )}

      {/* Stage 2 & 3: Slender Middle Sandstone Shaft with Corner Chamfer Pilasters */}
      <mesh geometry={geos.midShaftGeo} position={[0, 8.4, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...brownStone} />
      </mesh>
      {[
        [-1.58, -1.58],
        [1.58, -1.58],
        [-1.58, 1.58],
        [1.58, 1.58],
      ].map(([cx, cz], i) => (
        <mesh key={`cpil_${i}`} position={[cx, 10.2, cz]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 11.8, 8]} />
          <meshStandardMaterial {...brownStone} />
        </mesh>
      ))}

      {/* Horizontal String Courses */}
      {[6.2, 8.2, 12.1].map((sy, i) => (
        <mesh key={`sc_${i}`} position={[0, sy, 0]}>
          <boxGeometry args={[3.45, 0.22, 3.45]} />
          <meshStandardMaterial {...creamStone} />
        </mesh>
      ))}

      {/* Twin Pointed Gothic Windows (Levels 2 & 3) + Tall Lancet Windows (Level 4) */}
      {fourSides.map(([ry, idx]) => (
        <group key={`win_${idx}`} rotation={[0, ry, 0]}>
          {[5.2, 7.2].map((wy, wIdx) => (
            <group key={`tw_${wIdx}`} position={[0, wy, 1.62]}>
              {[-0.6, 0.6].map((wx, k) => (
                <group key={k} position={[wx, 0, 0]}>
                  <mesh position={[0, -0.04, 0.02]}>
                    <boxGeometry args={[0.58, 1.12, 0.08]} />
                    <meshStandardMaterial {...darkWindow} />
                  </mesh>
                  <mesh geometry={geos.gothicArchGeo} position={[0, 0.02, 0.05]} scale={[0.88, 1.02, 0.9]}>
                    <meshStandardMaterial {...creamStone} />
                  </mesh>
                  <mesh position={[0, -0.04, 0.075]}>
                    <boxGeometry args={[0.04, 1.06, 0.03]} />
                    <meshStandardMaterial {...creamStone} />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
          {/* Tall Lancet Windows with Gothic Arch Surrounds & Mullions */}
          <group position={[0, 10.1, 1.62]}>
            {[-0.62, 0.62].map((wx, k) => (
              <group key={k} position={[wx, 0, 0]}>
                <mesh position={[0, -0.08, 0.02]}>
                  <boxGeometry args={[0.64, 2.62, 0.08]} />
                  <meshStandardMaterial {...darkWindow} />
                </mesh>
                <mesh geometry={geos.gothicArchGeo} position={[0, 0.18, 0.05]} scale={[0.92, 1.98, 1.0]}>
                  <meshStandardMaterial {...creamStone} />
                </mesh>
                <mesh position={[0, -0.08, 0.08]}>
                  <boxGeometry args={[0.045, 2.58, 0.04]} />
                  <meshStandardMaterial {...creamStone} />
                </mesh>
                <mesh position={[0, 0.25, 0.08]}>
                  <boxGeometry args={[0.62, 0.045, 0.04]} />
                  <meshStandardMaterial {...creamStone} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ))}

      {/* Stage 4: Clock Section with 4 Roman-Numeral Clock Faces & Gothic Gables */}
      <mesh geometry={geos.clockShaftGeo} position={[0, 14.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...brownStone} />
      </mesh>
      {fourSides.map(([ry, idx]) => (
        <group key={`clk_${idx}`} rotation={[0, ry, 0]}>
          {/* Small Corbeled Balcony under Clock */}
          <mesh position={[0, 12.65, 1.68]} castShadow>
            <boxGeometry args={[1.95, 0.24, 0.34]} />
            <meshStandardMaterial {...creamStone} />
          </mesh>
          {/* Carved Circular Stone Surround + Brass Bezel + Clear Ivory Roman Clock Dial + 3D Hands */}
          <mesh position={[0, 13.95, 1.58]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.04, 1.04, 0.14, 32]} />
            <meshStandardMaterial {...creamStone} />
          </mesh>
          <mesh position={[0, 13.95, 1.71]}>
            <circleGeometry args={[0.88, 32]} />
            <meshStandardMaterial
              color="#fffbf2"
              map={clockTex}
              roughness={0.42}
              emissive="#fff2d0"
              emissiveMap={clockTex}
              emissiveIntensity={isNight ? 0.95 : 0.38}
            />
          </mesh>
          <mesh position={[0, 13.95, 1.715]}>
            <torusGeometry args={[0.91, 0.065, 10, 32]} />
            <meshStandardMaterial color="#d4a843" metalness={0.82} roughness={0.28} />
          </mesh>
          {/* 3D Clock Hands (clearly legible from any distance) */}
          <mesh position={[0, 13.95, 1.74]} rotation={[0, 0, 0.78]}>
            <boxGeometry args={[0.06, 0.56, 0.025]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0.12, 14.08, 1.745]} rotation={[0, 0, -0.78]}>
            <boxGeometry args={[0.045, 0.74, 0.025]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 13.95, 1.75]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.04, 12]} />
            <meshStandardMaterial color="#d4a843" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Steep Triangular Gothic Gable cleanly crowning the Clock Bezel */}
          <mesh geometry={geos.clockGableGeo} position={[0, 14.92, 1.62]} scale={[1.05, 0.85, 1.0]} castShadow>
            <meshStandardMaterial {...creamStone} />
          </mesh>
          <mesh position={[0, 15.42, 1.75]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.06, 16]} />
            <meshStandardMaterial color="#8f3a2c" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Upper Projecting Corbeled Gallery Balcony (y = 16.3) */}
      <mesh position={[0, 16.35, 0]} castShadow>
        <boxGeometry args={[3.9, 0.42, 3.9]} />
        <meshStandardMaterial {...creamStone} />
      </mesh>
      {[-1.4, -0.7, 0, 0.7, 1.4].map((cx) =>
        [-1.85, 1.85].map((cz) => (
          <mesh key={`ub_${cx}_${cz}`} position={[cx, 16.0, cz]}>
            <boxGeometry args={[0.16, 0.32, 0.2]} />
            <meshStandardMaterial {...creamStone} />
          </mesh>
        ))
      )}

      {/* Stage 5: Elaborate Octagonal Gothic Crown & Crocket-Studded Spire (y = 16.6..24.4) */}
      <group position={[0, 16.55, 0]}>
        {/* Dark Recessed Belfry Louver Core */}
        <mesh position={[0, 1.3, 0]} castShadow>
          <cylinderGeometry args={[1.02, 1.06, 2.6, 8]} />
          <meshStandardMaterial color="#1f1b18" roughness={0.85} />
        </mesh>

        {/* 8 Slender Corner Stone Columns + 8 Steep Pointed Gothic Gablets */}
        {Array.from({ length: 8 }).map((_, i) => {
          const ang = (i / 8) * Math.PI * 2;
          const rCol = 1.24;
          const angMid = ang + Math.PI / 8;
          const rGab = 1.18;
          return (
            <React.Fragment key={`oct_${i}`}>
              <mesh position={[Math.cos(ang) * rCol, 1.35, Math.sin(ang) * rCol]} castShadow>
                <cylinderGeometry args={[0.11, 0.13, 2.7, 8]} />
                <meshStandardMaterial {...creamStone} />
              </mesh>
              <group
                position={[Math.cos(angMid) * rGab, 2.15, Math.sin(angMid) * rGab]}
                rotation={[0, -angMid + Math.PI / 2, 0]}
              >
                <mesh geometry={geos.belfryGableGeo} castShadow>
                  <meshStandardMaterial {...creamStone} />
                </mesh>
                <mesh position={[0, 0.45, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.11, 0.11, 0.05, 8]} />
                  <meshStandardMaterial color="#8f3a2c" roughness={0.75} />
                </mesh>
              </group>
            </React.Fragment>
          );
        })}

        {/* 4 Corner Gothic Pinnacles / Spirelets */}
        {[
          [-1.15, -1.15],
          [1.15, -1.15],
          [-1.15, 1.15],
          [1.15, 1.15],
        ].map(([px, pz], i) => (
          <group key={`pin_${i}`} position={[px, 2.65, pz]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.18, 0.9, 6]} />
              <meshStandardMaterial {...creamStone} />
            </mesh>
            <mesh position={[0, 1.25, 0]} castShadow>
              <coneGeometry args={[0.18, 0.75, 6]} />
              <meshStandardMaterial {...creamStone} />
            </mesh>
          </group>
        ))}

        {/* Octagonal Crocket-Studded Stone Spire Core + 8 Vertical Stone Corner Ribs */}
        <mesh geometry={geos.spireCoreGeo} position={[0, 4.95, 0]} castShadow>
          <meshStandardMaterial {...brownStone} color="#ccb596" />
        </mesh>

        {/* 8 Exact-Fit Corner Ribs + 5 Tiers of 3D Carved Stone Crockets along Spire */}
        {Array.from({ length: 8 }).map((_, rIdx) => {
          const ang = (rIdx / 8) * Math.PI * 2 + Math.PI / 8;
          return (
            <React.Fragment key={`rib_${rIdx}`}>
              <mesh geometry={geos.spireRibGeo} rotation={[0, -ang, 0]} castShadow>
                <meshStandardMaterial color="#8f785a" roughness={0.82} />
              </mesh>
              {[0, 1, 2, 3, 4].map((tier) => {
                const t = tier / 5;
                const yPos = 3.05 + t * 3.6;
                const rad = 1.06 * (1 - t * 0.76);
                return (
                  <mesh
                    key={`crk_${tier}`}
                    position={[Math.cos(ang) * rad, yPos, Math.sin(ang) * rad]}
                    castShadow
                  >
                    <dodecahedronGeometry args={[0.13 - t * 0.04, 0]} />
                    <meshStandardMaterial {...creamStone} />
                  </mesh>
                );
              })}
            </React.Fragment>
          );
        })}

        {/* Carved Lotus Finial & Lightning Spire at Apex */}
        <mesh position={[0, 7.35, 0]} castShadow>
          <sphereGeometry args={[0.24, 10, 8]} />
          <meshStandardMaterial {...creamStone} />
        </mesh>
        <mesh position={[0, 7.95, 0]}>
          <coneGeometry args={[0.06, 1.0, 6]} />
          <meshStandardMaterial color="#e0b052" metalness={0.8} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}

let _hajiAliDetailTex = null;
function getHajiAliDetailTextures() {
  if (_hajiAliDetailTex) return _hajiAliDetailTex;

  // 1. Emerald-Green & Gold Calligraphy Plaque ("حاجی علی")
  const pCan = document.createElement('canvas');
  pCan.width = 512;
  pCan.height = 192;
  const pCtx = pCan.getContext('2d');
  const pGrad = pCtx.createLinearGradient(0, 0, 512, 192);
  pGrad.addColorStop(0, '#07402a');
  pGrad.addColorStop(0.5, '#0c593b');
  pGrad.addColorStop(1, '#063623');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 512, 192);
  // Gold filigree border
  pCtx.strokeStyle = '#dfb14b';
  pCtx.lineWidth = 8;
  pCtx.strokeRect(10, 10, 492, 172);
  pCtx.lineWidth = 2.5;
  pCtx.strokeRect(22, 22, 468, 148);
  // Corner floral gold rosettes
  [[32, 32], [480, 32], [32, 160], [480, 160]].forEach(([rx, ry]) => {
    pCtx.fillStyle = '#e6be5d';
    pCtx.beginPath();
    pCtx.arc(rx, ry, 7, 0, Math.PI * 2);
    pCtx.fill();
  });
  pCtx.fillStyle = '#f2cf74';
  pCtx.font = 'bold 74px Georgia, serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('حاجی علی', 256, 98);
  const plaqueMap = new THREE.CanvasTexture(pCan);
  plaqueMap.colorSpace = THREE.SRGBColorSpace;
  plaqueMap.anisotropy = 8;

  // 2. Aged Brass Geometric-Star Double Door
  const dCan = document.createElement('canvas');
  dCan.width = 256;
  dCan.height = 384;
  const dCtx = dCan.getContext('2d');
  dCtx.fillStyle = '#53583c';
  dCtx.fillRect(0, 0, 256, 384);
  dCtx.strokeStyle = '#c49b46';
  dCtx.lineWidth = 6;
  dCtx.strokeRect(8, 8, 240, 368);
  // Center seam between double doors
  dCtx.fillStyle = '#2d2f20';
  dCtx.fillRect(124, 0, 8, 384);
  // Repeating brass star medallions on both door leaves
  [64, 192].forEach((cx) => {
    [76, 192, 308].forEach((cy) => {
      dCtx.strokeStyle = '#b99342';
      dCtx.lineWidth = 3;
      dCtx.strokeRect(cx - 42, cy - 42, 84, 84);
      dCtx.save();
      dCtx.translate(cx, cy);
      for (let r = 0; r < 2; r++) {
        dCtx.rotate((r * Math.PI) / 4);
        dCtx.strokeStyle = '#d4ad55';
        dCtx.lineWidth = 2.5;
        dCtx.strokeRect(-24, -24, 48, 48);
      }
      dCtx.fillStyle = '#d8b45c';
      dCtx.beginPath();
      dCtx.arc(0, 0, 6, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();
    });
  });
  const doorMap = new THREE.CanvasTexture(dCan);
  doorMap.colorSpace = THREE.SRGBColorSpace;
  doorMap.anisotropy = 8;

  // 3. Florentine Marble Floral Inlay Panel
  const fCan = document.createElement('canvas');
  fCan.width = 256;
  fCan.height = 512;
  const fCtx = fCan.getContext('2d');
  fCtx.fillStyle = '#f4efe5';
  fCtx.fillRect(0, 0, 256, 512);
  // Subtle marble veins
  fCtx.strokeStyle = 'rgba(170,160,145,0.22)';
  fCtx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    fCtx.beginPath();
    fCtx.moveTo(0, i * 85);
    fCtx.bezierCurveTo(90, i * 85 + 28, 170, i * 85 - 22, 256, i * 85 + 14);
    fCtx.stroke();
  }
  // Carved recessed arch frame
  fCtx.strokeStyle = '#c5b8a3';
  fCtx.lineWidth = 6;
  fCtx.strokeRect(18, 22, 220, 468);
  // Delicate botanical stem & terracotta lotus blooms
  fCtx.strokeStyle = '#4e6f45';
  fCtx.lineWidth = 5;
  fCtx.beginPath();
  fCtx.moveTo(128, 455);
  fCtx.quadraticCurveTo(116, 300, 128, 130);
  fCtx.stroke();
  [[128, 120, 22], [86, 220, 16], [170, 238, 16], [92, 338, 14], [166, 355, 14]].forEach(([bx, by, br]) => {
    fCtx.fillStyle = '#b4533c';
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      fCtx.beginPath();
      fCtx.ellipse(bx + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55, br * 0.48, br * 0.28, a, 0, Math.PI * 2);
      fCtx.fill();
    }
    fCtx.fillStyle = '#d9a441';
    fCtx.beginPath();
    fCtx.arc(bx, by, br * 0.25, 0, Math.PI * 2);
    fCtx.fill();
  });
  const inlayMap = new THREE.CanvasTexture(fCan);
  inlayMap.colorSpace = THREE.SRGBColorSpace;
  inlayMap.anisotropy = 8;

  // 4. Wet Dark-Granite Causeway Flagstones
  const cCan = document.createElement('canvas');
  cCan.width = 512;
  cCan.height = 256;
  const cCtx = cCan.getContext('2d');
  cCtx.fillStyle = '#524e49';
  cCtx.fillRect(0, 0, 512, 256);
  const tones = ['#6e6860', '#5e5850', '#7a7267', '#55504a', '#686259'];
  for (let row = 0; row < 4; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 8; col++) {
      cCtx.fillStyle = tones[(row * 5 + col + 10) % tones.length];
      cCtx.fillRect(col * 64 + off + 3, row * 64 + 3, 58, 58);
      cCtx.fillStyle = 'rgba(255,255,255,0.06)';
      cCtx.fillRect(col * 64 + off + 5, row * 64 + 5, 54, 18);
    }
  }
  const causewayMap = new THREE.CanvasTexture(cCan);
  causewayMap.colorSpace = THREE.SRGBColorSpace;
  causewayMap.wrapS = causewayMap.wrapT = THREE.RepeatWrapping;
  causewayMap.repeat.set(3, 1);
  causewayMap.anisotropy = 8;

  // 5. Emerald Crescent & Star Flag
  const flCan = document.createElement('canvas');
  flCan.width = 256;
  flCan.height = 160;
  const flCtx = flCan.getContext('2d');
  flCtx.fillStyle = '#096636';
  flCtx.fillRect(0, 0, 256, 160);
  flCtx.fillStyle = '#f8fafc';
  flCtx.beginPath();
  flCtx.arc(118, 80, 38, 0, Math.PI * 2);
  flCtx.fill();
  flCtx.fillStyle = '#096636';
  flCtx.beginPath();
  flCtx.arc(130, 74, 31, 0, Math.PI * 2);
  flCtx.fill();
  flCtx.fillStyle = '#f8fafc';
  flCtx.beginPath();
  flCtx.arc(154, 58, 8, 0, Math.PI * 2);
  flCtx.fill();
  const flagMap = new THREE.CanvasTexture(flCan);
  flagMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Emerald & Gold Botanical Frieze Band (from bottom-center of atlas)
  const frCan = document.createElement('canvas');
  frCan.width = 512;
  frCan.height = 64;
  const frCtx = frCan.getContext('2d');
  frCtx.fillStyle = '#073c27';
  frCtx.fillRect(0, 0, 512, 64);
  frCtx.strokeStyle = '#dfb14b';
  frCtx.lineWidth = 4;
  frCtx.strokeRect(0, 3, 512, 58);
  for (let i = 0; i < 8; i++) {
    const cx = i * 64 + 32;
    const cy = 32;
    frCtx.fillStyle = '#e5bd5c';
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      frCtx.beginPath();
      frCtx.ellipse(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 7, 3.2, a, 0, Math.PI * 2);
      frCtx.fill();
    }
    frCtx.fillStyle = '#0c593b';
    frCtx.beginPath();
    frCtx.arc(cx, cy, 4, 0, Math.PI * 2);
    frCtx.fill();
    frCtx.fillStyle = '#f2cf74';
    frCtx.beginPath();
    frCtx.arc(cx, cy, 2, 0, Math.PI * 2);
    frCtx.fill();
  }
  const friezeMap = new THREE.CanvasTexture(frCan);
  friezeMap.colorSpace = THREE.SRGBColorSpace;
  friezeMap.wrapS = THREE.RepeatWrapping;
  friezeMap.repeat.set(2, 1);
  friezeMap.anisotropy = 8;

  _hajiAliDetailTex = { plaqueMap, doorMap, inlayMap, causewayMap, flagMap, friezeMap };
  return _hajiAliDetailTex;
}

function HajiAliModel({ isNight }) {
  const flagRef = useRef();
  const detailTex = useMemo(() => getHajiAliDetailTextures(), []);
  useFrame(({ clock }) => {
    if (flagRef.current) {
      flagRef.current.rotation.y = Math.sin(clock.elapsedTime * 1.9) * 0.14;
    }
  });
  const [
    marbleAlbedo,
    marbleNormal,
    marbleRough,
    marbleAO,
    coastalAlbedo,
    coastalNormal,
    coastalRough,
    jaliAlbedo,
    jaliNormal,
  ] = useTexture([
    '/textures/hajiali/hajiali_marble_albedo.png',
    '/textures/hajiali/hajiali_marble_normal.png',
    '/textures/hajiali/hajiali_marble_roughness.png',
    '/textures/hajiali/hajiali_marble_ao.png',
    '/textures/hajiali/hajiali_coastal_albedo.png',
    '/textures/hajiali/hajiali_coastal_normal.png',
    '/textures/hajiali/hajiali_coastal_roughness.png',
    '/textures/hajiali/hajiali_jali_albedo.png',
    '/textures/hajiali/hajiali_jali_normal.png',
  ]);

  useMemo(() => {
    [marbleAlbedo, coastalAlbedo, jaliAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [marbleNormal, marbleRough, marbleAO, coastalNormal, coastalRough, jaliNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
  }, [marbleAlbedo, marbleNormal, marbleRough, marbleAO, coastalAlbedo, coastalNormal, coastalRough, jaliAlbedo, jaliNormal]);

  const geos = useMemo(() => {
    // True Indo-Islamic onion-shaped white marble dome (smooth LatheGeometry)
    const onionPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(2.04, 0.0),
      new THREE.Vector2(2.26, 0.42),
      new THREE.Vector2(2.30, 0.92),
      new THREE.Vector2(2.12, 1.50),
      new THREE.Vector2(1.72, 2.12),
      new THREE.Vector2(1.16, 2.68),
      new THREE.Vector2(0.56, 3.10),
      new THREE.Vector2(0.18, 3.30),
      new THREE.Vector2(0.0, 3.38),
    ];
    const mainDomeGeo = new THREE.LatheGeometry(onionPts, 32);

    // Exact surface-hugging rib curves sampled directly from onionPts (zero floating or clipping!)
    const domeRibCurves = [];
    const numRibs = 12;
    for (let i = 0; i < numRibs; i++) {
      const ang = (i / numRibs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const pts = onionPts
        .slice(1, -1)
        .map((p) => new THREE.Vector3(ca * (p.x + 0.018), p.y, sa * (p.x + 0.018)));
      domeRibCurves.push(new THREE.CatmullRomCurve3(pts));
    }
    const domeRibGeos = domeRibCurves.map((c) => new THREE.TubeGeometry(c, 22, 0.032, 6, false));

    const minDomePts = onionPts.map((p) => new THREE.Vector2(p.x * 0.28, p.y * 0.28));
    const minDomeGeo = new THREE.LatheGeometry(minDomePts, 18);
    const chhatriDomePts = onionPts.map((p) => new THREE.Vector2(p.x * 0.17, p.y * 0.17));
    const chhatriDomeGeo = new THREE.LatheGeometry(chhatriDomePts, 14);

    // Pointed Indo-Islamic / Mughal Arch frame (outer rectangle with recessed pointed-arch opening)
    const archShape = new THREE.Shape();
    archShape.moveTo(-0.76, -0.96);
    archShape.lineTo(0.76, -0.96);
    archShape.lineTo(0.76, 0.96);
    archShape.lineTo(-0.76, 0.96);
    archShape.closePath();

    const archHole = new THREE.Path();
    archHole.moveTo(-0.54, -0.96);
    archHole.lineTo(-0.54, 0.12);
    archHole.quadraticCurveTo(-0.54, 0.56, 0.0, 0.78);
    archHole.quadraticCurveTo(0.54, 0.56, 0.54, 0.12);
    archHole.lineTo(0.54, -0.96);
    archHole.closePath();
    archShape.holes.push(archHole);

    const archFrameGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    archFrameGeo.translate(0, 0, -0.11);

    // Recessed Jali screen cutout matching pointed arch
    const jaliShape = new THREE.Shape();
    jaliShape.moveTo(-0.52, -0.94);
    jaliShape.lineTo(0.52, -0.94);
    jaliShape.lineTo(0.52, 0.12);
    jaliShape.quadraticCurveTo(0.52, 0.54, 0.0, 0.76);
    jaliShape.quadraticCurveTo(-0.52, 0.54, -0.52, 0.12);
    jaliShape.closePath();
    const jaliGeo = new THREE.ExtrudeGeometry(jaliShape, { depth: 0.06, bevelEnabled: false });
    jaliGeo.translate(0, 0, -0.03);

    // Pointed trefoil Kangura merlon (authentic Mughal roofline cresting)
    const merlonShape = new THREE.Shape();
    merlonShape.moveTo(-0.22, 0);
    merlonShape.lineTo(0.22, 0);
    merlonShape.lineTo(0.22, 0.22);
    merlonShape.quadraticCurveTo(0.18, 0.34, 0.0, 0.44);
    merlonShape.quadraticCurveTo(-0.18, 0.34, -0.22, 0.22);
    merlonShape.closePath();
    const merlonGeo = new THREE.ExtrudeGeometry(merlonShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    merlonGeo.translate(0, 0, -0.08);

    // Entrance gateway arch facing causeway
    const gateShape = new THREE.Shape();
    gateShape.moveTo(-1.35, 0);
    gateShape.lineTo(1.35, 0);
    gateShape.lineTo(1.35, 2.55);
    gateShape.lineTo(-1.35, 2.55);
    gateShape.closePath();
    const gateHole = new THREE.Path();
    gateHole.moveTo(-0.78, 0);
    gateHole.lineTo(-0.78, 1.25);
    gateHole.quadraticCurveTo(-0.78, 1.85, 0, 2.15);
    gateHole.quadraticCurveTo(0.78, 1.85, 0.78, 1.25);
    gateHole.lineTo(0.78, 0);
    gateHole.closePath();
    gateShape.holes.push(gateHole);
    const gateGeo = new THREE.ExtrudeGeometry(gateShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    gateGeo.translate(0, 0, -0.23);

    // Coastal basalt boulders ringing the rocky islet
    const boulders = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.18;
      // Leave gap for causeway on east side (ang near 0)
      if (Math.abs(Math.sin(ang)) < 0.28 && Math.cos(ang) > 0.5) continue;
      const rad = 7.5 + (i % 3) * 0.55;
      const sx = 0.75 + ((i * 7) % 5) * 0.14;
      const sy = 0.42 + ((i * 3) % 4) * 0.12;
      const sz = 0.72 + ((i * 5) % 4) * 0.16;
      boulders.push({
        key: `hb_${i}`,
        pos: [Math.cos(ang) * rad, -2.95 + (i % 2) * 0.18, Math.sin(ang) * rad],
        scale: [sx, sy, sz],
        rot: [i * 0.4, i * 1.1, i * 0.3],
      });
    }

    return {
      mainDomeGeo,
      domeRibGeos,
      minDomeGeo,
      chhatriDomeGeo,
      archFrameGeo,
      jaliGeo,
      merlonGeo,
      gateGeo,
      boulders,
      coastalBase: unwrapBoxUVs(new THREE.CylinderGeometry(7.2, 9.4, 6.2, 16), 0.28),
      shrineBody: unwrapBoxUVs(new THREE.BoxGeometry(7.2, 3.2, 7.2), 0.35),
      terraceDeck: unwrapBoxUVs(new THREE.BoxGeometry(9.8, 0.48, 9.8), 0.35),
      causeway: unwrapBoxUVs(new THREE.BoxGeometry(12.4, 0.48, 2.4), 0.3),
    };
  }, []);

  const marbleMat = {
    color: '#faf5ec',
    map: marbleAlbedo,
    normalMap: marbleNormal,
    normalScale: [0.65, 0.65],
    roughnessMap: marbleRough,
    aoMap: marbleAO,
    aoMapIntensity: 0.7,
    roughness: 0.58,
    emissive: '#ffdca8',
    emissiveIntensity: isNight ? 0.16 : 0.0,
  };
  const marbleTrimMat = {
    color: '#ece3d3',
    map: marbleAlbedo,
    normalMap: marbleNormal,
    normalScale: [0.45, 0.45],
    roughness: 0.52,
    emissive: '#ffdca8',
    emissiveIntensity: isNight ? 0.12 : 0.0,
  };
  const coastalMat = {
    color: '#8f8476',
    map: coastalAlbedo,
    normalMap: coastalNormal,
    normalScale: [1.0, 1.0],
    roughnessMap: coastalRough,
    roughness: 0.94,
  };
  const jaliMat = {
    color: '#b8a890',
    map: jaliAlbedo,
    normalMap: jaliNormal,
    normalScale: [0.85, 0.85],
    roughness: 0.72,
    emissive: '#ffcf86',
    emissiveIntensity: isNight ? 0.75 : 0.06,
  };
  const goldMat = { color: '#e6b84c', metalness: 0.92, roughness: 0.18 };

  return (
    <group name="HajiAliDargah">
      {/* Sea-Facing Access Causeway (Wet Dark-Granite Flagstones), Side Parapets, Lantern Bollards & Submerged Piers */}
      <mesh geometry={geos.causeway} position={[10.7, 0.12, 0]} receiveShadow castShadow>
        <meshStandardMaterial map={detailTex.causewayMap} roughness={0.42} metalness={0.14} />
      </mesh>
      {[-1.12, 1.12].map((pz, i) => (
        <mesh key={`cpar_${i}`} position={[10.7, 0.52, pz]} castShadow receiveShadow>
          <boxGeometry args={[12.4, 0.34, 0.2]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
      ))}
      {[6.2, 9.2, 12.2, 15.2].map((lx, i) => (
        <React.Fragment key={`clan_${i}`}>
          {[-1.12, 1.12].map((lz, li) => (
            <group key={`cl_${li}`} position={[lx, 0.72, lz]}>
              <mesh>
                <cylinderGeometry args={[0.07, 0.09, 0.42, 8]} />
                <meshStandardMaterial {...marbleTrimMat} />
              </mesh>
              <mesh position={[0, 0.28, 0]}>
                <sphereGeometry args={[0.09, 8, 8]} />
                <meshStandardMaterial
                  color="#ffe4a3"
                  emissive="#ffcf70"
                  emissiveIntensity={isNight ? 2.4 : 0.35}
                />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}
      {[6.5, 10.5, 14.5].map((px, i) => (
        <mesh key={`cpier_${i}`} position={[px, -2.6, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.68, 5.4, 10]} />
          <meshStandardMaterial {...coastalMat} />
        </mesh>
      ))}

      {/* Coastal Weathered Stone Foundation rising from Arabian Sea + Basalt Boulder Ring */}
      <mesh geometry={geos.coastalBase} position={[0, -2.2, 0]} receiveShadow castShadow>
        <meshStandardMaterial {...coastalMat} />
      </mesh>
      {geos.boulders.map((b) => (
        <mesh key={b.key} position={b.pos} scale={b.scale} rotation={b.rot} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial {...coastalMat} />
        </mesh>
      ))}
      {/* Subtle White Coastal Foam Collar around Base Waterline */}
      <mesh position={[0, -3.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.5, 9.7, 28]} />
        <meshStandardMaterial color="#e6f2fa" transparent opacity={0.42} roughness={0.5} />
      </mesh>

      {/* Marble Terrace Deck, Stepped Plinth Moulding & Perimeter Kangura Parapet */}
      <mesh geometry={geos.terraceDeck} position={[0, 1.0, 0]} receiveShadow castShadow>
        <meshStandardMaterial {...marbleMat} />
      </mesh>
      <mesh position={[0, 0.68, 0]} receiveShadow>
        <boxGeometry args={[10.15, 0.24, 10.15]} />
        <meshStandardMaterial {...marbleTrimMat} />
      </mesh>
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, pi) => (
        <group key={`tpar_g_${pi}`} rotation={[0, ry, 0]}>
          <mesh position={[0, 1.42, 4.78]} castShadow receiveShadow>
            <boxGeometry args={[9.8, 0.36, 0.24]} />
            <meshStandardMaterial {...marbleTrimMat} />
          </mesh>
          <mesh position={[0, 1.63, 4.78]}>
            <boxGeometry args={[9.88, 0.08, 0.3]} />
            <meshStandardMaterial {...marbleMat} />
          </mesh>
          {[-4.0, -2.8, -1.6, 1.6, 2.8, 4.0].map((mx, mi) => (
            <mesh key={`tpm_${mi}`} geometry={geos.merlonGeo} position={[mx, 1.65, 4.78]} castShadow>
              <meshStandardMaterial {...marbleMat} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Ornamental Marble Causeway Entrance Arch Gate (East Side facing Causeway) */}
      <group position={[4.78, 1.24, 0]} rotation={[0, Math.PI / 2, 0]} name="HajiAliEntranceGate">
        <mesh geometry={geos.gateGeo} castShadow receiveShadow>
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* Emerald & Gold Calligraphy Plaque ("حاجی علی") above Gate Arch */}
        <mesh position={[0, 2.34, 0.25]}>
          <planeGeometry args={[1.65, 0.42]} />
          <meshStandardMaterial map={detailTex.plaqueMap} roughness={0.35} metalness={0.25} />
        </mesh>
        <mesh position={[0, 2.34, -0.25]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.65, 0.42]} />
          <meshStandardMaterial map={detailTex.plaqueMap} roughness={0.35} metalness={0.25} />
        </mesh>
        <mesh position={[0, 2.66, 0]} castShadow>
          <boxGeometry args={[2.95, 0.22, 0.64]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        {[-1.08, 0, 1.08].map((kx, ki) => (
          <group key={`gch_${ki}`} position={[kx, 2.78, 0]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.16, 0.18, 0.4, 8]} />
              <meshStandardMaterial {...marbleMat} />
            </mesh>
            <mesh geometry={geos.chhatriDomeGeo} position={[0, 0.38, 0]} scale={[0.55, 0.55, 0.55]}>
              <meshStandardMaterial {...marbleMat} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial {...goldMat} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Main White Marble Shrine Body + Stepped Plinth & Projecting Chhajja Cornice */}
      <mesh position={[0, 1.38, 0]} receiveShadow>
        <boxGeometry args={[7.55, 0.36, 7.55]} />
        <meshStandardMaterial {...marbleTrimMat} />
      </mesh>
      <mesh geometry={geos.shrineBody} position={[0, 2.8, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...marbleMat} />
      </mesh>
      {/* Upper Frieze Band & Overhanging Eave (Chhajja) */}
      <mesh position={[0, 4.18, 0]} castShadow>
        <boxGeometry args={[7.45, 0.2, 7.45]} />
        <meshStandardMaterial {...marbleTrimMat} />
      </mesh>
      <mesh position={[0, 4.34, 0]} castShadow>
        <boxGeometry args={[7.78, 0.14, 7.78]} />
        <meshStandardMaterial {...marbleMat} />
      </mesh>

      {/* Pointed Islamic Arches, Engaged Colonnettes, Jali Screens & Trefoil Kangura Merlons on All 4 Facades */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, fIdx) => (
        <group key={`hf_${fIdx}`} rotation={[0, ry, 0]}>
          {[-2.2, 0, 2.2].map((ax, aIdx) => {
            const isMainDoor = fIdx === 1 && aIdx === 1;
            return (
              <group key={`ha_${aIdx}`} position={[ax, 2.66, 3.64]}>
                {/* Extruded Bevelled Pointed Arch Frame */}
                <mesh geometry={geos.archFrameGeo} castShadow receiveShadow>
                  <meshStandardMaterial {...marbleTrimMat} />
                </mesh>
                {/* Recessed Interior Cavity / Aged Brass Door / Intricate Jali Lattice Screen */}
                <mesh geometry={geos.jaliGeo} position={[0, 0, -0.04]}>
                  <meshStandardMaterial
                    {...(isMainDoor
                      ? {
                          map: detailTex.doorMap,
                          roughness: 0.48,
                          metalness: 0.65,
                          emissive: '#ffbb55',
                          emissiveIntensity: isNight ? 0.35 : 0.0,
                        }
                      : jaliMat)}
                  />
                </mesh>
                {/* Flanking Engaged Marble Colonnettes */}
                {[-0.58, 0.58].map((cx, ci) => (
                  <mesh key={`hc_${ci}`} position={[cx, -0.1, 0.12]}>
                    <cylinderGeometry args={[0.055, 0.062, 1.56, 8]} />
                    <meshStandardMaterial {...marbleMat} />
                  </mesh>
                ))}
                {/* Projecting Drip-Stone Chhajja Hood */}
                <mesh position={[0, 1.04, 0.18]} rotation={[0.25, 0, 0]} castShadow>
                  <boxGeometry args={[1.62, 0.08, 0.34]} />
                  <meshStandardMaterial {...marbleMat} />
                </mesh>
              </group>
            );
          })}
          {/* Carved Corbel Brackets under Roofline Chhajja */}
          {[-3.0, -2.0, -1.0, 0, 1.0, 2.0, 3.0].map((bx, bi) => (
            <mesh key={`hcb_${bi}`} position={[bx, 4.18, 3.74]}>
              <boxGeometry args={[0.14, 0.22, 0.24]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
          ))}
          {/* Emerald & Gold Botanical Frieze Band under Eaves */}
          <mesh position={[0, 3.92, 3.63]}>
            <planeGeometry args={[7.1, 0.34]} />
            <meshStandardMaterial map={detailTex.friezeMap} roughness={0.42} metalness={0.35} />
          </mesh>
          {/* Florentine Floral Marble Inlay Panels flanking the facade arches */}
          {[-1.1, 1.1].map((ix, iIdx) => (
            <mesh key={`finlay_${iIdx}`} position={[ix, 2.66, 3.63]}>
              <planeGeometry args={[0.56, 1.56]} />
              <meshStandardMaterial map={detailTex.inlayMap} roughness={0.62} />
            </mesh>
          ))}
          {/* Roofline Trefoil Kangura Merlons */}
          {[-2.8, -2.0, -1.2, -0.4, 0.4, 1.2, 2.0, 2.8].map((mx, mIdx) => (
            <mesh key={`hm_${mIdx}`} geometry={geos.merlonGeo} position={[mx, 4.41, 3.55]} castShadow>
              <meshStandardMaterial {...marbleMat} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 4 Corner Roof Chhatri Kiosks (Open 6-Columned Pavilions with Onion Cupolas) */}
      {[-3.45, 3.45].map((cx) =>
        [-3.45, 3.45].map((cz) => (
          <group key={`ch_${cx}_${cz}`} position={[cx, 4.41, cz]}>
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.48, 0.52, 0.2, 8]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((ci) => {
              const a = (ci / 6) * Math.PI * 2;
              return (
                <mesh key={ci} position={[Math.cos(a) * 0.34, 0.48, Math.sin(a) * 0.34]}>
                  <cylinderGeometry args={[0.042, 0.05, 0.62, 6]} />
                  <meshStandardMaterial {...marbleMat} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.8, 0]} castShadow>
              <cylinderGeometry args={[0.46, 0.42, 0.1, 8]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
            <mesh geometry={geos.chhatriDomeGeo} position={[0, 0.84, 0]} castShadow>
              <meshStandardMaterial {...marbleMat} />
            </mesh>
            <mesh position={[0, 1.48, 0]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial {...goldMat} />
            </mesh>
            <mesh position={[0, 1.66, 0]}>
              <coneGeometry args={[0.045, 0.28, 6]} />
              <meshStandardMaterial {...goldMat} />
            </mesh>
          </group>
        ))
      )}

      {/* Central Drum with Blind-Arch Ring + Large Onion Dome + Surface-Hugging Ribs + Golden Kalasha Finial */}
      <group position={[0, 4.41, 0]}>
        {/* Lower Octagonal Plinth */}
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[2.32, 2.48, 0.32, 16]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        {/* Cylindrical Drum */}
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.06, 2.22, 0.86, 24]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* Ring of 12 Carved Blind-Arch Pilasters around Dome Drum */}
        {Array.from({ length: 12 }).map((_, di) => {
          const ang = (di / 12) * Math.PI * 2;
          return (
            <mesh
              key={`dpil_${di}`}
              position={[Math.cos(ang) * 2.13, 0.62, Math.sin(ang) * 2.13]}
              rotation={[0, -ang + Math.PI / 2, 0]}
            >
              <boxGeometry args={[0.12, 0.68, 0.08]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
          );
        })}
        {/* Decorative Drum Cornice & Lotus Collar Rings */}
        <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.10, 0.06, 8, 28]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        <mesh geometry={geos.mainDomeGeo} position={[0, 1.04, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* 12 Exact Surface-Hugging Curved Ribs (TubeGeometry sampled from onionPts) */}
        {geos.domeRibGeos.map((rg, rIdx) => (
          <mesh key={`hrib_${rIdx}`} geometry={rg} position={[0, 1.04, 0]}>
            <meshStandardMaterial {...marbleTrimMat} />
          </mesh>
        ))}
        {/* Sculpted Inverted Lotus-Petal Collar fanning down from Dome Apex */}
        <mesh position={[0, 4.22, 0]}>
          <cylinderGeometry args={[0.38, 0.54, 0.22, 12]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        {Array.from({ length: 12 }).map((_, li) => {
          const ang = (li / 12) * Math.PI * 2;
          return (
            <mesh
              key={`lpet_${li}`}
              position={[Math.cos(ang) * 0.48, 4.10, Math.sin(ang) * 0.48]}
              rotation={[0.45 * Math.sin(ang), -ang, -0.45 * Math.cos(ang)]}
            >
              <boxGeometry args={[0.16, 0.26, 0.05]} />
              <meshStandardMaterial {...marbleMat} />
            </mesh>
          );
        })}
        {/* Multi-Sphere Brass Kalasha Finial */}
        <mesh position={[0, 4.46, 0]}>
          <sphereGeometry args={[0.20, 12, 10]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
        <mesh position={[0, 4.74, 0]}>
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
        <mesh position={[0, 5.10, 0]}>
          <coneGeometry args={[0.11, 0.68, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
      </group>

      {/* Slender Multi-Tiered White Marble Minaret (offset cleanly clear of corner chhatri) */}
      <group position={[4.12, 1.24, 4.12]} name="HajiAliMinaret">
        {/* Stepped Octagonal Pedestal */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.58, 0.68, 0.9, 8]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        {/* Tapered Main Shaft */}
        <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.50, 6.2, 14]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* Decorative Horizontal Moulding Bands */}
        {[2.1, 4.4, 6.0].map((my, mi) => (
          <mesh key={`mbnd_${mi}`} position={[0, my, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.45 - mi * 0.025, 0.045, 8, 16]} />
            <meshStandardMaterial {...marbleTrimMat} />
          </mesh>
        ))}
        {/* Two Cantilevered Carved Balconies with Corbel Brackets & Jali Parapet Ring */}
        {[3.35, 5.65].map((by, i) => (
          <group key={`mbal_${i}`} position={[0, by, 0]}>
            <mesh position={[0, -0.16, 0]} castShadow>
              <cylinderGeometry args={[0.72, 0.44, 0.28, 12]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((ci) => {
              const ca = (ci / 8) * Math.PI * 2;
              return (
                <mesh
                  key={`mc_${ci}`}
                  position={[Math.cos(ca) * 0.52, -0.34, Math.sin(ca) * 0.52]}
                  rotation={[0, -ca, 0]}
                >
                  <boxGeometry args={[0.24, 0.18, 0.08]} />
                  <meshStandardMaterial {...marbleTrimMat} />
                </mesh>
              );
            })}
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.74, 0.72, 0.34, 16, 1, true]} />
              <meshStandardMaterial
                map={jaliAlbedo}
                normalMap={jaliNormal}
                color="#e8decb"
                roughness={0.68}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.73, 0.04, 6, 16]} />
              <meshStandardMaterial {...marbleTrimMat} />
            </mesh>
          </group>
        ))}
        {/* Open 6-Columned Chhatri Lantern Crown + Onion Cupola + Brass Kalasha Finial */}
        {[0, 1, 2, 3, 4, 5].map((pIdx) => {
          const ang = (pIdx / 6) * Math.PI * 2;
          return (
            <mesh key={pIdx} position={[Math.cos(ang) * 0.40, 6.95, Math.sin(ang) * 0.40]} castShadow>
              <cylinderGeometry args={[0.055, 0.065, 1.15, 8]} />
              <meshStandardMaterial {...marbleMat} />
            </mesh>
          );
        })}
        <mesh position={[0, 7.56, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.56, 0.18, 12]} />
          <meshStandardMaterial {...marbleTrimMat} />
        </mesh>
        <mesh geometry={geos.minDomeGeo} position={[0, 7.64, 0]} castShadow>
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        <mesh position={[0, 8.70, 0]}>
          <sphereGeometry args={[0.09, 10, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
        <mesh position={[0, 9.02, 0]}>
          <coneGeometry args={[0.065, 0.52, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
      </group>

      {/* Emerald Crescent-and-Star Dargah Flag on Brass Pole (Northeast Terrace Corner) */}
      <group position={[4.15, 1.24, -4.05]} name="HajiAliFlag">
        <mesh position={[0, 2.25, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.044, 4.5, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
        <mesh position={[0, 4.56, 0]}>
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshStandardMaterial {...goldMat} />
        </mesh>
        <group ref={flagRef} position={[0.02, 4.02, 0]}>
          <mesh position={[0.46, 0, 0]} castShadow>
            <boxGeometry args={[0.92, 0.56, 0.025]} />
            <meshStandardMaterial map={detailTex.flagMap} roughness={0.62} />
          </mesh>
        </group>
      </group>

      {/* Iconic Courtyard Coastal Palm Trees with Multi-Segment Arching Fronds */}
      {[[-4.05, -3.95, 1.0], [-4.25, -2.55, 0.82]].map(([px, pz, sc], ti) => (
        <group key={`hpalm_${ti}`} position={[px, 1.24, pz]} scale={[sc, sc, sc]} name={`HajiAliPalm_${ti}`}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.38, 0.42, 0.28, 8]} />
            <meshStandardMaterial {...marbleTrimMat} />
          </mesh>
          <mesh position={[0.14, 2.05, 0]} rotation={[0, 0, -0.09]} castShadow>
            <cylinderGeometry args={[0.085, 0.165, 3.8, 10]} />
            <meshStandardMaterial color="#73583f" roughness={0.94} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((fi) => {
            const ang = (fi / 8) * Math.PI * 2 + ti * 0.3;
            const col = fi % 2 === 0 ? '#386b2b' : '#4a8037';
            return (
              <group key={`pf_${fi}`} position={[0.3, 3.88, 0]} rotation={[0, ang, 0]}>
                <mesh position={[0.36, 0.12, 0]} rotation={[0, 0, 0.26]} castShadow>
                  <boxGeometry args={[0.76, 0.035, 0.30]} />
                  <meshStandardMaterial color={col} roughness={0.78} />
                </mesh>
                <mesh position={[0.98, 0.04, 0]} rotation={[0, 0, -0.28]} castShadow>
                  <boxGeometry args={[0.70, 0.03, 0.26]} />
                  <meshStandardMaterial color={col} roughness={0.78} />
                </mesh>
                <mesh position={[1.48, -0.28, 0]} rotation={[0, 0, -0.78]} castShadow>
                  <boxGeometry args={[0.56, 0.025, 0.16]} />
                  <meshStandardMaterial color={col} roughness={0.82} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function FloraFountainModel() {
  const rippleRef = useRef();
  const [
    limeAlbedo,
    limeNormal,
    limeRough,
    limeAO,
    marbleAlbedo,
    marbleNormal,
    marbleRough,
    graniteAlbedo,
    graniteNormal,
    graniteRough,
  ] = useTexture([
    '/textures/flora/flora_limestone_albedo.png',
    '/textures/flora/flora_limestone_normal.png',
    '/textures/flora/flora_limestone_roughness.png',
    '/textures/flora/flora_limestone_ao.png',
    '/textures/flora/flora_marble_albedo.png',
    '/textures/flora/flora_marble_normal.png',
    '/textures/flora/flora_marble_roughness.png',
    '/textures/flora/flora_granite_albedo.png',
    '/textures/flora/flora_granite_normal.png',
    '/textures/flora/flora_granite_roughness.png',
  ]);

  useMemo(() => {
    [limeAlbedo, marbleAlbedo, graniteAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [limeNormal, limeRough, limeAO, marbleNormal, marbleRough, graniteNormal, graniteRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [
    limeAlbedo,
    limeNormal,
    limeRough,
    limeAO,
    marbleAlbedo,
    marbleNormal,
    marbleRough,
    graniteAlbedo,
    graniteNormal,
    graniteRough,
  ]);

  useFrame((state) => {
    if (rippleRef.current) {
      const s = 1 + (Math.sin(state.clock.elapsedTime * 2.2) * 0.5 + 0.5) * 0.14;
      rippleRef.current.scale.set(s, s, 1);
      rippleRef.current.material.opacity = 0.35 - (s - 1) * 1.4;
    }
  });

  const geos = useMemo(() => {
    // Classical draped robe for Flora statue (LatheGeometry)
    const robePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.28, 0.35),
      new THREE.Vector2(0.22, 0.72),
      new THREE.Vector2(0.18, 0.95),
      new THREE.Vector2(0.21, 1.15),
      new THREE.Vector2(0.12, 1.28),
      new THREE.Vector2(0.0, 1.3),
    ];
    const floraRobeGeo = new THREE.LatheGeometry(robePts, 28);

    // Smooth curved cascading water arc pouring from upper basin to lower pool
    const waterArcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.66, 1.38),
      new THREE.Vector3(0, 2.45, 1.66),
      new THREE.Vector3(0, 1.75, 1.88),
      new THREE.Vector3(0, 0.72, 2.0),
    ]);
    const waterArcGeo = new THREE.TubeGeometry(waterArcCurve, 18, 0.032, 8, false);

    return {
      floraRobeGeo,
      waterArcGeo,
      graniteStep1: unwrapBoxUVs(new THREE.CylinderGeometry(2.75, 2.95, 0.28, 32), 0.35),
      graniteBasinRim: unwrapBoxUVs(new THREE.CylinderGeometry(2.5, 2.58, 0.36, 32), 0.35),
      pavilionCore: unwrapBoxUVs(new THREE.CylinderGeometry(0.92, 1.04, 1.72, 8), 0.4),
      corniceGeo: unwrapBoxUVs(new THREE.CylinderGeometry(1.78, 1.46, 0.32, 24), 0.4),
      upperPedestal: unwrapBoxUVs(new THREE.CylinderGeometry(0.68, 0.96, 1.05, 16), 0.45),
      topPedestal: unwrapBoxUVs(new THREE.CylinderGeometry(0.42, 0.56, 0.68, 20), 0.5),
    };
  }, []);

  const limestoneMat = {
    color: '#ebe2d1',
    map: limeAlbedo,
    normalMap: limeNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: limeRough,
    aoMap: limeAO,
    aoMapIntensity: 0.6,
    roughness: 0.9,
    metalness: 0.02,
  };

  const marbleMat = {
    color: '#f8f4ec',
    map: marbleAlbedo,
    normalMap: marbleNormal,
    normalScale: [0.35, 0.35],
    roughnessMap: marbleRough,
    roughness: 0.58,
    metalness: 0.02,
  };

  const graniteMat = {
    color: '#73777d',
    map: graniteAlbedo,
    normalMap: graniteNormal,
    normalScale: [0.45, 0.45],
    roughnessMap: graniteRough,
    roughness: 0.52,
    metalness: 0.08,
  };

  return (
    <group name="FloraFountain">
      {/* Stone Plaza Pavement, Double-Rail Wrought-Iron Fence & Corner Planter Hedges */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[3.6, 3.7, 0.12, 32]} />
        <meshStandardMaterial color="#c4b8a5" roughness={0.85} />
      </mesh>
      {Array.from({ length: 24 }).map((_, i) => {
        const ang = (i / 24) * Math.PI * 2;
        return (
          <mesh key={`railp_${i}`} position={[Math.cos(ang) * 3.25, 0.42, Math.sin(ang) * 3.25]} castShadow>
            <cylinderGeometry args={[0.026, 0.032, 0.66, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.36} />
          </mesh>
        );
      })}
      {[0.24, 0.72].map((ry, rIdx) => (
        <mesh key={`railring_${rIdx}`} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.25, 0.028, 6, 48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.36} />
        </mesh>
      ))}
      {/* 4 Heritage Lamp Bollards around Plaza */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i / 4) * Math.PI * 2;
        return (
          <group key={`flamp_${i}`} position={[Math.cos(ang) * 3.45, 0.12, Math.sin(ang) * 3.45]}>
            <mesh position={[0, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.065, 1.1, 8]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.16, 0]}>
              <sphereGeometry args={[0.1, 10, 10]} />
              <meshStandardMaterial color="#fff7e0" emissive="#fde68a" emissiveIntensity={0.4} roughness={0.2} />
            </mesh>
          </group>
        );
      })}
      {/* 4 Carved Stone Urn Planters with Multi-Cluster Greenery */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <group key={`sh_${i}`} position={[Math.cos(ang) * 3.72, 0.12, Math.sin(ang) * 3.72]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.2, 0.28, 12]} />
              <meshStandardMaterial {...limestoneMat} />
            </mesh>
            <mesh position={[0, 0.36, 0]} castShadow>
              <dodecahedronGeometry args={[0.24, 1]} />
              <meshStandardMaterial color="#346630" roughness={0.9} />
            </mesh>
            <mesh position={[0.14, 0.32, 0.08]} castShadow>
              <dodecahedronGeometry args={[0.16, 1]} />
              <meshStandardMaterial color="#2a5526" roughness={0.9} />
            </mesh>
            <mesh position={[-0.12, 0.31, -0.09]} castShadow>
              <dodecahedronGeometry args={[0.17, 1]} />
              <meshStandardMaterial color="#3d7338" roughness={0.9} />
            </mesh>
          </group>
        );
      })}

      {/* Dark Granite / Black Basalt Stepped Monument Base & Moulded Basin Coping Rim */}
      <mesh geometry={geos.graniteStep1} position={[0, 0.24, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...graniteMat} />
      </mesh>
      <mesh geometry={geos.graniteBasinRim} position={[0, 0.52, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...graniteMat} />
      </mesh>
      <mesh position={[0, 0.74, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.42, 0.13, 12, 48]} />
        <meshStandardMaterial {...graniteMat} />
      </mesh>

      {/* Reflective Lower Water Basin (raised to y = 0.725 so ZERO Z-fighting with basin cap at 0.70) */}
      <mesh position={[0, 0.725, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.38, 40]} />
        <meshPhysicalMaterial
          color="#166282"
          roughness={0.05}
          metalness={0.22}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
          ior={1.333}
          reflectivity={0.96}
        />
      </mesh>
      {[0, 1, 2, 3].map((wIdx) => (
        <mesh key={`warc_${wIdx}`} geometry={geos.waterArcGeo} rotation={[0, (wIdx / 4) * Math.PI * 2, 0]}>
          <meshPhysicalMaterial color="#cfeefc" transparent opacity={0.62} roughness={0.08} clearcoat={1.0} />
        </mesh>
      ))}
      <mesh ref={rippleRef} position={[0, 0.74, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.45, 1.54, 32]} />
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.3} depthWrite={false} />
      </mesh>

      {/* 4-Arched Classical Limestone Pavilion Pedestal (y = 0.7..2.75) */}
      <mesh geometry={geos.pavilionCore} position={[0, 1.52, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...limestoneMat} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const ang = (i / 4) * Math.PI * 2;
        const cornerAng = ang + Math.PI / 4;
        return (
          <React.Fragment key={`pav_${i}`}>
            {/* 4 Corner Piers with Fluted Corinthian Columns & Capitals */}
            <group position={[Math.cos(cornerAng) * 1.32, 0.72, Math.sin(cornerAng) * 1.32]}>
              <mesh position={[0, 0.85, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.16, 1.7, 10]} />
                <meshStandardMaterial {...limestoneMat} />
              </mesh>
              <mesh position={[0, 1.72, 0]}>
                <cylinderGeometry args={[0.22, 0.14, 0.2, 8]} />
                <meshStandardMaterial {...limestoneMat} />
              </mesh>
              {/* Classical Carved Marble Figure on Corner Pedestal */}
              <group position={[Math.cos(cornerAng) * 0.28, 0.14, Math.sin(cornerAng) * 0.28]}>
                <mesh position={[0, 0.08, 0]} castShadow>
                  <cylinderGeometry args={[0.18, 0.2, 0.16, 12]} />
                  <meshStandardMaterial {...limestoneMat} />
                </mesh>
                <mesh position={[0, 0.3, 0]} castShadow>
                  <cylinderGeometry args={[0.12, 0.18, 0.32, 12]} />
                  <meshStandardMaterial {...marbleMat} />
                </mesh>
                <mesh position={[0, 0.56, 0]} castShadow>
                  <cylinderGeometry args={[0.1, 0.12, 0.28, 12]} />
                  <meshStandardMaterial {...marbleMat} />
                </mesh>
                <mesh position={[0, 0.78, 0]} castShadow>
                  <sphereGeometry args={[0.095, 12, 10]} />
                  <meshStandardMaterial {...marbleMat} />
                </mesh>
              </group>
            </group>

            {/* 4 Deeply Recessed Dark Arches + Semicircular Archivolts + Subtle Carved Rosettes */}
            <group position={[Math.cos(ang) * 1.12, 1.48, Math.sin(ang) * 1.12]} rotation={[0, -ang + Math.PI / 2, 0]}>
              <mesh position={[0, -0.18, -0.08]}>
                <boxGeometry args={[0.92, 1.15, 0.16]} />
                <meshStandardMaterial color="#2a241d" roughness={0.92} />
              </mesh>
              <mesh position={[0, 0.25, 0.08]}>
                <torusGeometry args={[0.48, 0.08, 10, 22, Math.PI]} />
                <meshStandardMaterial {...limestoneMat} />
              </mesh>
              <mesh position={[0, 0.76, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.095, 0.095, 0.05, 12]} />
                <meshStandardMaterial {...marbleMat} />
              </mesh>
            </group>
          </React.Fragment>
        );
      })}

      {/* Middle Projecting Cornice, Moulded Upper Basin Rim & Curved Scroll Buttresses */}
      <mesh geometry={geos.corniceGeo} position={[0, 2.55, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...limestoneMat} />
      </mesh>
      <mesh position={[0, 2.74, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.58, 0.11, 10, 32]} />
        <meshStandardMaterial {...limestoneMat} />
      </mesh>
      <mesh position={[0, 2.75, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.52, 28]} />
        <meshPhysicalMaterial
          color="#166282"
          roughness={0.06}
          metalness={0.18}
          clearcoat={1.0}
          ior={1.333}
          reflectivity={0.95}
        />
      </mesh>
      <mesh geometry={geos.upperPedestal} position={[0, 3.25, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...limestoneMat} />
      </mesh>
      {[2.92, 3.68].map((cy, cIdx) => (
        <mesh key={`ucol_${cIdx}`} position={[0, cy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[cIdx === 0 ? 0.96 : 0.72, 0.065, 8, 24]} />
          <meshStandardMaterial {...limestoneMat} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <group
            key={`scr_${i}`}
            position={[Math.cos(ang) * 0.86, 3.12, Math.sin(ang) * 0.86]}
            rotation={[0, -ang, 0]}
          >
            <mesh position={[0, 0.25, 0]} rotation={[0, 0, 0.35]} castShadow>
              <cylinderGeometry args={[0.1, 0.12, 0.72, 10]} />
              <meshStandardMaterial {...limestoneMat} />
            </mesh>
            <mesh position={[0.18, -0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.14, 0.055, 8, 16]} />
              <meshStandardMaterial {...marbleMat} />
            </mesh>
          </group>
        );
      })}

      {/* Top Pedestal & Classical Marble Statue of Flora (y = 3.8..6.2) */}
      <mesh geometry={geos.topPedestal} position={[0, 4.1, 0]} castShadow>
        <meshStandardMaterial {...marbleMat} />
      </mesh>
      <mesh position={[0, 4.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.055, 8, 24]} />
        <meshStandardMaterial {...marbleMat} />
      </mesh>
      <group position={[0, 4.46, 0]} name="FloraStatue">
        <mesh geometry={geos.floraRobeGeo} castShadow>
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.19, 0.028, 8, 20]} />
          <meshStandardMaterial color="#e6c88a" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.44, 0]} castShadow>
          <sphereGeometry args={[0.13, 18, 16]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* Classical Coiffure Bun */}
        <mesh position={[0, 1.5, -0.09]}>
          <sphereGeometry args={[0.075, 12, 10]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        {/* Raised Right Arm holding Floral Wreath */}
        <mesh position={[0.2, 1.15, 0.08]} rotation={[0, 0, -0.55]} castShadow>
          <cylinderGeometry args={[0.042, 0.052, 0.42, 10]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
        <mesh position={[0.32, 1.38, 0.1]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.11, 0.03, 8, 16]} />
          <meshStandardMaterial color="#e6c88a" metalness={0.35} roughness={0.42} />
        </mesh>
        {/* Left Arm holding Drapery */}
        <mesh position={[-0.2, 1.0, 0.06]} rotation={[0, 0, 0.45]} castShadow>
          <cylinderGeometry args={[0.042, 0.052, 0.38, 10]} />
          <meshStandardMaterial {...marbleMat} />
        </mesh>
      </group>
    </group>
  );
}

function UniversityModel({ isNight }) {
  const [
    basaltAlbedo,
    basaltNormal,
    basaltRough,
    basaltAO,
    sandAlbedo,
    sandNormal,
    sandRough,
    tileAlbedo,
    tileNormal,
    tileRough,
    glassAlbedo,
  ] = useTexture([
    '/textures/university/univ_basalt_albedo.png',
    '/textures/university/univ_basalt_normal.png',
    '/textures/university/univ_basalt_roughness.png',
    '/textures/university/univ_basalt_ao.png',
    '/textures/university/univ_sandstone_albedo.png',
    '/textures/university/univ_sandstone_normal.png',
    '/textures/university/univ_sandstone_roughness.png',
    '/textures/university/univ_mangalore_albedo.png',
    '/textures/university/univ_mangalore_normal.png',
    '/textures/university/univ_mangalore_roughness.png',
    '/textures/university/univ_glass_albedo.png',
  ]);

  useMemo(() => {
    [basaltAlbedo, sandAlbedo, tileAlbedo, glassAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [basaltNormal, basaltRough, basaltAO, sandNormal, sandRough, tileNormal, tileRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [
    basaltAlbedo,
    basaltNormal,
    basaltRough,
    basaltAO,
    sandAlbedo,
    sandNormal,
    sandRough,
    tileAlbedo,
    tileNormal,
    tileRough,
    glassAlbedo,
  ]);

  const geos = useMemo(() => {
    // Steep pitched Mangalore clay-tile roof
    const rShape = new THREE.Shape();
    rShape.moveTo(-3.3, 0);
    rShape.lineTo(0, 2.35);
    rShape.lineTo(3.3, 0);
    rShape.closePath();
    const roofGeo = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(rShape, { depth: 9.8, bevelEnabled: false }),
      0.42
    );
    roofGeo.translate(0, 0, -4.9);
    roofGeo.rotateY(Math.PI / 2);

    // Central Gothic entrance gable
    const gShape = new THREE.Shape();
    gShape.moveTo(-1.45, 0);
    gShape.lineTo(0, 1.95);
    gShape.lineTo(1.45, 0);
    gShape.closePath();
    const gableGeo = unwrapBoxUVs(
      new THREE.ExtrudeGeometry(gShape, { depth: 0.45, bevelEnabled: false }),
      0.35
    );
    gableGeo.translate(0, 0, -0.225);

    // Beveled Gothic Pointed Arch Surround for Arcade, Windows & Portico
    const aShape = new THREE.Shape();
    aShape.moveTo(-0.58, -0.92);
    aShape.lineTo(-0.58, 0.3);
    aShape.quadraticCurveTo(-0.54, 0.82, 0, 1.1);
    aShape.quadraticCurveTo(0.54, 0.82, 0.58, 0.3);
    aShape.lineTo(0.58, -0.92);
    aShape.lineTo(0.42, -0.92);
    aShape.lineTo(0.42, 0.28);
    aShape.quadraticCurveTo(0.38, 0.68, 0, 0.9);
    aShape.quadraticCurveTo(-0.38, 0.68, -0.42, 0.28);
    aShape.lineTo(-0.42, -0.92);
    aShape.closePath();
    const univArchGeo = new THREE.ExtrudeGeometry(aShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    univArchGeo.translate(0, 0, -0.08);

    return {
      roofGeo,
      gableGeo,
      univArchGeo,
      roofRidgeGeo: new THREE.BoxGeometry(0.055, 0.06, 3.95),
      corbelGeo: new THREE.BoxGeometry(0.08, 0.14, 0.18),
      hallBody: unwrapBoxUVs(new THREE.BoxGeometry(9.6, 5.8, 6.2), 0.32),
      plinth: unwrapBoxUVs(new THREE.BoxGeometry(10.2, 0.5, 6.8), 0.32),
      portico: unwrapBoxUVs(new THREE.BoxGeometry(2.8, 6.0, 1.1), 0.32),
    };
  }, []);

  const uRidgeRef = useRef();
  const uCorbelRef = useRef();
  const { uRidgeMats, uCorbelMats } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const rMats = [];
    const cMats = [];

    for (let x = -4.6; x <= 4.6; x += 0.42) {
      dummy.position.set(x, 7.75, 1.68);
      dummy.rotation.set(0.61, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());

      dummy.position.set(x, 7.75, -1.68);
      dummy.rotation.set(-0.61, 0, 0);
      dummy.updateMatrix();
      rMats.push(dummy.matrix.clone());
    }

    [-3.18, 3.18].forEach((cz) => {
      for (let x = -4.4; x <= 4.4; x += 0.44) {
        dummy.position.set(x, 6.24, cz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cMats.push(dummy.matrix.clone());
      }
    });

    return { uRidgeMats: rMats, uCorbelMats: cMats };
  }, []);

  useLayoutEffect(() => {
    if (uRidgeRef.current) {
      uRidgeMats.forEach((m, i) => uRidgeRef.current.setMatrixAt(i, m));
      uRidgeRef.current.instanceMatrix.needsUpdate = true;
    }
    if (uCorbelRef.current) {
      uCorbelMats.forEach((m, i) => uCorbelRef.current.setMatrixAt(i, m));
      uCorbelRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [uRidgeMats, uCorbelMats]);

  const basaltMat = {
    color: '#c4bdb0',
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: basaltRough,
    aoMap: basaltAO,
    aoMapIntensity: 0.65,
    roughness: 0.92,
  };
  const sandstoneMat = {
    color: '#e6d4b5',
    map: sandAlbedo,
    normalMap: sandNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: sandRough,
    roughness: 0.86,
  };
  const tileMat = {
    color: '#c96247',
    map: tileAlbedo,
    normalMap: tileNormal,
    normalScale: [0.9, 0.9],
    roughnessMap: tileRough,
    roughness: 0.86,
  };
  const glassMat = {
    map: glassAlbedo,
    roughness: 0.14,
    metalness: 0.55,
    emissive: '#ffd591',
    emissiveIntensity: isNight ? 0.6 : 0.04,
  };

  return (
    <group name="MumbaiUniversity_FortCampus">
      {/* Campus Lawn, Heritage Stone Pathway & Low Basalt Boundary Curb */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[11.2, 0.12, 8.2]} />
        <meshStandardMaterial color="#3b6b34" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.13, 3.6]} receiveShadow>
        <boxGeometry args={[2.6, 0.04, 1.6]} />
        <meshStandardMaterial color="#c4b299" roughness={0.88} />
      </mesh>
      {/* Courtyard Hedges & Heritage Entrance Lamp Posts */}
      {[-3.25, 3.25].map((hx, hIdx) => (
        <mesh key={`uhedge_${hIdx}`} position={[hx, 0.34, 3.72]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.36, 0.48]} />
          <meshStandardMaterial color="#2f5e24" roughness={0.92} />
        </mesh>
      ))}
      {[-1.55, 1.55].map((lx, lIdx) => (
        <group key={`ulamp_${lIdx}`} position={[lx, 0.14, 3.9]}>
          <mesh position={[0, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.075, 1.5, 8]} />
            <meshStandardMaterial color="#1f2937" metalness={0.78} roughness={0.38} />
          </mesh>
          <mesh position={[0, 1.58, 0]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial
              color="#fff7e0"
              emissive="#fde68a"
              emissiveIntensity={isNight ? 1.4 : 0.25}
            />
          </mesh>
        </group>
      ))}
      {[-4.05, 4.05].map((bz, i) => (
        <mesh key={`bc_${i}`} position={[0, 0.18, bz]} castShadow>
          <boxGeometry args={[11.2, 0.24, 0.22]} />
          <meshStandardMaterial {...basaltMat} />
        </mesh>
      ))}

      {/* Basalt Plinth & Main Victorian Gothic Heritage Hall */}
      <mesh geometry={geos.plinth} position={[0, 0.35, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...basaltMat} />
      </mesh>
      <mesh geometry={geos.hallBody} position={[0, 3.5, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...basaltMat} />
      </mesh>

      {/* Sandstone Corner Quoins & Corbelled Arcade Cornice */}
      {[-4.75, 4.75].map((qx) =>
        [-3.05, 3.05].map((qz) => (
          <mesh key={`q_${qx}_${qz}`} position={[qx, 3.5, qz]} castShadow>
            <boxGeometry args={[0.35, 5.8, 0.35]} />
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
        ))
      )}
      <mesh position={[0, 6.45, 0]} castShadow>
        <boxGeometry args={[10.0, 0.28, 6.6]} />
        <meshStandardMaterial {...sandstoneMat} />
      </mesh>
      {/* Mid-Floor Horizontal Sandstone String Course wrapping all 4 sides */}
      <mesh position={[0, 3.25, 0]} castShadow>
        <boxGeometry args={[9.86, 0.18, 6.46]} />
        <meshStandardMaterial {...sandstoneMat} />
      </mesh>

      {/* Instanced 3D Mangalore Roof Tile Ridges & Cornice Corbel Brackets */}
      <instancedMesh ref={uRidgeRef} args={[geos.roofRidgeGeo, null, uRidgeMats.length]} castShadow>
        <meshStandardMaterial color="#8f3825" roughness={0.65} />
      </instancedMesh>
      <instancedMesh ref={uCorbelRef} args={[geos.corbelGeo, null, uCorbelMats.length]} castShadow>
        <meshStandardMaterial {...sandstoneMat} />
      </instancedMesh>

      {/* Side End-Wall Upper & Ground Arched Windows + Sandstone Gable Rose Vents (x = ±4.82) */}
      {[-4.82, 4.82].map((sx, sIdx) => (
        <group key={`uside_${sIdx}`} position={[sx, 0.6, 0]} rotation={[0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          {[-1.5, 0, 1.5].map((wz, wIdx) => (
            <React.Fragment key={`usw_${wIdx}`}>
              {/* Ground Floor Arched Window */}
              <group position={[wz, 1.1, 0]}>
                <mesh>
                  <boxGeometry args={[0.82, 1.55, 0.08]} />
                  <meshStandardMaterial color="#181512" roughness={0.9} />
                </mesh>
                <mesh geometry={geos.univArchGeo} position={[0, 0.06, 0.04]} scale={[0.86, 0.88, 0.7]}>
                  <meshStandardMaterial {...sandstoneMat} />
                </mesh>
              </group>
              {/* Upper Floor Arched Leaded Window */}
              <group position={[wz, 3.65, 0]}>
                <mesh>
                  <boxGeometry args={[0.88, 1.55, 0.08]} />
                  <meshPhysicalMaterial {...glassMat} />
                </mesh>
                <mesh geometry={geos.univArchGeo} position={[0, 0.06, 0.04]} scale={[0.92, 0.92, 0.7]}>
                  <meshStandardMaterial {...sandstoneMat} />
                </mesh>
                <mesh position={[0, 0, 0.06]}>
                  <boxGeometry args={[0.04, 1.5, 0.035]} />
                  <meshStandardMaterial {...sandstoneMat} />
                </mesh>
              </group>
            </React.Fragment>
          ))}
          {/* Side Roof Triangular Sandstone Bargeboards & Circular Rose Vent */}
          <mesh position={[-1.62, 7.12, 0.08]} rotation={[0, 0, 0.61]}>
            <boxGeometry args={[3.95, 0.14, 0.16]} />
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          <mesh position={[1.62, 7.12, 0.08]} rotation={[0, 0, -0.61]}>
            <boxGeometry args={[3.95, 0.14, 0.16]} />
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          <group position={[0, 6.85, 0.08]}>
            <mesh>
              <torusGeometry args={[0.45, 0.07, 8, 20]} />
              <meshStandardMaterial {...sandstoneMat} />
            </mesh>
            <mesh>
              <circleGeometry args={[0.41, 20]} />
              <meshStandardMaterial color="#181512" roughness={0.9} />
            </mesh>
            {[0, 1, 2, 3].map((sp) => (
              <mesh key={`srsp_${sp}`} position={[0, 0, 0.02]} rotation={[0, 0, (sp * Math.PI) / 4]}>
                <boxGeometry args={[0.04, 0.82, 0.03]} />
                <meshStandardMaterial {...sandstoneMat} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Front & Rear Pointed Gothic Arches, Triple-Lancet Leaded Windows & Quatrefoils */}
      {[-3.12, 3.12].map((fz, fIdx) => (
        <group key={`uf_${fIdx}`} position={[0, 0.6, fz]} rotation={[0, fz > 0 ? 0 : Math.PI, 0]}>
          {[-3.3, -1.65, 1.65, 3.3].map((wx, wIdx) => (
            <group key={`bay_${wIdx}`} position={[wx, 0, 0]}>
              {/* Ground Floor Pointed Gothic Arcade (beveled arch) */}
              <mesh position={[0, 1.1, 0]}>
                <boxGeometry args={[1.05, 1.75, 0.14]} />
                <meshStandardMaterial color="#181512" roughness={0.9} />
              </mesh>
              <mesh geometry={geos.univArchGeo} position={[0, 1.12, 0.05]} scale={[1.02, 0.98, 0.9]}>
                <meshStandardMaterial {...sandstoneMat} />
              </mesh>
              {/* Sandstone Columns Flanking Arcade */}
              {[-0.58, 0.58].map((cx, cIdx) => (
                <mesh key={`col_${cIdx}`} position={[cx, 1.1, 0.08]} castShadow>
                  <cylinderGeometry args={[0.08, 0.1, 1.8, 10]} />
                  <meshStandardMaterial {...sandstoneMat} />
                </mesh>
              ))}
              {/* Upper Floor Recessed Leaded Glass Window + Beveled Gothic Arch & Mullions */}
              <mesh position={[0, 3.65, 0.04]}>
                <boxGeometry args={[0.92, 1.6, 0.08]} />
                <meshPhysicalMaterial {...glassMat} />
              </mesh>
              <mesh geometry={geos.univArchGeo} position={[0, 3.68, 0.06]} scale={[0.98, 0.96, 0.9]}>
                <meshStandardMaterial {...sandstoneMat} />
              </mesh>
              <mesh position={[0, 3.65, 0.09]}>
                <boxGeometry args={[0.042, 1.56, 0.035]} />
                <meshStandardMaterial {...sandstoneMat} />
              </mesh>
              <mesh position={[0, 3.9, 0.09]}>
                <boxGeometry args={[0.88, 0.042, 0.035]} />
                <meshStandardMaterial {...sandstoneMat} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Projecting Central Entrance Portico, Steep Gable + Bargeboards & Stained-Glass Rose Window */}
      <group position={[0, 0.6, 3.25]}>
        <mesh geometry={geos.portico} position={[0, 2.9, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...basaltMat} />
        </mesh>
        <mesh position={[0, 1.25, 0.56]}>
          <boxGeometry args={[1.45, 2.1, 0.12]} />
          <meshStandardMaterial color="#181512" roughness={0.9} />
        </mesh>
        <mesh geometry={geos.univArchGeo} position={[0, 1.32, 0.59]} scale={[1.38, 1.18, 1.0]}>
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh position={[0, 3.85, 0.56]}>
          <boxGeometry args={[1.55, 1.8, 0.12]} />
          <meshPhysicalMaterial {...glassMat} />
        </mesh>
        <mesh geometry={geos.univArchGeo} position={[0, 3.92, 0.59]} scale={[1.48, 1.08, 1.0]}>
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh position={[0, 3.85, 0.63]}>
          <boxGeometry args={[0.048, 1.78, 0.04]} />
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh geometry={geos.gableGeo} position={[0, 5.8, 0.35]} castShadow>
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh position={[-0.72, 6.76, 0.58]} rotation={[0, 0, 0.92]}>
          <boxGeometry args={[2.35, 0.14, 0.16]} />
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <mesh position={[0.72, 6.76, 0.58]} rotation={[0, 0, -0.92]}>
          <boxGeometry args={[2.35, 0.14, 0.16]} />
          <meshStandardMaterial {...sandstoneMat} />
        </mesh>
        <group position={[0, 6.52, 0.6]}>
          <mesh>
            <torusGeometry args={[0.42, 0.065, 8, 24]} />
            <meshStandardMaterial {...sandstoneMat} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.38, 24]} />
            <meshStandardMaterial
              color="#1e3a5f"
              roughness={0.22}
              metalness={0.55}
              emissive="#fbbf24"
              emissiveIntensity={isNight ? 0.55 : 0.05}
            />
          </mesh>
          {[0, 1, 2, 3].map((sp) => (
            <mesh key={`ursp_${sp}`} position={[0, 0, 0.02]} rotation={[0, 0, (sp * Math.PI) / 4]}>
              <boxGeometry args={[0.04, 0.76, 0.03]} />
              <meshStandardMaterial {...sandstoneMat} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Steep Mangalore Clay-Tile Roof + Sandstone Ridge + 4 Corner Gothic Pinnacles */}
      <mesh geometry={geos.roofGeo} position={[0, 6.55, 0]} castShadow>
        <meshStandardMaterial {...tileMat} />
      </mesh>
      <mesh position={[0, 8.95, 0]}>
        <boxGeometry args={[9.9, 0.18, 0.22]} />
        <meshStandardMaterial {...sandstoneMat} />
      </mesh>
      {[-4.75, 4.75].map((px) =>
        [-3.05, 3.05].map((pz) => (
          <group key={`upin_${px}_${pz}`} position={[px, 6.6, pz]}>
            <mesh position={[0, 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.2, 1.0, 6]} />
              <meshStandardMaterial {...sandstoneMat} />
            </mesh>
            <mesh position={[0, 1.35, 0]} castShadow>
              <coneGeometry args={[0.2, 0.75, 6]} />
              <meshStandardMaterial {...sandstoneMat} />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}

function MarineDriveCluster({ isNight }) {
  const [plasterAlbedo, plasterNormal, plasterRough] = useTexture([
    '/textures/highrise/artdeco_plaster_albedo.png',
    '/textures/highrise/artdeco_plaster_normal.png',
    '/textures/highrise/artdeco_plaster_roughness.png',
  ]);

  useMemo(() => {
    plasterAlbedo.colorSpace = THREE.SRGBColorSpace;
    plasterAlbedo.wrapS = plasterAlbedo.wrapT = THREE.RepeatWrapping;
    plasterAlbedo.anisotropy = 8;
    [plasterNormal, plasterRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [plasterAlbedo, plasterNormal, plasterRough]);

  const geos = useMemo(() => {
    const makeRoundedBox = (w, d, r, h) => {
      const s = new THREE.Shape();
      const hw = w / 2, hd = d / 2;
      s.moveTo(-hw + r, -hd);
      s.lineTo(hw - r, -hd);
      s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r);
      s.quadraticCurveTo(hw, hd, hw - r, hd);
      s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r);
      s.lineTo(-hw, -hd + r);
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 });
      g.rotateX(-Math.PI / 2);
      return unwrapBoxUVs(g, 0.35);
    };
    return {
      bodyLow: makeRoundedBox(4.7, 5.5, 0.85, 7.6),
      bodyTall: makeRoundedBox(4.7, 5.5, 0.85, 10.4),
      balconyRing: makeRoundedBox(5.1, 5.9, 0.95, 0.16),
      roofCap: makeRoundedBox(4.45, 5.25, 0.78, 0.08),
      greenBand: makeRoundedBox(4.82, 5.62, 0.88, 0.24),
    };
  }, []);

  const palettes = [
    { plaster: '#f0e6d2', band: '#35634d' }, // Sage Green Art Deco
    { plaster: '#eeddcc', band: '#285966' }, // Heritage Teal Art Deco
    { plaster: '#f2ead7', band: '#8f4a3b' }, // Terracotta-Coral Art Deco
  ];

  const glassMat = {
    color: '#1b2638',
    roughness: 0.09,
    metalness: 0.45,
    clearcoat: 1.0,
    emissive: '#ffdca8',
    emissiveIntensity: isNight ? 0.62 : 0.04,
  };
  const railMat = { color: '#94a3b8', metalness: 0.78, roughness: 0.32 };

  return (
    <group name="MarineDriveArtDeco">
      {[-6.5, 0, 6.5].map((zOff, i) => {
        const isTall = i % 2 === 1;
        const h = isTall ? 10.4 : 7.6;
        const floors = isTall ? 4 : 3;
        const pal = palettes[i % palettes.length];
        const plasterMat = {
          color: pal.plaster,
          map: plasterAlbedo,
          normalMap: plasterNormal,
          normalScale: [0.42, 0.42],
          roughnessMap: plasterRough,
          roughness: 0.88,
        };
        const bandMat = { color: pal.band, roughness: 0.66, metalness: 0.06 };

        return (
          <group key={i} position={[10.2, 0, zOff]} name={`ArtDecoBuilding_${i}`}>
            {/* Rounded Cream/Pastel Plaster Art Deco Shell */}
            <mesh geometry={isTall ? geos.bodyTall : geos.bodyLow} castShadow receiveShadow>
              <meshStandardMaterial {...plasterMat} />
            </mesh>

            {/* Ground-Floor Art Deco Cantilevered Entrance Canopy, Lobby Glass & Planters (Sea-Facing -X) */}
            <group position={[-2.42, 0.0, 0]}>
              <mesh position={[0, 0.56, 0]}>
                <boxGeometry args={[0.14, 1.12, 2.2]} />
                <meshPhysicalMaterial {...glassMat} emissiveIntensity={isNight ? 0.95 : 0.08} />
              </mesh>
              <mesh position={[-0.45, 1.18, 0]} castShadow>
                <boxGeometry args={[0.92, 0.14, 2.85]} />
                <meshStandardMaterial {...bandMat} />
              </mesh>
              {[-1.35, 1.35].map((pz, pIdx) => (
                <group key={`gp_${pIdx}`} position={[-0.42, 0.22, pz]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.42, 0.36, 0.42]} />
                    <meshStandardMaterial color="#8f867a" roughness={0.88} />
                  </mesh>
                  <mesh position={[0, 0.28, 0]}>
                    <dodecahedronGeometry args={[0.24, 1]} />
                    <meshStandardMaterial color="#2f6629" roughness={0.9} />
                  </mesh>
                </group>
              ))}
            </group>

            {/* Horizontal Art Deco Bands, Curved Balconies, Framed Windows & Railings on ALL 4 Sides */}
            {Array.from({ length: floors }).map((_, f) => {
              const fy = 1.6 + f * 2.2;
              return (
                <group key={`fl_${f}`} position={[0, fy, 0]}>
                  <mesh geometry={geos.greenBand} position={[0, 0.95, 0]}>
                    <meshStandardMaterial {...bandMat} />
                  </mesh>
                  <mesh geometry={geos.balconyRing} position={[0, -0.45, 0]} castShadow>
                    <meshStandardMaterial {...plasterMat} />
                  </mesh>
                  {/* Sea-Facing & East Windows (±X) with Multi-Pane Mullions, Dual-Rail Balconies & AC Units */}
                  {[-2.38, 2.38].map((wx, wIdx) => (
                    <React.Fragment key={`wx_${wIdx}`}>
                      <mesh position={[wx, 0.22, 0]}>
                        <boxGeometry args={[0.08, 0.94, 3.35]} />
                        <meshPhysicalMaterial {...glassMat} />
                      </mesh>
                      {[-1.1, 0, 1.1].map((mz, mIdx) => (
                        <mesh key={`xm_${mIdx}`} position={[wx * 1.015, 0.22, mz]}>
                          <boxGeometry args={[0.05, 0.96, 0.06]} />
                          <meshStandardMaterial color="#f5efe6" roughness={0.65} />
                        </mesh>
                      ))}
                      {/* Iconic Art Deco Horizontal 2-Rail Balcony */}
                      {[-0.12, 0.08].map((ry, rIdx) => (
                        <mesh key={`xrr_${rIdx}`} position={[wx * 1.075, ry, 0]}>
                          <boxGeometry args={[0.04, 0.04, 3.6]} />
                          <meshStandardMaterial {...railMat} />
                        </mesh>
                      ))}
                      {[-1.6, -0.8, 0, 0.8, 1.6].map((rz, rIdx) => (
                        <mesh key={`xrp_${rIdx}`} position={[wx * 1.075, -0.1, rz]}>
                          <boxGeometry args={[0.04, 0.42, 0.04]} />
                          <meshStandardMaterial {...railMat} />
                        </mesh>
                      ))}
                      {/* External AC Condenser Unit */}
                      <mesh position={[wx * 1.04, -0.12, 1.38]} castShadow>
                        <boxGeometry args={[0.26, 0.24, 0.34]} />
                        <meshStandardMaterial color="#cbd5e1" roughness={0.58} />
                      </mesh>
                    </React.Fragment>
                  ))}
                  {/* Side Facade Windows (±Z) with Mullions & Art Deco Eyebrow Sills */}
                  {[-2.78, 2.78].map((wz, wIdx) => (
                    <React.Fragment key={`wz_${wIdx}`}>
                      <mesh position={[0, 0.22, wz]}>
                        <boxGeometry args={[2.55, 0.9, 0.08]} />
                        <meshPhysicalMaterial {...glassMat} />
                      </mesh>
                      {[-0.85, 0, 0.85].map((mx, mIdx) => (
                        <mesh key={`zm_${mIdx}`} position={[mx, 0.22, wz * 1.015]}>
                          <boxGeometry args={[0.06, 0.92, 0.05]} />
                          <meshStandardMaterial color="#f5efe6" roughness={0.65} />
                        </mesh>
                      ))}
                      {[-0.12, 0.08].map((ry, rIdx) => (
                        <mesh key={`zrr_${rIdx}`} position={[0, ry, wz * 1.06]}>
                          <boxGeometry args={[2.75, 0.04, 0.04]} />
                          <meshStandardMaterial {...railMat} />
                        </mesh>
                      ))}
                    </React.Fragment>
                  ))}
                </group>
              );
            })}

            {/* Rooftop Parapet, Recessed Slab, Art Deco Stairwell Tower, Porthole & Elevated Sintex Tank */}
            <mesh geometry={geos.balconyRing} position={[0, h, 0]}>
              <meshStandardMaterial {...plasterMat} />
            </mesh>
            <mesh geometry={geos.roofCap} position={[0, h + 0.14, 0]} receiveShadow>
              <meshStandardMaterial color="#7d776e" roughness={0.94} />
            </mesh>
            {/* Stepped Art Deco Stairwell Tower + Band + Circular Porthole Vent */}
            <mesh position={[-0.2, h + 0.62, 0.2]} castShadow>
              <boxGeometry args={[2.05, 0.96, 2.35]} />
              <meshStandardMaterial {...plasterMat} />
            </mesh>
            <mesh position={[-0.2, h + 1.12, 0.2]}>
              <boxGeometry args={[2.18, 0.14, 2.48]} />
              <meshStandardMaterial {...bandMat} />
            </mesh>
            <mesh position={[-1.24, h + 0.68, 0.2]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.22, 0.04, 8, 16]} />
              <meshStandardMaterial color="#f5efe6" roughness={0.6} />
            </mesh>
            {/* Elevated Dark Sintex Overhead Water Tank on 4 Legs */}
            <group position={[1.15, h + 0.18, -1.15]}>
              {[-0.24, 0.24].map((lx) =>
                [-0.24, 0.24].map((lz) => (
                  <mesh key={`tl_${lx}_${lz}`} position={[lx, 0.18, lz]}>
                    <boxGeometry args={[0.07, 0.36, 0.07]} />
                    <meshStandardMaterial color="#94a3b8" roughness={0.6} />
                  </mesh>
                ))
              )}
              <mesh position={[0, 0.72, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.38, 0.74, 14]} />
                <meshStandardMaterial color="#1e293b" roughness={0.48} />
              </mesh>
            </group>
            {/* Rooftop Planter Box */}
            <group position={[-1.35, h + 0.28, -1.45]}>
              <mesh castShadow>
                <boxGeometry args={[0.9, 0.22, 0.52]} />
                <meshStandardMaterial color="#9a8f80" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.22, 0]}>
                <boxGeometry args={[0.76, 0.2, 0.38]} />
                <meshStandardMaterial color="#2f6629" roughness={0.92} />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}

function WorliSeaFaceCluster({ isNight }) {
  const [
    plasterAlbedo,
    plasterNormal,
    plasterRough,
    stoneAlbedo,
    stoneNormal,
    stoneRough,
  ] = useTexture([
    '/textures/highrise/artdeco_plaster_albedo.png',
    '/textures/highrise/artdeco_plaster_normal.png',
    '/textures/highrise/artdeco_plaster_roughness.png',
    '/textures/highrise/dark_stone_albedo.png',
    '/textures/highrise/dark_stone_normal.png',
    '/textures/highrise/dark_stone_roughness.png',
  ]);

  useMemo(() => {
    [plasterAlbedo, stoneAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
    [plasterNormal, plasterRough, stoneNormal, stoneRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    });
  }, [plasterAlbedo, plasterNormal, plasterRough, stoneAlbedo, stoneNormal, stoneRough]);

  const geos = useMemo(
    () => ({
      glassTower: unwrapBoxUVs(new THREE.BoxGeometry(4.3, 16, 4.3), 0.35),
      resTower: unwrapBoxUVs(new THREE.BoxGeometry(4.4, 12, 4.4), 0.35),
      commTower: unwrapBoxUVs(new THREE.BoxGeometry(4.4, 10, 4.4), 0.35),
    }),
    []
  );

  const creamMat = {
    color: '#ebe0cc',
    map: plasterAlbedo,
    normalMap: plasterNormal,
    roughnessMap: plasterRough,
    roughness: 0.88,
  };
  const darkStoneMat = {
    color: '#8e949c',
    map: stoneAlbedo,
    normalMap: stoneNormal,
    roughnessMap: stoneRough,
    roughness: 0.72,
  };
  const glassCurtainMat = {
    color: '#2c5878',
    roughness: 0.06,
    metalness: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.96,
    emissive: '#ffdca8',
    emissiveIntensity: isNight ? 0.55 : 0.04,
  };

  return (
    <group name="WorliHighRises">
      {/* Shared Granite Podium Plaza & Coastal Hedges grounding all 3 towers */}
      <mesh position={[6.15, 0.08, 1.75]} receiveShadow>
        <boxGeometry args={[19.2, 0.16, 6.4]} />
        <meshStandardMaterial color="#a8a095" roughness={0.88} />
      </mesh>
      {[-0.2, 6.2, 12.5].map((hx, hIdx) => (
        <mesh key={`whedge_${hIdx}`} position={[hx, 0.28, 4.6]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.26, 0.42]} />
          <meshStandardMaterial color="#2f5e24" roughness={0.92} />
        </mesh>
      ))}

      {/* Building 1: Contemporary Glass Tower (solid flat ground) */}
      <group position={[6.2, 0, 1.6]} name="ContemporaryGlassTower">
        <mesh geometry={geos.glassTower} position={[0, 8, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial {...glassCurtainMat} />
        </mesh>
        {/* Vertical Aluminium Mullion Fins & Horizontal Spandrels */}
        {[-1.5, -0.5, 0.5, 1.5].map((off, i) => (
          <React.Fragment key={`gm_${i}`}>
            <mesh position={[off, 8, 0]}>
              <boxGeometry args={[0.1, 16.05, 4.42]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 8, off]}>
              <boxGeometry args={[4.42, 16.05, 0.1]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
            </mesh>
          </React.Fragment>
        ))}
        {/* Dense Floor-by-Floor Horizontal Spandrel Mullions */}
        {Array.from({ length: 10 }).map((_, fIdx) => (
          <mesh key={`gf_${fIdx}`} position={[0, 1.5 + fIdx * 1.45, 0]}>
            <boxGeometry args={[4.44, 0.12, 4.44]} />
            <meshStandardMaterial color="#3b4c5e" metalness={0.72} roughness={0.32} />
          </mesh>
        ))}
        {/* Ground-Floor Lobby Canopy */}
        <mesh position={[0, 1.3, 2.55]} castShadow>
          <boxGeometry args={[3.4, 0.14, 0.85]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.28} />
        </mesh>
        {/* Stepped Rooftop Crown, Recessed Slab, Dual-Fan HVAC & Aviation Beacons */}
        <mesh position={[0, 16.25, 0]} castShadow>
          <boxGeometry args={[4.52, 0.52, 4.52]} />
          <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.35} />
        </mesh>
        <mesh position={[0, 16.54, 0]} receiveShadow>
          <boxGeometry args={[4.15, 0.06, 4.15]} />
          <meshStandardMaterial color="#334155" roughness={0.85} />
        </mesh>
        <group position={[0.75, 16.9, -0.75]}>
          <mesh castShadow>
            <boxGeometry args={[1.55, 0.72, 1.55]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.45} />
          </mesh>
          {[-0.38, 0.38].map((fx, fIdx) => (
            <mesh key={`ghf_${fIdx}`} position={[fx, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.26, 0.26, 0.04, 14]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
        </group>
        {[-0.8, 0.8].map((ax, i) => (
          <group key={i} position={[ax, 17.8, 0.8]}>
            <mesh>
              <cylinderGeometry args={[0.04, 0.08, 2.5, 6]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.32, 0]}>
              <sphereGeometry args={[0.09, 8, 8]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Building 2: Mumbai Residential Tower (solid flat ground, zero cliff overhang) */}
      <group position={[-0.2, 0, 1.8]} name="MumbaiResidentialTower">
        <mesh geometry={geos.resTower} position={[0, 6, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...creamMat} />
        </mesh>
        {/* Recessed Balconies, Railings, Windows & AC Units on ALL 4 Sides */}
        {[2.2, 4.6, 7.0, 9.4].map((by, i) => (
          <group key={`rb_${i}`} position={[0, by, 0]}>
            <mesh position={[0, -0.45, 0]} castShadow>
              <boxGeometry args={[4.9, 0.16, 4.9]} />
              <meshStandardMaterial {...creamMat} />
            </mesh>
            {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, sIdx) => (
              <group key={`rs_${sIdx}`} rotation={[0, ry, 0]}>
                <mesh position={[0, -0.18, 2.38]}>
                  <boxGeometry args={[3.6, 0.05, 0.05]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.32} />
                </mesh>
                <mesh position={[0, -0.02, 2.38]}>
                  <boxGeometry args={[3.6, 0.05, 0.05]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.32} />
                </mesh>
                {[-1.1, 0, 1.1].map((wx, j) => (
                  <group key={j} position={[wx, 0.25, 2.21]}>
                    <mesh>
                      <boxGeometry args={[0.74, 0.96, 0.06]} />
                      <meshPhysicalMaterial {...glassCurtainMat} />
                    </mesh>
                    <mesh position={[0, 0, 0.04]}>
                      <boxGeometry args={[0.04, 0.96, 0.03]} />
                      <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                    </mesh>
                  </group>
                ))}
                <mesh position={[1.75, 0.05, 2.28]} castShadow>
                  <boxGeometry args={[0.32, 0.24, 0.22]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                </mesh>
              </group>
            ))}
          </group>
        ))}
        {/* Vertical Drainage Pipe */}
        <mesh position={[-2.22, 6, 1.8]}>
          <cylinderGeometry args={[0.06, 0.06, 11.8, 6]} />
          <meshStandardMaterial color="#475569" roughness={0.7} />
        </mesh>
        {/* Rooftop Parapet, Recessed Concrete Slab, Access Room, Elevated Tank & Planters */}
        <mesh position={[0, 12.2, 0]}>
          <boxGeometry args={[4.6, 0.4, 4.6]} />
          <meshStandardMaterial {...creamMat} />
        </mesh>
        <mesh position={[0, 12.42, 0]} receiveShadow>
          <boxGeometry args={[4.15, 0.05, 4.15]} />
          <meshStandardMaterial color="#7d776e" roughness={0.92} />
        </mesh>
        <mesh position={[-0.6, 12.85, -0.6]} castShadow>
          <boxGeometry args={[1.6, 0.9, 1.6]} />
          <meshStandardMaterial {...creamMat} />
        </mesh>
        <group position={[1.05, 12.45, 0.95]}>
          {[-0.24, 0.24].map((lx) =>
            [-0.24, 0.24].map((lz) => (
              <mesh key={`wrtl_${lx}_${lz}`} position={[lx, 0.2, lz]}>
                <boxGeometry args={[0.06, 0.4, 0.06]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
            ))
          )}
          <mesh position={[0, 0.76, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.76, 14]} />
            <meshStandardMaterial color="#1e293b" roughness={0.48} />
          </mesh>
        </group>
        <group position={[-1.1, 12.56, 1.15]}>
          <mesh castShadow>
            <boxGeometry args={[1.1, 0.24, 0.6]} />
            <meshStandardMaterial color="#9a8f80" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.92, 0.2, 0.44]} />
            <meshStandardMaterial color="#2f6629" roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Building 3: Modern Commercial Building (solid flat ground, evenly spaced) */}
      <group position={[12.5, 0, 1.8]} name="ModernCommercialBuilding">
        <mesh geometry={geos.commTower} position={[0, 5, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...darkStoneMat} />
        </mesh>
        {/* Repeating Window Modules & Vertical Architectural Fins */}
        {[2.0, 4.2, 6.4, 8.6].map((cy, i) => (
          <mesh key={`cm_${i}`} position={[0, cy, 0]}>
            <boxGeometry args={[4.46, 0.95, 4.46]} />
            <meshPhysicalMaterial {...glassCurtainMat} />
          </mesh>
        ))}
        {[-1.6, -0.55, 0.55, 1.6].map((fx, i) => (
          <mesh key={`cf_${i}`} position={[fx, 5, 0]} castShadow>
            <boxGeometry args={[0.16, 10.2, 4.64]} />
            <meshStandardMaterial {...darkStoneMat} />
          </mesh>
        ))}
        <mesh position={[0, 10.25, 0]}>
          <boxGeometry args={[4.6, 0.5, 4.6]} />
          <meshStandardMaterial {...darkStoneMat} />
        </mesh>
        <mesh position={[0, 10.52, 0]} receiveShadow>
          <boxGeometry args={[4.1, 0.05, 4.1]} />
          <meshStandardMaterial color="#475569" roughness={0.88} />
        </mesh>
        <group position={[0, 10.88, 0]}>
          <mesh castShadow>
            <boxGeometry args={[2.2, 0.72, 2.2]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.42} />
          </mesh>
          {[-0.52, 0.52].map((fx, fIdx) => (
            <mesh key={`chf_${fIdx}`} position={[fx, 0.39, 0]}>
              <cylinderGeometry args={[0.34, 0.34, 0.04, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
        </group>
      </group>

      {/* North-East Mumbai Skyline Extension (3 distinct towers behind North Cross Road) */}
      <mesh position={[24.7, 0.08, 2.2]} receiveShadow>
        <boxGeometry args={[16.2, 0.16, 4.9]} />
        <meshStandardMaterial color="#a8a095" roughness={0.88} />
      </mesh>
      {[18.8, 24.8, 30.6].map((hx, hIdx) => (
        <React.Fragment key={`neh_${hIdx}`}>
          <mesh position={[hx, 0.28, 4.4]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 0.26, 0.36]} />
            <meshStandardMaterial color="#2f5e24" roughness={0.92} />
          </mesh>
          <mesh position={[hx, 0.65, 4.02]}>
            <boxGeometry args={[2.1, 1.1, 0.12]} />
            <meshPhysicalMaterial
              color="#1e293b"
              roughness={0.1}
              metalness={0.4}
              clearcoat={1.0}
              emissive="#ffd591"
              emissiveIntensity={isNight ? 0.95 : 0.12}
            />
          </mesh>
        </React.Fragment>
      ))}

      {/* Tower 4: Imperial-Style Setback Glass Spire (world [4.8, 0, -31.2], tall skyline anchor) */}
      <group position={[18.8, 0, 1.8]} scale={[1, 1.24, 1]} name="MumbaiGlassSpire">
        <mesh position={[0, 7.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 14.0, 4.0]} />
          <meshPhysicalMaterial {...glassCurtainMat} color="#285c80" />
        </mesh>
        <mesh position={[0, 16.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.1, 5.2, 3.0]} />
          <meshPhysicalMaterial {...glassCurtainMat} color="#346f96" />
        </mesh>
        <mesh position={[0, 19.35, 0]} castShadow>
          <boxGeometry args={[3.25, 0.45, 3.15]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 19.6, 0]} receiveShadow>
          <boxGeometry args={[2.85, 0.05, 2.75]} />
          <meshStandardMaterial color="#475569" roughness={0.88} />
        </mesh>
        <group position={[0.45, 19.86, -0.45]}>
          <mesh castShadow>
            <boxGeometry args={[1.15, 0.48, 1.15]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.42} />
          </mesh>
          {[-0.28, 0.28].map((fx, fIdx) => (
            <mesh key={`t4f_${fIdx}`} position={[fx, 0.26, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.04, 14]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
        </group>
        {/* Vertical Aluminium Curtain-Wall Mullions on Lower & Upper Tiers */}
        {[-1.5, -0.5, 0.5, 1.5].map((mx, mIdx) => (
          <React.Fragment key={`imv_${mIdx}`}>
            <mesh position={[mx, 7.0, 0]}>
              <boxGeometry args={[0.08, 14.05, 4.08]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 7.0, mx * 0.95]}>
              <boxGeometry args={[4.28, 14.05, 0.08]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
            </mesh>
          </React.Fragment>
        ))}
        {[-0.95, 0, 0.95].map((mx, mIdx) => (
          <React.Fragment key={`imvu_${mIdx}`}>
            <mesh position={[mx, 16.5, 0]}>
              <boxGeometry args={[0.07, 5.25, 3.08]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.28} />
            </mesh>
            <mesh position={[0, 16.5, mx * 0.95]}>
              <boxGeometry args={[3.18, 5.25, 0.07]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.28} />
            </mesh>
          </React.Fragment>
        ))}
        {Array.from({ length: 12 }).map((_, fIdx) => (
          <mesh key={`imf_${fIdx}`} position={[0, 1.4 + fIdx * 1.48, 0]}>
            <boxGeometry args={fIdx < 9 ? [4.32, 0.1, 4.12] : [3.22, 0.1, 3.12]} />
            <meshStandardMaterial color="#64748b" metalness={0.72} roughness={0.32} />
          </mesh>
        ))}
        {/* Ground Lobby Canopy */}
        <mesh position={[0, 1.25, 2.35]} castShadow>
          <boxGeometry args={[3.2, 0.12, 0.72]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.28} />
        </mesh>
        {[-0.65, 0.65].map((sx, sIdx) => (
          <group key={`isp_${sIdx}`} position={[sx, 20.8, 0]}>
            <mesh>
              <cylinderGeometry args={[0.04, 0.08, 2.8, 6]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.45, 0]}>
              <sphereGeometry args={[0.08, 8, 8]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Tower 5: Champagne-Limestone Luxury Residential Tower (world [10.8, 0, -30.8], stepped sky-deck) */}
      <group position={[24.8, 0, 2.2]} scale={[1, 1.18, 1]} name="MumbaiLuxuryHighRise">
        <mesh position={[0, 8.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.8, 16.4, 3.8]} />
          <meshPhysicalMaterial {...glassCurtainMat} color="#264b66" />
        </mesh>
        {/* Vertical Champagne-Stone Corner Piers & Window Mullions */}
        {[-1.85, 1.85].map((cx) =>
          [-1.85, 1.85].map((cz) => (
            <mesh key={`lp_${cx}_${cz}`} position={[cx, 8.2, cz]}>
              <boxGeometry args={[0.24, 16.5, 0.24]} />
              <meshStandardMaterial color="#e8dac2" roughness={0.75} />
            </mesh>
          ))
        )}
        {[-0.65, 0.65].map((mx, mIdx) => (
          <React.Fragment key={`lm_${mIdx}`}>
            <mesh position={[mx, 8.2, 0]}>
              <boxGeometry args={[0.07, 16.4, 3.88]} />
              <meshStandardMaterial color="#d4c4a8" roughness={0.72} />
            </mesh>
            <mesh position={[0, 8.2, mx]}>
              <boxGeometry args={[3.88, 16.4, 0.07]} />
              <meshStandardMaterial color="#d4c4a8" roughness={0.72} />
            </mesh>
          </React.Fragment>
        ))}
        {Array.from({ length: 8 }).map((_, fIdx) => (
          <group key={`lfl_${fIdx}`} position={[0, 1.5 + fIdx * 1.9, 0]}>
            <mesh castShadow>
              <boxGeometry args={[4.45, 0.22, 4.45]} />
              <meshStandardMaterial color="#e8dac2" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[4.38, 0.28, 4.38]} />
              <meshPhysicalMaterial
                color="#7dd3fc"
                transparent
                opacity={0.28}
                roughness={0.1}
                clearcoat={1.0}
              />
            </mesh>
          </group>
        ))}
        {/* Rooftop Pergola with Grounded Posts, Cross Beams & Terrace Shrubs */}
        <mesh position={[0, 16.55, 0]} castShadow>
          <boxGeometry args={[4.5, 0.32, 4.5]} />
          <meshStandardMaterial color="#e8dac2" roughness={0.75} />
        </mesh>
        <mesh position={[0, 16.75, 0]}>
          <boxGeometry args={[3.6, 0.08, 3.6]} />
          <meshStandardMaterial color="#3b6b34" roughness={0.92} />
        </mesh>
        {[-1.0, 1.0].map((px) =>
          [-1.2, 1.2].map((pz) => (
            <mesh key={`pp_${px}_${pz}`} position={[px, 17.08, pz]} castShadow>
              <boxGeometry args={[0.12, 0.64, 0.12]} />
              <meshStandardMaterial color="#6b482f" roughness={0.8} />
            </mesh>
          ))
        )}
        {[-1.2, 1.2].map((pz, bIdx) => (
          <mesh key={`pb_${bIdx}`} position={[0, 17.4, pz]}>
            <boxGeometry args={[2.2, 0.1, 0.12]} />
            <meshStandardMaterial color="#6b482f" roughness={0.8} />
          </mesh>
        ))}
        {[-0.9, -0.3, 0.3, 0.9].map((px, pIdx) => (
          <mesh key={`perg_${pIdx}`} position={[px, 17.48, 0]}>
            <boxGeometry args={[0.12, 0.06, 2.75]} />
            <meshStandardMaterial color="#855b3c" roughness={0.75} />
          </mesh>
        ))}
        {[-1.35, 1.35].map((sx, sIdx) => (
          <mesh key={`rtsh_${sIdx}`} position={[sx, 16.92, 1.3]} castShadow>
            <dodecahedronGeometry args={[0.26, 1]} />
            <meshStandardMaterial color="#2f5e24" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Tower 6: Charcoal-Steel Corporate Tower (world [16.6, 0, -30.4], stepping down toward sea) */}
      <group position={[30.6, 0, 2.6]} scale={[1, 1.08, 1]} name="MumbaiCorporateTower">
        <mesh position={[0, 6.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.0, 13.6, 3.8]} />
          <meshPhysicalMaterial {...glassCurtainMat} color="#1e3547" />
        </mesh>
        {[-1.5, -0.5, 0.5, 1.5].map((fx, fIdx) => (
          <mesh key={`mcfin_${fIdx}`} position={[fx, 6.8, 0]}>
            <boxGeometry args={[0.12, 13.7, 3.98]} />
            <meshStandardMaterial color="#475569" metalness={0.78} roughness={0.3} />
          </mesh>
        ))}
        {Array.from({ length: 9 }).map((_, yIdx) => (
          <mesh key={`mcsp_${yIdx}`} position={[0, 1.5 + yIdx * 1.4, 0]}>
            <boxGeometry args={[4.12, 0.14, 3.92]} />
            <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.34} />
          </mesh>
        ))}
        <mesh position={[0, 13.72, 0]}>
          <boxGeometry args={[4.16, 0.18, 3.96]} />
          <meshStandardMaterial
            color="#334155"
            emissive="#bae6fd"
            emissiveIntensity={isNight ? 0.9 : 0.06}
          />
        </mesh>
        <mesh position={[0, 13.84, 0]} receiveShadow>
          <boxGeometry args={[3.72, 0.05, 3.52]} />
          <meshStandardMaterial color="#475569" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.25, 2.25]} castShadow>
          <boxGeometry args={[3.0, 0.12, 0.72]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
        <group position={[0, 14.18, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.95, 0.65, 1.95]} />
            <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} />
          </mesh>
          {[-0.48, 0.48].map((fx, fIdx) => (
            <mesh key={`t6f_${fIdx}`} position={[fx, 0.34, 0]}>
              <cylinderGeometry args={[0.3, 0.3, 0.04, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export default function Landmarks({ selectedId, onSelect, isNight }) {
  const [facadeTex, facadeEmi, sandstoneTex, sandstoneNorm] = useTexture([
    '/textures/buildings/Facade024A_1K-JPG_Color.jpg',
    '/textures/buildings/Facade024A_1K-JPG_Emission.jpg',
    '/textures/concrete/concrete_color.jpg',
    '/textures/concrete/concrete_normal.jpg',
  ]);

  useMemo(() => {
    [facadeTex, facadeEmi, sandstoneTex].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
      t.colorSpace = THREE.SRGBColorSpace;
    });
    sandstoneNorm.wrapS = sandstoneNorm.wrapT = THREE.RepeatWrapping;
    sandstoneNorm.repeat.set(2, 2);
  }, [facadeTex, facadeEmi, sandstoneTex, sandstoneNorm]);

  const renderModel = (id) => {
    switch (id) {
      case 'gateway':
        return <GatewayModel sandstoneTex={sandstoneTex} sandstoneNorm={sandstoneNorm} />;
      case 'taj':
        return (
          <TajPalaceModel
            isNight={isNight}
            facadeTex={facadeTex}
            facadeEmi={facadeEmi}
            sandstoneTex={sandstoneTex}
          />
        );
      case 'csmt':
        return (
          <CSMTModel
            sandstoneTex={sandstoneTex}
            facadeTex={facadeTex}
            facadeEmi={facadeEmi}
            isNight={isNight}
          />
        );
      case 'sealink':
        return <SeaLinkModel isNight={isNight} />;
      case 'rajabai':
        return <RajabaiTowerModel isNight={isNight} sandstoneTex={sandstoneTex} />;
      case 'haji-ali':
        return <HajiAliModel isNight={isNight} />;
      case 'flora':
        return <FloraFountainModel />;
      case 'university':
        return <UniversityModel isNight={isNight} />;
      case 'marine-drive':
        return <MarineDriveCluster facadeTex={facadeTex} facadeEmi={facadeEmi} isNight={isNight} />;
      case 'worli':
        return <WorliSeaFaceCluster isNight={isNight} facadeTex={facadeTex} facadeEmi={facadeEmi} />;
      default:
        return null;
    }
  };

  return (
    <group name="MumbaiLandmarks">
      {LANDMARKS.map((lm) => {
        const isSelected = selectedId === lm.id;
        return (
          <group
            key={lm.id}
            position={lm.position}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(lm);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onSelect(lm);
            }}
          >
            {renderModel(lm.id)}

            {isSelected && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
                <ringGeometry args={[9.4, 10.0, 48]} />
                <meshBasicMaterial color="#e8be6b" transparent opacity={0.85} side={THREE.DoubleSide} />
              </mesh>
            )}

            <Html position={lm.hotspotOffset} center distanceFactor={65} zIndexRange={[10, 0]}>
              <button
                type="button"
                className={`hotspot-pin ${isSelected ? 'selected' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(lm);
                }}
              >
                <span className="hotspot-dot" />
                <span className="hotspot-label">{lm.name}</span>
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
