import React, { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';

let _mcgmBoxTex = null;
function getMCGMBoxTexture() {
  if (_mcgmBoxTex) return _mcgmBoxTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 22px serif';
  ctx.textAlign = 'center';
  ctx.fillText('M.C.G.M.', 64, 74);
  _mcgmBoxTex = new THREE.CanvasTexture(c);
  _mcgmBoxTex.colorSpace = THREE.SRGBColorSpace;
  return _mcgmBoxTex;
}

// 1. Modern Mumbai LED Streetlight (Black Pole, Gold Collars, M.C.G.M. Box, Curved Arm)
function MumbaiLEDLight({ position, rotY = 0, blackMat, brassMat, boxTex, glowMat }) {
  const armGeo = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 3.6, 0),
      new THREE.Vector3(0.25, 4.35, 0),
      new THREE.Vector3(0.95, 4.45, 0)
    );
    return new THREE.TubeGeometry(curve, 10, 0.045, 6, false);
  }, []);

  return (
    <group position={position} rotation={[0, rotY, 0]} name="MumbaiLEDLight">
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.2, 8]} />
        <meshStandardMaterial color="#78716c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.14, 0.75, 10]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[0, 0.94, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.08, 10]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      <mesh position={[0, 2.6, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.095, 3.3, 8]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[0, 3.3, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.07, 10]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      {/* M.C.G.M. Utility Box */}
      <mesh position={[0.12, 1.55, 0]} castShadow>
        <boxGeometry args={[0.14, 0.36, 0.28]} />
        <meshStandardMaterial map={boxTex} roughness={0.7} metalness={0.35} />
      </mesh>
      <mesh geometry={armGeo} castShadow>
        <meshStandardMaterial {...blackMat} />
      </mesh>
      {/* Sleek LED Lamp Head & Diffuser */}
      <mesh position={[1.05, 4.46, 0]} rotation={[0, 0, -0.08]} castShadow>
        <boxGeometry args={[0.48, 0.1, 0.22]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[1.06, 4.4, 0]} rotation={[0, 0, -0.08]}>
        <boxGeometry args={[0.38, 0.03, 0.16]} />
        <meshStandardMaterial {...glowMat} />
      </mesh>
    </group>
  );
}

// 2. Heritage Victorian Lamp (Marine Drive & Gateway of India)
function HeritageLamp({ position, blackMat, brassMat, glowMat }) {
  return (
    <group position={position} name="HeritageLamp">
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.2, 8]} />
        <meshStandardMaterial color="#78716c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 0.7, 10]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <cylinderGeometry args={[0.14, 0.12, 0.08, 10]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.095, 2.75, 8]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[0, 3.68, 0]}>
        <cylinderGeometry args={[0.16, 0.08, 0.14, 8]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
      {/* Victorian Hexagonal Lantern Cage & Warm Golden Glass */}
      <mesh position={[0, 3.98, 0]}>
        <cylinderGeometry args={[0.2, 0.14, 0.44, 6]} />
        <meshStandardMaterial {...glowMat} />
      </mesh>
      <mesh position={[0, 4.3, 0]} castShadow>
        <coneGeometry args={[0.24, 0.24, 6]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[0, 4.48, 0]}>
        <coneGeometry args={[0.05, 0.18, 6]} />
        <meshStandardMaterial {...brassMat} />
      </mesh>
    </group>
  );
}

