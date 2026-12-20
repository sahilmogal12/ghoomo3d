import React, { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

function FoliageCluster({ position, scale = 1, leafMat }) {
  return (
    <group position={position} scale={[scale, scale, scale]}>
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((ry, i) => (
        <mesh key={i} rotation={[0.18 * (i - 1), ry, 0]} castShadow receiveShadow>
          <planeGeometry args={[1.45, 1.45]} />
          <meshStandardMaterial {...leafMat} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2.2, 0.4, 0]} castShadow receiveShadow>
        <planeGeometry args={[1.4, 1.4]} />
        <meshStandardMaterial {...leafMat} />
      </mesh>
    </group>
  );
}

function BanyanTree({ position, scale = 1, barkMat, leafMat }) {
  return (
    <group position={position} scale={[scale, scale, scale]} name="BanyanTree">
      {/* Thick Gnarled Trunk + Indian White/Terracotta Painted Base Guard */}
      <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.58, 2.3, 8]} />
        <meshStandardMaterial {...barkMat} />
      </mesh>
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.48, 0.54, 0.42, 8]} />
        <meshStandardMaterial color="#ede8de" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.53, 0.58, 0.28, 8]} />
        <meshStandardMaterial color="#a64b38" roughness={0.85} />
      </mesh>
      {/* Spreading Main Limbs + Hanging Aerial Prop Roots */}
      {[0, 1, 2, 3, 4].map((i) => {
        const ang = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.75, 2.35, 0]} rotation={[0, 0, -0.82]} castShadow>
              <cylinderGeometry args={[0.14, 0.24, 1.85, 6]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            {/* Hanging Aerial Prop Roots */}
            <mesh position={[1.25, 1.35, 0.15]} castShadow>
              <cylinderGeometry args={[0.025, 0.035, 2.5, 5]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            <mesh position={[0.95, 1.25, -0.2]} castShadow>
              <cylinderGeometry args={[0.02, 0.028, 2.3, 5]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            <FoliageCluster position={[1.35, 3.05, 0]} scale={1.15} leafMat={leafMat} />
          </group>
        );
      })}
      <FoliageCluster position={[0, 3.55, 0]} scale={1.35} leafMat={leafMat} />
    </group>
  );
}

function PeepalTree({ position, scale = 1, barkMat, leafMat }) {
  return (
    <group position={position} scale={[scale, scale, scale]} name="PeepalTree">
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.36, 3.0, 7]} />
        <meshStandardMaterial {...barkMat} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const ang = (i / 4) * Math.PI * 2 + 0.3;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.45, 2.9, 0]} rotation={[0, 0, -0.55]} castShadow>
              <cylinderGeometry args={[0.09, 0.15, 1.3, 6]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            <FoliageCluster position={[0.85, 3.55, 0]} scale={0.95} leafMat={leafMat} />
          </group>
        );
      })}
      <FoliageCluster position={[0, 4.15, 0]} scale={1.1} leafMat={leafMat} />
    </group>
  );
}

function NeemTree({ position, scale = 1, barkMat, leafMat }) {
  return (
    <group position={position} scale={[scale, scale, scale]} name="NeemTree">
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.3, 2.9, 7]} />
        <meshStandardMaterial {...barkMat} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const ang = (i / 5) * Math.PI * 2;
        const hOff = (i % 2) * 0.45;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.42, 2.7 + hOff, 0]} rotation={[0, 0, -0.62]} castShadow>
              <cylinderGeometry args={[0.07, 0.12, 1.15, 5]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            <FoliageCluster position={[0.82, 3.2 + hOff, 0]} scale={0.82} leafMat={leafMat} />
          </group>
        );
      })}
      <FoliageCluster position={[0, 3.9, 0]} scale={0.95} leafMat={leafMat} />
    </group>
  );
}

function RainTree({ position, scale = 1, barkMat, leafMat }) {
  return (
    <group position={position} scale={[scale, scale, scale]} name="RainTree">
      <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.4, 2.5, 8]} />
        <meshStandardMaterial {...barkMat} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const ang = (i / 6) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.85, 2.55, 0]} rotation={[0, 0, -0.95]} castShadow>
              <cylinderGeometry args={[0.1, 0.18, 1.9, 6]} />
              <meshStandardMaterial {...barkMat} />
            </mesh>
            <FoliageCluster position={[1.45, 3.15, 0]} scale={1.15} leafMat={leafMat} />
          </group>
        );
      })}
      <FoliageCluster position={[0, 3.45, 0]} scale={1.35} leafMat={leafMat} />
    </group>
  );
}

function CoconutPalmTree({ position, scale = 1, lean = 0.45, rotY = 0, palmBarkMat, frondMat, olderFrondMat }) {
  const crownRef = useRef();

  const { trunkGeo, frondGeo, crownPos } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.25, 1.5, 0),
      new THREE.Vector3(lean * 0.75, 3.1, 0),
      new THREE.Vector3(lean, 4.4, 0),
    ]);
    const trunk = new THREE.TubeGeometry(curve, 14, 0.15, 8, false);
    // Taper trunk smoothly from base to crown
    const pos = trunk.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = Math.max(0, Math.min(1, py / 4.4));
      const cPt = curve.getPointAt(t);
      const taper = 1.35 - t * 0.65;
      pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * taper);
      pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * taper);
    }
    trunk.computeVertexNormals();

    // Arching curved palm frond geometry (bent along length Z)
    const fg = new THREE.PlaneGeometry(0.95, 2.35, 2, 8);
    fg.translate(0, 1.175, 0);
    fg.rotateX(Math.PI / 2);
    const fPos = fg.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const fz = fPos.getZ(i);
      const u = fz / 2.35;
      fPos.setY(i, fPos.getY(i) + Math.sin(u * Math.PI * 0.75) * 0.35 - u * u * 0.78);
    }
    fg.computeVertexNormals();

    return { trunkGeo: trunk, frondGeo: fg, crownPos: [lean, 4.4, 0] };
  }, [lean]);

  useFrame((state) => {
    if (crownRef.current) {
      const t = state.clock.elapsedTime;
      crownRef.current.rotation.z = Math.sin(t * 1.3 + position[0]) * 0.035;
      crownRef.current.rotation.x = Math.cos(t * 1.05 + position[2]) * 0.025;
    }
  });

  return (
    <group position={position} rotation={[0, rotY, 0]} scale={[scale, scale, scale]} name="CoconutPalm">
      <mesh geometry={trunkGeo} castShadow receiveShadow>
        <meshStandardMaterial {...palmBarkMat} />
      </mesh>
      <group position={crownPos} ref={crownRef}>
        {/* Young Green & Mature Brown Coconut Clusters */}
        {[
          [0.14, -0.18, 0.1, '#5c8a2c'],
          [-0.12, -0.22, 0.12, '#659632'],
          [0.06, -0.26, -0.14, '#6e4726'],
          [-0.14, -0.16, -0.08, '#5c8a2c'],
        ].map(([cx, cy, cz, col], i) => (
          <mesh key={`coc_${i}`} position={[cx, cy, cz]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color={col} roughness={0.55} />
          </mesh>
        ))}

        {/* 12 Arching Pinnate Fronds in 2 Radial Tiers */}
        {Array.from({ length: 12 }).map((_, f) => {
          const isLower = f < 6;
          const ang = (f / 6) * Math.PI * 2 + (isLower ? 0 : 0.48);
          return (
            <mesh
              key={`fr_${f}`}
              geometry={frondGeo}
              rotation={[isLower ? 0.25 : -0.18, ang, 0]}
              castShadow
            >
              <meshStandardMaterial {...(isLower ? olderFrondMat : frondMat)} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export default function IndianTrees({ visible = true }) {
  const [
    barkAlbedo,
    barkNormal,
    barkRough,
    leafAlbedo,
    leafNormal,
    palmBarkAlbedo,
    palmBarkNormal,
    palmBarkRough,
    frondAlbedo,
    frondNormal,
  ] = useLoader(THREE.TextureLoader, [
    '/textures/trees/tree_bark_albedo.png',
    '/textures/trees/tree_bark_normal.png',
    '/textures/trees/tree_bark_roughness.png',
    '/textures/trees/tree_leaf_albedo.png',
    '/textures/trees/tree_leaf_normal.png',
    '/textures/trees/palm_bark_albedo.png',
    '/textures/trees/palm_bark_normal.png',
    '/textures/trees/palm_bark_roughness.png',
    '/textures/trees/palm_frond_albedo.png',
    '/textures/trees/palm_frond_normal.png',
  ]);

  useMemo(() => {
    [barkAlbedo, leafAlbedo, palmBarkAlbedo, frondAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
    });
    [barkAlbedo, barkNormal, barkRough, palmBarkAlbedo, palmBarkNormal, palmBarkRough].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [barkNormal, barkRough, leafNormal, palmBarkNormal, palmBarkRough, frondNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
    });
    palmBarkAlbedo.repeat.set(1, 5);
    palmBarkNormal.repeat.set(1, 5);
    palmBarkRough.repeat.set(1, 5);
  }, [barkAlbedo, barkNormal, barkRough, leafAlbedo, leafNormal, palmBarkAlbedo, palmBarkNormal, palmBarkRough, frondAlbedo, frondNormal]);

  const barkMat = { map: barkAlbedo, normalMap: barkNormal, roughnessMap: barkRough, roughness: 0.92 };
  const leafMat = {
    map: leafAlbedo,
    normalMap: leafNormal,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.72,
    emissive: '#1e3a14',
    emissiveIntensity: 0.12,
  };
  const palmBarkMat = { map: palmBarkAlbedo, normalMap: palmBarkNormal, roughnessMap: palmBarkRough, roughness: 0.9 };
  const frondMat = {
    map: frondAlbedo,
    normalMap: frondNormal,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.68,
    emissive: '#223f16',
    emissiveIntensity: 0.12,
  };
  const olderFrondMat = { ...frondMat, color: '#d4cc78' };

  if (!visible) return null;

  const palms = [
    [-29.2, 18, 0.95, 0.55, 0.3],
    [-29.2, 10, 1.05, 0.4, -0.4],
    [-29.2, 2, 0.9, 0.5, 0.6],
    [-29.2, -6, 1.1, 0.35, -0.2],
    [-29.2, -14, 0.98, 0.48, 0.5],
    [-29.2, -22, 1.02, 0.42, -0.5],
    [-4, 29, 0.95, 0.4, 1.1],
    [25, 28, 1.08, 0.45, 2.2],
    [29, 6, 0.92, 0.38, 1.6],
    [30, -14, 1.0, 0.42, 0.8],
  ];

  const urbanTrees = [
    { species: 'banyan', pos: [18, 0, -19], s: 1.05 },
    { species: 'peepal', pos: [-10, 0, -19], s: 1.0 },
    { species: 'rain', pos: [-18, 0, 16], s: 1.1 },
    { species: 'neem', pos: [10, 0, 14], s: 0.95 },
    { species: 'banyan', pos: [15, 0, -8], s: 0.95 },
    { species: 'peepal', pos: [-8, 0, -1], s: 1.05 },
    { species: 'rain', pos: [-20, 0, 27], s: 1.0 },
    { species: 'neem', pos: [4, 0, 35], s: 0.92 },
  ];

  return (
    <group name="MumbaiVegetation">
      {palms.map(([x, z, s, lean, ry], i) => (
        <CoconutPalmTree
          key={`palm_${i}`}
          position={[x, 0, z]}
          scale={s}
          lean={lean}
          rotY={ry}
          palmBarkMat={palmBarkMat}
          frondMat={frondMat}
          olderFrondMat={olderFrondMat}
        />
      ))}
      {urbanTrees.map((t, i) => {
        if (t.species === 'banyan') return <BanyanTree key={`ut_${i}`} position={t.pos} scale={t.s} barkMat={barkMat} leafMat={leafMat} />;
        if (t.species === 'peepal') return <PeepalTree key={`ut_${i}`} position={t.pos} scale={t.s} barkMat={barkMat} leafMat={leafMat} />;
        if (t.species === 'neem') return <NeemTree key={`ut_${i}`} position={t.pos} scale={t.s} barkMat={barkMat} leafMat={leafMat} />;
        return <RainTree key={`ut_${i}`} position={t.pos} scale={t.s} barkMat={barkMat} leafMat={leafMat} />;
      })}
    </group>
  );
}