// 3. Twin-Arm Urban Streetlight
function TwinArmLight({ position, rotY = 0, galvMat, glowMat }) {
  const { leftArm, rightArm } = useMemo(() => {
    const lCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 3.8, 0),
      new THREE.Vector3(-0.35, 4.5, 0),
      new THREE.Vector3(-0.95, 4.55, 0)
    );
    const rCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 3.8, 0),
      new THREE.Vector3(0.35, 4.5, 0),
      new THREE.Vector3(0.95, 4.55, 0)
    );
    return {
      leftArm: new THREE.TubeGeometry(lCurve, 10, 0.04, 6, false),
      rightArm: new THREE.TubeGeometry(rCurve, 10, 0.04, 6, false),
    };
  }, []);

  return (
    <group position={position} rotation={[0, rotY, 0]} name="TwinArmLight">
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.11, 4.4, 8]} />
        <meshStandardMaterial {...galvMat} />
      </mesh>
      <mesh geometry={leftArm} castShadow>
        <meshStandardMaterial {...galvMat} />
      </mesh>
      <mesh geometry={rightArm} castShadow>
        <meshStandardMaterial {...galvMat} />
      </mesh>
      {[-1.05, 1.05].map((lx, i) => (
        <group key={i} position={[lx, 4.55, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.09, 0.2]} />
            <meshStandardMaterial {...galvMat} />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[0.34, 0.03, 0.14]} />
            <meshStandardMaterial {...glowMat} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// 4. High-Mast Area Lighting (Hutatma Chowk / Station Plaza)
function HighMastLight({ position, galvMat, glowMat }) {
  return (
    <group position={position} name="HighMastLight">
      <mesh position={[0, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.3, 0.3, 8]} />
        <meshStandardMaterial color="#78716c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.3, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.18, 8.4, 10]} />
        <meshStandardMaterial {...galvMat} />
      </mesh>
      {/* Circular Multi-Lamp Ring */}
      <mesh position={[0, 8.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.75, 0.045, 6, 16]} />
        <meshStandardMaterial {...galvMat} />
      </mesh>
      {Array.from({ length: 6 }).map((_, i) => {
        const ang = (i / 6) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(ang) * 0.78, 8.42, Math.sin(ang) * 0.78]} rotation={[0.45, -ang, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.26, 0.14, 0.2]} />
              <meshStandardMaterial {...galvMat} />
            </mesh>
            <mesh position={[0, -0.08, 0]}>
              <boxGeometry args={[0.2, 0.02, 0.14]} />
              <meshStandardMaterial {...glowMat} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function MumbaiStreetLights({ isNight }) {
  const glowRef = useRef(isNight ? 1 : 0);
  const nightLightsRef = useRef([]);

  const [
    blackAlbedo,
    blackNormal,
    blackRough,
    galvAlbedo,
    galvNormal,
    galvRough,
  ] = useLoader(THREE.TextureLoader, [
    '/textures/lamps/lamp_black_albedo.png',
    '/textures/lamps/lamp_black_normal.png',
    '/textures/lamps/lamp_black_roughness.png',
    '/textures/lamps/lamp_galv_albedo.png',
    '/textures/lamps/lamp_galv_normal.png',
    '/textures/lamps/lamp_galv_roughness.png',
  ]);

  useMemo(() => {
    [blackAlbedo, galvAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [blackNormal, blackRough, galvNormal, galvRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
  }, [blackAlbedo, blackNormal, blackRough, galvAlbedo, galvNormal, galvRough]);

  const boxTex = useMemo(() => getMCGMBoxTexture(), []);

  useFrame((_, dt) => {
    const target = isNight ? 1 : 0;
    glowRef.current += (target - glowRef.current) * Math.min(1, dt * 3.5);
    nightLightsRef.current.forEach((light) => {
      if (light) light.intensity = glowRef.current * 4.5;
    });
  });

  const blackMat = { map: blackAlbedo, normalMap: blackNormal, roughnessMap: blackRough, roughness: 0.65, metalness: 0.6 };
  const galvMat = { map: galvAlbedo, normalMap: galvNormal, roughnessMap: galvRough, roughness: 0.55, metalness: 0.72 };
  const brassMat = { color: '#d4a338', metalness: 0.85, roughness: 0.28 };

  const ledGlowMat = {
    color: isNight ? '#fff3d1' : '#e2e8f0',
    emissive: '#ffb84d',
    emissiveIntensity: isNight ? 1.8 : 0.05,
    roughness: 0.3,
  };
  const heritageGlowMat = {
    color: isNight ? '#ffe4a3' : '#cbd5e1',
    emissive: '#ff9e2c',
    emissiveIntensity: isNight ? 2.1 : 0.05,
    roughness: 0.25,
  };

  return (
    <group name="MumbaiStreetLights">
      {/* Marine Drive Promenade: Heritage Victorian Lamps */}
      {[-25, -18, -11, -4, 3, 10, 17].map((z, i) => (
        <HeritageLamp
          key={`md_hl_${i}`}
          position={[-28.5, 0.12, z]}
          blackMat={blackMat}
          brassMat={brassMat}
          glowMat={heritageGlowMat}
        />
      ))}

      {/* Gateway of India Plaza: Heritage Decorative Lamps */}
      {[
        [7.5, 0.12, 36.2],
        [20.5, 0.12, 36.2],
      ].map((pos, i) => (
        <HeritageLamp key={`gw_hl_${i}`} position={pos} blackMat={blackMat} brassMat={brassMat} glowMat={heritageGlowMat} />
      ))}

      {/* Colaba Ave & Central Fort Ave: Modern Mumbai LED Streetlights */}
      {[
        [-18, 0.12, 18.4, Math.PI / 2],
        [-10, 0.12, 18.4, Math.PI / 2],
        [-2, 0.12, 18.4, Math.PI / 2],
        [10, 0.12, 18.4, Math.PI / 2],
        [18, 0.12, 18.4, Math.PI / 2],
        [0.8, 0.12, 12, 0],
        [0.8, 0.12, 0, 0],
        [0.8, 0.12, -12, 0],
      ].map(([x, y, z, ry], i) => (
        <MumbaiLEDLight
          key={`led_${i}`}
          position={[x, y, z]}
          rotY={ry}
          blackMat={blackMat}
          brassMat={brassMat}
          boxTex={boxTex}
          glowMat={ledGlowMat}
        />
      ))}

      {/* North Cross Rd & Coastal Junction: Twin-Arm Urban Streetlights */}
      {[
        [-14, 0.12, -21.0, 0],
        [-6, 0.12, -21.0, 0],
        [14, 0.12, -21.0, 0],
      ].map(([x, y, z, ry], i) => (
        <TwinArmLight key={`twin_${i}`} position={[x, y, z]} rotY={ry} galvMat={galvMat} glowMat={ledGlowMat} />
      ))}

      {/* High-Mast Area Lighting (Hutatma Chowk & Railway Station Forecourt) */}
      <HighMastLight position={[12.5, 0.12, 11.5]} galvMat={galvMat} glowMat={ledGlowMat} />
      <HighMastLight position={[29.2, 0.12, 5.5]} galvMat={galvMat} glowMat={ledGlowMat} />

      {/* Smooth Nighttime Warm Street Illumination Pools */}
      {[
        [-27, 4.5, 0],
        [-27, 4.5, 16],
        [14, 4.5, 34],
        [4, 4.5, 18],
        [29, 6.5, 4],
      ].map((pos, i) => (
        <pointLight
          key={`pl_${i}`}
          ref={(el) => (nightLightsRef.current[i] = el)}
          position={pos}
          color="#ffb85c"
          distance={26}
          decay={1.8}
          intensity={isNight ? 4.5 : 0}
        />
      ))}
    </group>
  );
}
