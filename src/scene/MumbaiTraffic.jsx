import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import BestElectricBus from './BestElectricBus.jsx';
import BestDoubleDeckerBus from './BestDoubleDeckerBus.jsx';

let _taxiAssets = null;
function getKaliPeeliAssets() {
  if (_taxiAssets) return _taxiAssets;

  // 1. Curved Premier Padmini lower body profile (X_shape = car Z from rear -1.35 to front +1.35)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.32, 0.24);
  bodyShape.lineTo(1.28, 0.24);
  bodyShape.quadraticCurveTo(1.38, 0.28, 1.36, 0.48); // rounded front nose
  bodyShape.quadraticCurveTo(1.32, 0.58, 1.12, 0.62); // hood front lip
  bodyShape.lineTo(0.56, 0.66); // cowl
  bodyShape.lineTo(-0.84, 0.66); // rear deck start
  bodyShape.lineTo(-1.26, 0.62); // trunk top
  bodyShape.quadraticCurveTo(-1.36, 0.58, -1.35, 0.36); // rounded trunk back
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.22,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.61);

  // 2. Curved Yellow Roof & Cabin Silhouette
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.82, 0.64);
  roofShape.lineTo(0.54, 0.64);
  roofShape.lineTo(0.36, 1.04); // sloped A-pillar
  roofShape.quadraticCurveTo(-0.12, 1.1, -0.62, 1.04); // crowned roof
  roofShape.lineTo(-0.82, 0.64); // sloped C-pillar
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.04,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.52);

  // 3. Door "SPEED" red graphic + weathered black texture
  const doorCanvas = document.createElement('canvas');
  doorCanvas.width = 256;
  doorCanvas.height = 128;
  const dCtx = doorCanvas.getContext('2d');
  dCtx.fillStyle = '#1d1b1a';
  dCtx.fillRect(0, 0, 256, 128);
  dCtx.fillStyle = 'rgba(130, 105, 80, 0.22)';
  dCtx.fillRect(0, 96, 256, 32);
  dCtx.save();
  dCtx.translate(128, 78);
  dCtx.transform(1, 0, -0.28, 1, 0, 0);
  dCtx.font = 'bold italic 44px sans-serif';
  dCtx.fillStyle = '#b93829';
  dCtx.textAlign = 'center';
  dCtx.fillText('SPEED', 0, 0);
  dCtx.restore();
  const doorTex = new THREE.CanvasTexture(doorCanvas);
  doorTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Yellow MH 01 KH 1822 License Plate
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 128;
  plateCanvas.height = 80;
  const pCtx = plateCanvas.getContext('2d');
  pCtx.fillStyle = '#eab308';
  pCtx.fillRect(0, 0, 128, 80);
  pCtx.strokeStyle = '#713f12';
  pCtx.lineWidth = 4;
  pCtx.strokeRect(3, 3, 122, 74);
  pCtx.fillStyle = '#111827';
  pCtx.font = 'bold 24px monospace';
  pCtx.textAlign = 'center';
  pCtx.fillText('MH. 01', 64, 34);
  pCtx.fillText('KH 1822', 64, 62);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;

  // 5. Checkered Mudflap Texture
  const flapCanvas = document.createElement('canvas');
  flapCanvas.width = 64;
  flapCanvas.height = 64;
  const fCtx = flapCanvas.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      fCtx.fillStyle = (x + y) % 2 === 0 ? '#1e293b' : '#cbd5e1';
      fCtx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const flapTex = new THREE.CanvasTexture(flapCanvas);
  flapTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Chrome Horizontal Grille Texture
  const grilleCanvas = document.createElement('canvas');
  grilleCanvas.width = 128;
  grilleCanvas.height = 64;
  const gCtx = grilleCanvas.getContext('2d');
  gCtx.fillStyle = '#27272a';
  gCtx.fillRect(0, 0, 128, 64);
  gCtx.fillStyle = '#e2e8f0';
  for (let y = 4; y < 64; y += 8) {
    gCtx.fillRect(0, y, 128, 3);
  }
  const grilleTex = new THREE.CanvasTexture(grilleCanvas);
  grilleTex.colorSpace = THREE.SRGBColorSpace;

  _taxiAssets = { bodyGeo, roofGeo, doorTex, plateTex, flapTex, grilleTex };
  return _taxiAssets;
}

function VehicleMesh({ type, isNight = false }) {
  const taxiAssets = useMemo(() => (type === 'taxi' ? getKaliPeeliAssets() : null), [type]);
  const wheelCoords =
    type === 'auto'
      ? [
        [0, 0.22, 0.65],
        [-0.45, 0.22, -0.55],
        [0.45, 0.22, -0.55],
      ]
      : type === 'scooter'
        ? [
          [0, 0.2, 0.48],
          [0, 0.2, -0.48],
        ]
        : type === 'bus' || type === 'double-bus'
          ? [
            [-0.85, 0.3, 1.35],
            [0.85, 0.3, 1.35],
            [-0.85, 0.3, -1.35],
            [0.85, 0.3, -1.35],
          ]
          : [
            [-0.65, 0.24, 0.85],
            [0.65, 0.24, 0.85],
            [-0.65, 0.24, -0.85],
            [0.65, 0.24, -0.85],
          ];

  return (
    <group>
      {type === 'taxi' && taxiAssets && (
        <>
          {/* Curved Premier Padmini Black Body */}
          <mesh geometry={taxiAssets.bodyGeo} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#211f1d" roughness={0.55} metalness={0.28} />
          </mesh>

          {/* Curved Yellow Roof & Pillars */}
          <mesh geometry={taxiAssets.roofGeo} rotation={[0, -Math.PI / 2, 0]} castShadow>
            <meshStandardMaterial color="#eab308" roughness={0.44} />
          </mesh>

          {/* Side Windows (front & rear door glass) + Blue Patterned Interior */}
          <mesh position={[0, 0.84, -0.14]}>
            <boxGeometry args={[1.14, 0.3, 0.94]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.15} metalness={0.65} transparent opacity={0.65} />
          </mesh>
          <mesh position={[0, 0.76, -0.16]}>
            <boxGeometry args={[0.92, 0.2, 0.82]} />
            <meshStandardMaterial color="#2563eb" roughness={0.85} />
          </mesh>
          {/* Sloped Windshield & Rear Window */}
          <mesh position={[0, 0.84, 0.45]} rotation={[-0.42, 0, 0]}>
            <boxGeometry args={[0.98, 0.34, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.12} metalness={0.75} transparent opacity={0.7} />
          </mesh>
          <mesh position={[0, 0.84, -0.72]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.96, 0.32, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.12} metalness={0.75} transparent opacity={0.7} />
          </mesh>

          {/* Lower Door Panels with red SPEED graphic, Chrome Beltline, Handles & Mirrors */}
          {[-0.68, 0.68].map((sx, sIdx) => (
            <React.Fragment key={sIdx}>
              <mesh position={[sx, 0.4, -0.06]}>
                <boxGeometry args={[0.02, 0.28, 1.26]} />
                <meshStandardMaterial map={taxiAssets.doorTex} roughness={0.6} />
              </mesh>
              <mesh position={[sx, 0.56, -0.02]}>
                <boxGeometry args={[0.025, 0.025, 2.5]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
              </mesh>
              <mesh position={[sx * 1.02, 0.6, 0.14]}>
                <boxGeometry args={[0.04, 0.035, 0.15]} />
                <meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.18} />
              </mesh>
              <mesh position={[sx * 1.02, 0.6, -0.44]}>
                <boxGeometry args={[0.04, 0.035, 0.15]} />
                <meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.18} />
              </mesh>
              <mesh position={[sx * 1.1, 0.72, 0.48]}>
                <boxGeometry args={[0.12, 0.08, 0.08]} />
                <meshStandardMaterial color="#27272a" roughness={0.5} />
              </mesh>
            </React.Fragment>
          ))}

          {/* External Mechanical Taxi Meter on Left A-Pillar */}
          <mesh position={[0.72, 0.78, 0.54]}>
            <boxGeometry args={[0.13, 0.17, 0.13]} />
            <meshStandardMaterial color="#27272a" roughness={0.5} />
          </mesh>
          <mesh position={[0.72, 0.8, 0.61]}>
            <boxGeometry args={[0.08, 0.07, 0.02]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.8} />
          </mesh>

          {/* Chrome Luggage Roof Rack */}
          <group position={[0, 1.09, -0.14]}>
            {[-0.42, 0.42].map((rx, i) => (
              <mesh key={`rr_${i}`} position={[rx, 0.09, 0]}>
                <boxGeometry args={[0.035, 0.035, 0.96]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
              </mesh>
            ))}
            {[-0.48, 0.48].map((rz, i) => (
              <mesh key={`rc_${i}`} position={[0, 0.09, rz]}>
                <boxGeometry args={[0.88, 0.035, 0.035]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
              </mesh>
            ))}
            {[-0.36, -0.12, 0.12, 0.36].map((rz, i) => (
              <mesh key={`rb_${i}`} position={[0, 0.02, rz]}>
                <boxGeometry args={[0.84, 0.025, 0.025]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.25} />
              </mesh>
            ))}
          </group>

          {/* Wide Chrome Horizontal-Slatted Front Grille */}
          <mesh position={[0, 0.43, 1.4]}>
            <boxGeometry args={[0.84, 0.22, 0.04]} />
            <meshStandardMaterial map={taxiAssets.grilleTex} metalness={0.75} roughness={0.28} />
          </mesh>

          {/* Chrome Front & Rear Bumpers with Vertical Overriders */}
          <mesh position={[0, 0.27, 1.44]}>
            <boxGeometry args={[1.32, 0.09, 0.09]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.27, -1.42]}>
            <boxGeometry args={[1.32, 0.09, 0.09]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
          {[-0.38, 0.38].map((ox, i) => (
            <React.Fragment key={`ovr_${i}`}>
              <mesh position={[ox, 0.29, 1.47]}>
                <boxGeometry args={[0.06, 0.15, 0.05]} />
                <meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.18} />
              </mesh>
              <mesh position={[ox, 0.29, -1.45]}>
                <boxGeometry args={[0.06, 0.15, 0.05]} />
                <meshStandardMaterial color="#f1f5f9" metalness={0.9} roughness={0.18} />
              </mesh>
            </React.Fragment>
          ))}

          {/* Yellow MH 01 KH 1822 Rear License Plate + Chrome Trim Spears */}
          <mesh position={[0, 0.46, -1.4]}>
            <boxGeometry args={[0.28, 0.17, 0.03]} />
            <meshStandardMaterial map={taxiAssets.plateTex} roughness={0.45} />
          </mesh>
          {[-0.25, 0.25].map((tx, i) => (
            <mesh key={`sp_${i}`} position={[tx, 0.46, -1.4]}>
              <boxGeometry args={[0.16, 0.04, 0.03]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
            </mesh>
          ))}

          {/* Round Headlights, Amber Indicators, Vertical Taillights & Checkered Mudflaps */}
          {[-0.51, 0.51].map((lx, i) => (
            <React.Fragment key={`lt_${i}`}>
              <mesh position={[lx, 0.48, 1.4]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.06, 12]} />
                <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.3} />
              </mesh>
              <mesh position={[lx, 0.35, 1.4]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.05, 8]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[lx * 1.04, 0.52, -1.39]}>
                <boxGeometry args={[0.1, 0.11, 0.05]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[lx * 1.04, 0.41, -1.39]}>
                <boxGeometry args={[0.1, 0.12, 0.05]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.1} />
              </mesh>
              {/* Checkered Mudflaps */}
              <mesh position={[lx * 0.92, 0.15, -1.25]}>
                <boxGeometry args={[0.18, 0.18, 0.03]} />
                <meshStandardMaterial map={taxiAssets.flapTex} roughness={0.85} />
              </mesh>
            </React.Fragment>
          ))}
        </>
      )}

      {type === 'car' && (
        <>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.36, 0.42, 2.75]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.28} metalness={0.65} />
          </mesh>
          <mesh position={[0, 0.8, -0.14]} castShadow>
            <boxGeometry args={[1.16, 0.38, 1.42]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.25} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.78, 0.56]} rotation={[-0.4, 0, 0]}>
            <boxGeometry args={[1.1, 0.34, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.9} />
          </mesh>
          {[-0.46, 0.46].map((lx, i) => (
            <React.Fragment key={i}>
              <mesh position={[lx, 0.45, 1.39]}>
                <boxGeometry args={[0.2, 0.1, 0.06]} />
                <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.3} />
              </mesh>
              <mesh position={[lx, 0.45, -1.39]}>
                <boxGeometry args={[0.22, 0.1, 0.06]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.1} />
              </mesh>
            </React.Fragment>
          ))}
        </>
      )}

      {type === 'bus' && <BestElectricBus isNight={isNight} />}

      {type === 'double-bus' && <BestDoubleDeckerBus isNight={isNight} />}

      {type === 'auto' && (
        <>
          {/* Green lower body */}
          <mesh position={[0, 0.44, -0.05]} castShadow>
            <boxGeometry args={[1.05, 0.46, 1.65]} />
            <meshStandardMaterial color="#15803d" roughness={0.45} />
          </mesh>
          {/* Angled front apron */}
          <mesh position={[0, 0.62, 0.72]} rotation={[-0.25, 0, 0]} castShadow>
            <boxGeometry args={[0.78, 0.55, 0.35]} />
            <meshStandardMaterial color="#15803d" roughness={0.45} />
          </mesh>
          {/* Windshield */}
          <mesh position={[0, 1.02, 0.52]} rotation={[-0.2, 0, 0]}>
            <boxGeometry args={[0.76, 0.38, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.85} />
          </mesh>
          {/* Curved yellow/black canvas canopy */}
          <mesh position={[0, 1.15, -0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.52, 1.25, 10, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#fbbf24" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.65, 0.88]}>
            <sphereGeometry args={[0.09, 6, 6]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.4} />
          </mesh>
        </>
      )}

      {type === 'scooter' && (
        <>
          <mesh position={[0, 0.42, -0.15]} castShadow>
            <boxGeometry args={[0.42, 0.36, 0.95]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.35} metalness={0.45} />
          </mesh>
          {/* Front leg shield + handlebar */}
          <mesh position={[0, 0.64, 0.38]} rotation={[-0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.38, 0.58, 0.16]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.35} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0.95, 0.35]}>
            <boxGeometry args={[0.62, 0.08, 0.12]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.92, 0.43]}>
            <sphereGeometry args={[0.07, 6, 6]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.4} />
          </mesh>
        </>
      )}

      {type !== 'bus' &&
        type !== 'double-bus' &&
        wheelCoords.map(([wx, wy, wz], idx) => (
          <group key={idx} position={[wx, wy, wz]} name="wheel">
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.24, 0.24, 0.16, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.14, 0.14, 0.17, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.35} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

function AnimatedVehicle({ curve, speed, initialOffset, type, isNight }) {
  const ref = useRef();
  const progress = useRef(initialOffset);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpNext = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    if (!ref.current) return;
    progress.current = (progress.current + speed * dt) % 1;
    curve.getPointAt(progress.current, tmpPos);
    curve.getPointAt((progress.current + 0.01) % 1, tmpNext);
    ref.current.position.copy(tmpPos);
    ref.current.lookAt(tmpNext);

    // Rotate wheels while vehicle moves
    ref.current.traverse((child) => {
      if (child.name === 'wheel') {
        child.rotation.x += speed * dt * 160;
      }
    });
  });

  return (
    <group ref={ref}>
      <VehicleMesh type={type} isNight={isNight} />
    </group>
  );
}

function AnimatedBoat({ curve, speed, initialOffset }) {
  const ref = useRef();
  const progress = useRef(initialOffset);
  const elapsed = useRef(0);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpNext = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    if (!ref.current) return;
    elapsed.current += dt;
    progress.current = (progress.current + speed * dt) % 1;
    curve.getPointAt(progress.current, tmpPos);
    curve.getPointAt((progress.current + 0.01) % 1, tmpNext);
    ref.current.position.set(tmpPos.x, -3.25 + Math.sin(elapsed.current * 2.2 + initialOffset * 10) * 0.08, tmpPos.z);
    ref.current.lookAt(tmpNext.x, ref.current.position.y, tmpNext.z);
  });

  return (
    <group ref={ref}>
      {/* Tapered Ferry Hull */}
      <mesh position={[0, 0.3, -0.3]} castShadow>
        <boxGeometry args={[1.65, 0.65, 3.6]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {/* Bow Prow */}
      <mesh position={[0, 0.3, 1.9]} rotation={[Math.PI / 2, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.1, 1.16, 1.1, 4]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {/* Wooden / Blue Trim Deck */}
      <mesh position={[0, 0.64, -0.2]}>
        <boxGeometry args={[1.45, 0.08, 3.4]} />
        <meshStandardMaterial color="#92400e" roughness={0.75} />
      </mesh>
      {/* Wheelhouse & Passenger Canopy */}
      <mesh position={[0, 1.05, 0.45]} castShadow>
        <boxGeometry args={[1.15, 0.72, 1.2]} />
        <meshStandardMaterial color="#0284c7" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.22, 0.5]} >
        <boxGeometry args={[1.18, 0.28, 0.95]} />
        <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.8} />
      </mesh>
      <mesh position={[0, 1.25, -0.95]} castShadow>
        <boxGeometry args={[1.35, 0.08, 1.8]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      {/* Mast & Navigation Light */}
      <mesh position={[0, 1.75, 0.4]}>
        <cylinderGeometry args={[0.04, 0.05, 0.7, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} />
      </mesh>
      <mesh position={[0, 2.12, 0.4]}>
        <sphereGeometry args={[0.09, 6, 6]} />
        <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
}

let _icfCabDecal = null;
function getICFCabDecal() {
  if (_icfCabDecal) return _icfCabDecal;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 256);
  // Destination board "12F Churchgate  चर्चगेट"
  ctx.fillStyle = '#18181b';
  ctx.fillRect(20, 18, 216, 34);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12F CHURCHGATE | चर्चगेट', 128, 40);
  // Unit number & ICF branding
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('6006', 128, 126);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('ICF', 128, 162);
  // 4-dot red warning plate (left) & red-and-white X tail warning sign (right)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(48, 182, 40, 36);
  ctx.fillStyle = '#dc2626';
  [[58, 192], [78, 192], [58, 208], [78, 208]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(166, 182, 40, 36);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(168, 184);
  ctx.lineTo(204, 216);
  ctx.moveTo(204, 184);
  ctx.lineTo(168, 216);
  ctx.stroke();
  // Coach number 168557
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('168557', 66, 236);
  ctx.fillText('168557', 190, 236);
  _icfCabDecal = new THREE.CanvasTexture(c);
  _icfCabDecal.colorSpace = THREE.SRGBColorSpace;
  return _icfCabDecal;
}

function unwrapTrainBoxUVs(geometry, scale = 0.45) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i)), nz = Math.abs(norm.getZ(i));
    if (nx >= ny && nx >= nz) {
      uvs[i * 2] = pz * scale;
      uvs[i * 2 + 1] = py * scale;
    } else if (ny >= nx && ny >= nz) {
      uvs[i * 2] = px * scale;
      uvs[i * 2 + 1] = pz * scale;
    } else {
      uvs[i * 2] = px * scale;
      uvs[i * 2 + 1] = py * scale;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

function LocalTrain() {
  const ref = useRef();
  const elapsed = useRef(0);
  const lastZ = useRef(-25);

  const [
    whiteAlbedo,
    whiteNormal,
    whiteRough,
    whiteAO,
    purpleAlbedo,
    purpleNormal,
    purpleRough,
    purpleAO,
    yellowAlbedo,
    yellowNormal,
    yellowRough,
    yellowAO,
    roofAlbedo,
    roofNormal,
    roofRough,
    roofAO,
    bogieAlbedo,
    bogieNormal,
    bogieRough,
    bogieAO,
    grilleAlbedo,
    grilleNormal,
  ] = useTexture([
    '/textures/train/train_white_albedo.png',
    '/textures/train/train_white_normal.png',
    '/textures/train/train_white_roughness.png',
    '/textures/train/train_white_ao.png',
    '/textures/train/train_purple_albedo.png',
    '/textures/train/train_purple_normal.png',
    '/textures/train/train_purple_roughness.png',
    '/textures/train/train_purple_ao.png',
    '/textures/train/train_yellow_albedo.png',
    '/textures/train/train_yellow_normal.png',
    '/textures/train/train_yellow_roughness.png',
    '/textures/train/train_yellow_ao.png',
    '/textures/train/train_roof_albedo.png',
    '/textures/train/train_roof_normal.png',
    '/textures/train/train_roof_roughness.png',
    '/textures/train/train_roof_ao.png',
    '/textures/train/train_bogie_albedo.png',
    '/textures/train/train_bogie_normal.png',
    '/textures/train/train_bogie_roughness.png',
    '/textures/train/train_bogie_ao.png',
    '/textures/train/train_grille_albedo.png',
    '/textures/train/train_grille_normal.png',
  ]);

  useMemo(() => {
    [whiteAlbedo, purpleAlbedo, yellowAlbedo, roofAlbedo, bogieAlbedo, grilleAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [
      whiteNormal,
      whiteRough,
      whiteAO,
      purpleNormal,
      purpleRough,
      purpleAO,
      yellowNormal,
      yellowRough,
      yellowAO,
      roofNormal,
      roofRough,
      roofAO,
      bogieNormal,
      bogieRough,
      bogieAO,
      grilleNormal,
    ].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
  }, [
    whiteAlbedo,
    whiteNormal,
    whiteRough,
    whiteAO,
    purpleAlbedo,
    purpleNormal,
    purpleRough,
    purpleAO,
    yellowAlbedo,
    yellowNormal,
    yellowRough,
    yellowAO,
    roofAlbedo,
    roofNormal,
    roofRough,
    roofAO,
    bogieAlbedo,
    bogieNormal,
    bogieRough,
    bogieAO,
    grilleAlbedo,
    grilleNormal,
  ]);

  const cabDecal = useMemo(() => getICFCabDecal(), []);

  const coachGeos = useMemo(
    () => ({
      body: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.64, 1.38, 4.65), 0.45),
      purpleBand: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.66, 0.42, 4.66), 0.45),
      purpleStripe: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.66, 0.12, 4.66), 0.45),
      roof: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.56, 0.14, 4.62), 0.5),
      door: unwrapTrainBoxUVs(new THREE.BoxGeometry(0.03, 1.18, 0.52), 0.75),
      bogieFrame: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.36, 0.18, 1.05), 0.8),
    }),
    []
  );

  useFrame((_, dt) => {
    if (!ref.current) return;
    elapsed.current += dt;
    // Smooth shuttle along east-side suburban track (x = 32.5, z = -17.5 to +11.5)
    const phase = Math.sin(elapsed.current * 0.36);
    const eased = Math.tanh(phase * 1.8) / Math.tanh(1.8);
    const zPos = -3.0 + eased * 14.5;
    const dz = zPos - lastZ.current;
    lastZ.current = zPos;

    ref.current.position.set(32.5, 0.34, zPos);
    ref.current.rotation.set(0, 0, 0);

    ref.current.traverse((child) => {
      if (child.name === 'wheel') {
        child.rotation.x += dz * 5.8;
      }
    });
  });

  const whiteMat = {
    color: '#eceae4',
    map: whiteAlbedo,
    normalMap: whiteNormal,
    normalScale: [0.65, 0.65],
    roughnessMap: whiteRough,
    aoMap: whiteAO,
    aoMapIntensity: 0.7,
    roughness: 0.85,
    metalness: 0.14,
  };
  const purpleMat = {
    color: '#86308c',
    map: purpleAlbedo,
    normalMap: purpleNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: purpleRough,
    aoMap: purpleAO,
    aoMapIntensity: 0.65,
    roughness: 0.82,
    metalness: 0.12,
  };
  const yellowMat = {
    color: '#f5b81d',
    map: yellowAlbedo,
    normalMap: yellowNormal,
    normalScale: [0.55, 0.55],
    roughnessMap: yellowRough,
    aoMap: yellowAO,
    aoMapIntensity: 0.65,
    roughness: 0.72,
    metalness: 0.12,
  };
  const roofMat = {
    color: '#9ca3af',
    map: roofAlbedo,
    normalMap: roofNormal,
    normalScale: [0.75, 0.75],
    roughnessMap: roofRough,
    aoMap: roofAO,
    aoMapIntensity: 0.75,
    roughness: 0.9,
    metalness: 0.45,
  };
  const bogieMat = {
    color: '#71717a',
    map: bogieAlbedo,
    normalMap: bogieNormal,
    normalScale: [0.85, 0.85],
    roughnessMap: bogieRough,
    aoMap: bogieAO,
    aoMapIntensity: 0.8,
    roughness: 0.95,
    metalness: 0.62,
  };

  return (
    <group ref={ref} name="MumbaiLocalTrain_ICF">
      {[-5.0, 0, 5.0].map((zOff, cIdx) => {
        const isFrontCab = cIdx === 2;
        const isRearCab = cIdx === 0;
        const cabDir = isFrontCab ? 1 : -1;
        return (
          <group key={cIdx} position={[0, 0, zOff]} name={`ICF_Coach_${cIdx}`}>
            {/* Coach Main White/Silver Body */}
            <mesh geometry={coachGeos.body} position={[0, 1.05, 0]} castShadow receiveShadow>
              <meshStandardMaterial {...whiteMat} />
            </mesh>
            {/* Purple Horizontal Lower Livery & Upper Roof Stripe */}
            <mesh geometry={coachGeos.purpleBand} position={[0, 0.58, 0]}>
              <meshStandardMaterial {...purpleMat} />
            </mesh>
            <mesh geometry={coachGeos.purpleStripe} position={[0, 1.66, 0]}>
              <meshStandardMaterial {...purpleMat} />
            </mesh>
            {/* Worn Galvanized Roof Shell + HVAC / Ventilation Pods */}
            <mesh geometry={coachGeos.roof} position={[0, 1.78, 0]} castShadow>
              <meshStandardMaterial {...roofMat} />
            </mesh>
            {[-1.2, 1.2].map((vz, vIdx) => (
              <mesh key={`vent_${vIdx}`} position={[0, 1.9, vz]} castShadow>
                <boxGeometry args={[0.75, 0.12, 0.65]} />
                <meshStandardMaterial map={grilleAlbedo} normalMap={grilleNormal} roughness={0.6} metalness={0.5} />
              </mesh>
            ))}

            {/* Diamond-Frame Pantograph on Middle Coach */}
            {cIdx === 1 && (
              <group position={[0, 1.88, 0]}>
                <mesh position={[0, 0.22, 0.18]} rotation={[0.55, 0, 0]}>
                  <boxGeometry args={[0.05, 0.52, 0.05]} />
                  <meshStandardMaterial color="#dc2626" metalness={0.6} roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.22, -0.18]} rotation={[-0.55, 0, 0]}>
                  <boxGeometry args={[0.05, 0.52, 0.05]} />
                  <meshStandardMaterial color="#dc2626" metalness={0.6} roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.46, 0]}>
                  <boxGeometry args={[0.85, 0.04, 0.12]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.25} />
                </mesh>
              </group>
            )}

            {/* 3D Passenger Windows (4 per side) & Sliding Double Doors (2 per side) */}
            {[-0.83, 0.83].map((sx, sIdx) => (
              <React.Fragment key={`side_${sIdx}`}>
                {[-1.4, -0.45, 0.45, 1.4].map((wz, wIdx) => (
                  <group key={`win_${wIdx}`} position={[sx, 1.15, wz]}>
                    <mesh>
                      <boxGeometry args={[0.03, 0.46, 0.56]} />
                      <meshStandardMaterial {...roofMat} />
                    </mesh>
                    <mesh position={[sx > 0 ? 0.01 : -0.01, 0, 0]}>
                      <boxGeometry args={[0.02, 0.38, 0.48]} />
                      <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.15} clearcoat={1.0} clearcoatRoughness={0.06} />
                    </mesh>
                    {/* Horizontal window security bars */}
                    {[-0.08, 0.04].map((by, bIdx) => (
                      <mesh key={bIdx} position={[sx > 0 ? 0.022 : -0.022, by, 0]}>
                        <boxGeometry args={[0.01, 0.015, 0.48]} />
                        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
                      </mesh>
                    ))}
                  </group>
                ))}
                {[-1.85, 1.85].map((dz, dIdx) => (
                  <group key={`door_${dIdx}`} position={[sx, 1.02, dz]}>
                    <mesh geometry={coachGeos.door}>
                      <meshStandardMaterial {...whiteMat} />
                    </mesh>
                    <mesh position={[sx > 0 ? 0.012 : -0.012, 0.18, 0]}>
                      <boxGeometry args={[0.02, 0.45, 0.32]} />
                      <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.15} clearcoat={1.0} clearcoatRoughness={0.06} />
                    </mesh>
                    {/* Door vertical grab handles */}
                    {[-0.1, 0.1].map((hz, hIdx) => (
                      <mesh key={hIdx} position={[sx > 0 ? 0.022 : -0.022, -0.05, hz]}>
                        <cylinderGeometry args={[0.012, 0.012, 0.28, 6]} />
                        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
                      </mesh>
                    ))}
                  </group>
                ))}
              </React.Fragment>
            ))}

            {/* Yellow ICF Driving Cab Front/Rear Details */}
            {(isFrontCab || isRearCab) && (
              <group position={[0, 0, cabDir * 2.34]} rotation={[0, isFrontCab ? 0 : Math.PI, 0]}>
                {/* Yellow Front Cabin Shell & Decal + Purple Waist Stripe */}
                <mesh position={[0, 1.05, 0]} castShadow>
                  <boxGeometry args={[1.64, 1.38, 0.1]} />
                  <meshStandardMaterial {...yellowMat} />
                </mesh>
                <mesh position={[0, 1.05, 0.055]}>
                  <planeGeometry args={[1.56, 1.3]} />
                  <meshStandardMaterial map={cabDecal} roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.56, 0.06]}>
                  <boxGeometry args={[1.66, 0.14, 0.03]} />
                  <meshStandardMaterial {...purpleMat} />
                </mesh>
                {/* Twin Roof Air Horns */}
                {[-0.36, 0.36].map((hx, i) => (
                  <mesh key={`horn_${i}`} position={[hx, 1.84, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.04, 0.025, 0.22, 8]} />
                    <meshStandardMaterial {...bogieMat} />
                  </mesh>
                ))}
                {/* Two Recessed Reflective Front Windshields + Wipers */}
                {[-0.4, 0.4].map((wx, i) => (
                  <group key={`fwin_${i}`} position={[wx, 1.24, 0.06]}>
                    <mesh>
                      <boxGeometry args={[0.56, 0.38, 0.03]} />
                      <meshPhysicalMaterial color="#111827" roughness={0.08} metalness={0.2} clearcoat={1.0} clearcoatRoughness={0.05} />
                    </mesh>
                    <mesh position={[0, -0.06, 0.025]} rotation={[0, 0, 0.4]}>
                      <boxGeometry args={[0.03, 0.28, 0.02]} />
                      <meshStandardMaterial color="#18181b" />
                    </mesh>
                  </group>
                ))}
                {/* Upper Dual Headlights & Lower Twin Headlights + Red Marker Lights */}
                {[-0.1, 0.1].map((hx, i) => (
                  <mesh key={`uh_${i}`} position={[hx, 1.68, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.06, 0.06, 0.04, 8]} />
                    <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.6} />
                  </mesh>
                ))}
                {[-0.52, 0.52].map((lx, i) => (
                  <React.Fragment key={`lh_${i}`}>
                    <mesh position={[lx, 0.68, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.07, 0.07, 0.04, 8]} />
                      <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={1.5} />
                    </mesh>
                    <mesh position={[lx * 0.72, 0.68, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.045, 0.045, 0.04, 8]} />
                      <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} />
                    </mesh>
                  </React.Fragment>
                ))}
                {/* Twin Round Buffers, Coupling Hook & Metal Cowcatcher Grille */}
                {[-0.54, 0.54].map((bx, i) => (
                  <mesh key={`buf_${i}`} position={[bx, 0.4, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.1, 0.1, 0.16, 10]} />
                    <meshStandardMaterial {...bogieMat} />
                  </mesh>
                ))}
                <mesh position={[0, 0.36, 0.12]}>
                  <boxGeometry args={[0.18, 0.16, 0.2]} />
                  <meshStandardMaterial {...bogieMat} />
                </mesh>
                <mesh position={[0, 0.2, 0.06]}>
                  <boxGeometry args={[1.38, 0.18, 0.06]} />
                  <meshStandardMaterial map={grilleAlbedo} normalMap={grilleNormal} metalness={0.6} roughness={0.5} />
                </mesh>
              </group>
            )}

            {/* Railway Bogies, Undercarriage Equipment, Suspension Springs & Rotating Wheels */}
            <mesh position={[0, 0.28, 0]}>
              <boxGeometry args={[1.1, 0.22, 1.3]} />
              <meshStandardMaterial {...bogieMat} />
            </mesh>
            {[-1.45, 1.45].map((bz, bIdx) => (
              <group key={`bogie_${bIdx}`} position={[0, 0.22, bz]}>
                <mesh geometry={coachGeos.bogieFrame}>
                  <meshStandardMaterial {...bogieMat} />
                </mesh>
                {/* Suspension Coil Springs & Brake Air Cylinders */}
                {[-0.64, 0.64].map((sx, sIdx) => (
                  <mesh key={`spr_${sIdx}`} position={[sx, 0.02, 0]}>
                    <cylinderGeometry args={[0.07, 0.07, 0.2, 8]} />
                    <meshStandardMaterial {...bogieMat} />
                  </mesh>
                ))}
                <mesh position={[0, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 0.72, 10]} />
                  <meshStandardMaterial {...bogieMat} />
                </mesh>
                {[-0.36, 0.36].map((wz, wIdx) => (
                  <React.Fragment key={`ax_${wIdx}`}>
                    <mesh rotation={[0, 0, Math.PI / 2]} position={[0, -0.04, wz]}>
                      <cylinderGeometry args={[0.04, 0.04, 1.38, 8]} />
                      <meshStandardMaterial {...bogieMat} />
                    </mesh>
                    {[-0.64, 0.64].map((wx, sIdx) => (
                      <mesh
                        key={`wh_${sIdx}`}
                        name="wheel"
                        position={[wx, -0.04, wz]}
                        rotation={[0, 0, Math.PI / 2]}
                      >
                        <cylinderGeometry args={[0.17, 0.17, 0.08, 12]} />
                        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.3} />
                      </mesh>
                    ))}
                  </React.Fragment>
                ))}
              </group>
            ))}

            {/* Gangway Rubber Bellows between Coaches */}
            {cIdx < 2 && (
              <mesh position={[0, 1.02, 2.5]}>
                <boxGeometry args={[0.85, 1.12, 0.38]} />
                <meshStandardMaterial color="#18181b" roughness={0.9} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

let _platSigns = null;
function getPlatformSignTextures() {
  if (_platSigns) return _platSigns;

  // 1. Yellow/Black "प्लॅटफॉर्म 1 / PLATFORM 1"
  const c1 = document.createElement('canvas');
  c1.width = 256;
  c1.height = 128;
  const x1 = c1.getContext('2d');
  x1.fillStyle = '#eab308';
  x1.fillRect(0, 0, 256, 128);
  x1.strokeStyle = '#18181b';
  x1.lineWidth = 8;
  x1.strokeRect(4, 4, 248, 120);
  x1.fillStyle = '#111827';
  x1.font = 'bold 28px sans-serif';
  x1.textAlign = 'center';
  x1.fillText('प्लॅटफॉर्म  1', 128, 54);
  x1.font = 'bold 24px sans-serif';
  x1.fillText('PLATFORM  1', 128, 96);
  const plat1Tex = new THREE.CanvasTexture(c1);
  plat1Tex.colorSpace = THREE.SRGBColorSpace;

  // 2. Bilingual Station Diamond "मुंबई / MUMBAI"
  const c2 = document.createElement('canvas');
  c2.width = 256;
  c2.height = 256;
  const x2 = c2.getContext('2d');
  x2.fillStyle = '#e5e7eb';
  x2.fillRect(0, 0, 256, 256);
  x2.strokeStyle = '#dc2626';
  x2.lineWidth = 14;
  x2.beginPath();
  x2.arc(128, 128, 86, 0, Math.PI * 2);
  x2.stroke();
  x2.fillStyle = '#1d4ed8';
  x2.fillRect(18, 96, 220, 64);
  x2.fillStyle = '#ffffff';
  x2.font = 'bold 24px sans-serif';
  x2.textAlign = 'center';
  x2.fillText('मुंबई  •  MUMBAI', 128, 136);
  const stationTex = new THREE.CanvasTexture(c2);
  stationTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Bilingual "EXIT / बाहेर जाण्याचा मार्ग"
  const c3 = document.createElement('canvas');
  c3.width = 256;
  c3.height = 96;
  const x3 = c3.getContext('2d');
  x3.fillStyle = '#15803d';
  x3.fillRect(0, 0, 256, 96);
  x3.strokeStyle = '#f8fafc';
  x3.lineWidth = 5;
  x3.strokeRect(4, 4, 248, 88);
  x3.fillStyle = '#ffffff';
  x3.font = 'bold 22px sans-serif';
  x3.textAlign = 'center';
  x3.fillText('EXIT  →', 128, 40);
  x3.font = 'bold 17px sans-serif';
  x3.fillText('बाहेर जाण्याचा मार्ग', 128, 72);
  const exitTex = new THREE.CanvasTexture(c3);
  exitTex.colorSpace = THREE.SRGBColorSpace;

  _platSigns = { plat1Tex, stationTex, exitTex };
  return _platSigns;
}

function IndianRailwayPlatform() {
  const fanRefs = useRef([]);
  const [
    concAlbedo,
    concNormal,
    concRough,
    concAO,
    roofAlbedo,
    roofNormal,
    roofRough,
    tilesAlbedo,
    tilesNormal,
    curbAlbedo,
  ] = useTexture([
    '/textures/platform/plat_concrete_albedo.png',
    '/textures/platform/plat_concrete_normal.png',
    '/textures/platform/plat_concrete_roughness.png',
    '/textures/platform/plat_concrete_ao.png',
    '/textures/platform/plat_roof_albedo.png',
    '/textures/platform/plat_roof_normal.png',
    '/textures/platform/plat_roof_roughness.png',
    '/textures/platform/plat_tiles_albedo.png',
    '/textures/platform/plat_tiles_normal.png',
    '/textures/platform/plat_curb_albedo.png',
  ]);

  useMemo(() => {
    [concAlbedo, roofAlbedo, tilesAlbedo, curbAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [concNormal, concRough, concAO, roofNormal, roofRough, tilesNormal].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    curbAlbedo.repeat.set(6, 1);
  }, [concAlbedo, concNormal, concRough, concAO, roofAlbedo, roofNormal, roofRough, tilesAlbedo, tilesNormal, curbAlbedo]);

  const signs = useMemo(() => getPlatformSignTextures(), []);

  const geos = useMemo(
    () => ({
      deck: unwrapTrainBoxUVs(new THREE.BoxGeometry(1.6, 0.52, 15.0), 0.38),
      tiles: unwrapTrainBoxUVs(new THREE.BoxGeometry(0.52, 0.02, 15.0), 0.6),
      roof: unwrapTrainBoxUVs(new THREE.BoxGeometry(2.05, 0.07, 12.6), 0.5),
    }),
    []
  );

  useFrame((_, dt) => {
    fanRefs.current.forEach((f) => {
      if (f) f.rotation.y += dt * 7.5;
    });
  });

  const steelBlue = { color: '#2b547e', roughness: 0.62, metalness: 0.45 };
  const stainlessSteel = { color: '#d1d5db', metalness: 0.85, roughness: 0.25 };

  return (
    <group position={[30.8, 0, -2]} name="IndianRailwayPlatform">
      {/* Weathered Concrete Platform Deck + Red Ceramic Tile Strip + Red/White Edge Curb */}
      <mesh geometry={geos.deck} position={[0, 0.34, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          color="#d6d3cd"
          map={concAlbedo}
          normalMap={concNormal}
          normalScale={[0.75, 0.75]}
          roughnessMap={concRough}
          aoMap={concAO}
          aoMapIntensity={0.75}
          roughness={0.95}
        />
      </mesh>
      <mesh geometry={geos.tiles} position={[-0.45, 0.61, 0]} receiveShadow>
        <meshStandardMaterial map={tilesAlbedo} normalMap={tilesNormal} roughness={0.78} />
      </mesh>
      {/* Red-and-White Painted Trackside Curb */}
      <mesh position={[0.79, 0.54, 0]}>
        <boxGeometry args={[0.04, 0.14, 15.0]} />
        <meshStandardMaterial map={curbAlbedo} roughness={0.75} />
      </mesh>

      {/* Raised 3D Yellow Tactile Paving Strip + Tactile Studs */}
      <mesh position={[0.56, 0.61, 0]}>
        <boxGeometry args={[0.24, 0.025, 14.8]} />
        <meshStandardMaterial color="#eab308" roughness={0.68} />
      </mesh>
      {Array.from({ length: 36 }).map((_, i) => (
        <mesh key={`stud_${i}`} position={[0.56, 0.63, -7.0 + i * 0.4]} castShadow>
          <cylinderGeometry args={[0.035, 0.04, 0.02, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
      ))}

      {/* 4 Weathered Columns with Blue Lower Base, Electrical Boxes, Conduit & Roof Trusses */}
      {[-5.4, -1.8, 1.8, 5.4].map((cz, idx) => (
        <group key={`col_${idx}`} position={[-0.36, 0.6, cz]}>
          {/* Upper Concrete Column */}
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[0.2, 2.3, 0.2]} />
            <meshStandardMaterial map={concAlbedo} normalMap={concNormal} roughness={0.9} />
          </mesh>
          {/* Blue Painted Lower Column Base */}
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[0.22, 0.9, 0.22]} />
            <meshStandardMaterial {...steelBlue} />
          </mesh>
          {/* Yellow High-Voltage Electrical Box & Conduit on alternate columns */}
          {idx % 2 === 0 && (
            <>
              <mesh position={[0.12, 0.95, 0]}>
                <boxGeometry args={[0.06, 0.22, 0.16]} />
                <meshStandardMaterial color="#eab308" roughness={0.5} />
              </mesh>
              <mesh position={[0.11, 1.45, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 1.2, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.7} />
              </mesh>
            </>
          )}
          {/* Exposed Steel Roof Truss & Cross-Arm */}
          <mesh position={[0.26, 2.25, 0]} castShadow>
            <boxGeometry args={[1.65, 0.08, 0.08]} />
            <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.45} />
          </mesh>
          <mesh position={[0.26, 2.05, 0]} rotation={[0, 0, 0.22]}>
            <boxGeometry args={[1.1, 0.05, 0.05]} />
            <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Traditional Blue & Cream Striped Corrugated Metal Roof */}
      <mesh geometry={geos.roof} position={[-0.08, 2.94, 0]} rotation={[0, 0, -0.1]} castShadow>
        <meshStandardMaterial
          map={roofAlbedo}
          normalMap={roofNormal}
          normalScale={[0.85, 0.85]}
          roughnessMap={roofRough}
          roughness={0.8}
          metalness={0.35}
        />
      </mesh>

      {/* Fluorescent Tube Lights, Rotating Ceiling Fans & PA Speakers */}
      {[-3.6, 0, 3.6].map((fz, i) => (
        <group key={`eq_${i}`} position={[0.1, 2.78, fz]}>
          {/* Fluorescent Tube Light */}
          <mesh position={[0.2, 0, 0]}>
            <boxGeometry args={[0.06, 0.05, 1.1]} />
            <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={1.6} />
          </mesh>
          {/* Industrial Ceiling Fan */}
          <group position={[-0.12, -0.12, 0]} ref={(el) => (fanRefs.current[i] = el)}>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.16, 6]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
            {[0, 1, 2].map((b) => (
              <mesh key={b} rotation={[0, (b / 3) * Math.PI * 2, 0]} position={[0, 0, 0]}>
                <boxGeometry args={[0.56, 0.015, 0.08]} />
                <meshStandardMaterial color="#475569" metalness={0.6} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Stainless Steel 3-Seater Benches & Green KEEP CLEAN Dustbins */}
      {[-3.6, 3.6].map((bz, i) => (
        <group key={`bench_${i}`} position={[-0.22, 0.6, bz]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.32, 0.04, 1.25]} />
            <meshStandardMaterial {...stainlessSteel} />
          </mesh>
          <mesh position={[-0.14, 0.36, 0]} rotation={[0, 0, -0.15]} castShadow>
            <boxGeometry args={[0.04, 0.36, 1.25]} />
            <meshStandardMaterial {...stainlessSteel} />
          </mesh>
          {[-0.5, 0.5].map((lz, j) => (
            <mesh key={j} position={[0, 0.09, lz]}>
              <boxGeometry args={[0.28, 0.18, 0.05]} />
              <meshStandardMaterial {...stainlessSteel} />
            </mesh>
          ))}
        </group>
      ))}
      {[-1.5, 1.5].map((dz, i) => (
        <mesh key={`bin_${i}`} position={[-0.36, 0.85, dz]} castShadow>
          <cylinderGeometry args={[0.14, 0.12, 0.45, 8]} />
          <meshStandardMaterial color="#15803d" roughness={0.65} metalness={0.2} />
        </mesh>
      ))}

      {/* Back Safety Railing */}
      <mesh position={[-0.75, 1.05, 0]}>
        <boxGeometry args={[0.03, 0.03, 14.6]} />
        <meshStandardMaterial {...stainlessSteel} />
      </mesh>
      {[-6, -3, 0, 3, 6].map((rz, i) => (
        <mesh key={`rp_${i}`} position={[-0.75, 0.82, rz]}>
          <cylinderGeometry args={[0.025, 0.025, 0.48, 6]} />
          <meshStandardMaterial {...stainlessSteel} />
        </mesh>
      ))}

      {/* Bilingual Indian Railway Signage & Railway Clock */}
      <mesh position={[0.2, 2.38, -2.5]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[1.1, 0.55, 0.04]} />
        <meshStandardMaterial map={signs.plat1Tex} roughness={0.5} />
      </mesh>
      <mesh position={[0.2, 2.38, 2.5]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[1.0, 0.42, 0.04]} />
        <meshStandardMaterial map={signs.exitTex} roughness={0.5} />
      </mesh>
      <mesh position={[0.2, 2.38, 0]} rotation={[0, Math.PI / 2, Math.PI / 4]}>
        <boxGeometry args={[0.55, 0.55, 0.04]} />
        <meshStandardMaterial map={signs.stationTex} roughness={0.5} />
      </mesh>

      {/* Trackside Red/Green Signal Post */}
      <group position={[0.68, 0.6, -7.2]}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 2.4, 6]} />
          <meshStandardMaterial color="#334155" metalness={0.7} />
        </mesh>
        <mesh position={[0, 2.25, 0]}>
          <boxGeometry args={[0.16, 0.36, 0.14]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 2.33, 0.08]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.8} />
        </mesh>
        <mesh position={[0, 2.18, 0.08]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.4} />
        </mesh>
      </group>
    </group>
  );
}

let _sleeperDecalTex = null;
function getSleeperTopDecal() {
  if (_sleeperDecalTex) return _sleeperDecalTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4aea2';
  ctx.fillRect(0, 0, 512, 128);
  // Subtle concrete mottling
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(70,64,56,0.12)' : 'rgba(235,230,220,0.12)';
    ctx.fillRect((i * 73) % 512, (i * 37) % 128, 18, 10);
  }
  // Recessed rail-seat pads
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(90, 12, 62, 104);
  ctx.fillRect(360, 12, 62, 104);
  // Stamped "भारतीय रेल  INDIAN RAILWAYS" & "IR S-12"
  ctx.fillStyle = '#3b3630';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('भारतीय रेल', 256, 52);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('INDIAN RAILWAYS  •  IR S-12', 256, 82);
  _sleeperDecalTex = new THREE.CanvasTexture(c);
  _sleeperDecalTex.colorSpace = THREE.SRGBColorSpace;
  return _sleeperDecalTex;
}

function IndianRailwayTracks() {
  const sleeperRef = useRef();
  const clipRef = useRef();
  const stoneRef = useRef();
  const weedRef = useRef();

  const [
    balAlbedo,
    balNormal,
    balRough,
    balAO,
    slpAlbedo,
    slpNormal,
    slpRough,
    rustAlbedo,
    rustNormal,
    rustRough,
  ] = useTexture([
    '/textures/tracks/track_ballast_albedo.png',
    '/textures/tracks/track_ballast_normal.png',
    '/textures/tracks/track_ballast_roughness.png',
    '/textures/tracks/track_ballast_ao.png',
    '/textures/tracks/track_sleeper_albedo.png',
    '/textures/tracks/track_sleeper_normal.png',
    '/textures/tracks/track_sleeper_roughness.png',
    '/textures/tracks/track_rust_albedo.png',
    '/textures/tracks/track_rust_normal.png',
    '/textures/tracks/track_rust_roughness.png',
  ]);

  useMemo(() => {
    [balAlbedo, slpAlbedo, rustAlbedo].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [balNormal, balRough, balAO, slpNormal, slpRough, rustNormal, rustRough].forEach((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
    });
    [balAlbedo, balNormal, balRough, balAO].forEach((t) => t.repeat.set(2, 16));
  }, [balAlbedo, balNormal, balRough, balAO, slpAlbedo, slpNormal, slpRough, rustAlbedo, rustNormal, rustRough]);

  const sleeperDecal = useMemo(() => getSleeperTopDecal(), []);

  const geos = useMemo(() => {
    // Authentic railroad I-beam cross-section (foot + web + railhead)
    const rShape = new THREE.Shape();
    rShape.moveTo(-0.048, 0);
    rShape.lineTo(0.048, 0);
    rShape.lineTo(0.048, 0.016);
    rShape.lineTo(0.014, 0.026);
    rShape.lineTo(0.014, 0.068);
    rShape.lineTo(0.028, 0.075);
    rShape.lineTo(0.028, 0.095);
    rShape.lineTo(-0.028, 0.095);
    rShape.lineTo(-0.028, 0.075);
    rShape.lineTo(-0.014, 0.068);
    rShape.lineTo(-0.014, 0.026);
    rShape.lineTo(-0.048, 0.016);
    rShape.closePath();
    const railGeo = unwrapTrainBoxUVs(
      new THREE.ExtrudeGeometry(rShape, { depth: 43.5, bevelEnabled: false }),
      0.8
    );
    railGeo.translate(0, 0, -21.75);

    // Indian concrete sleeper (1.68 wide x 0.11 tall x 0.28 deep) with standard 0..1 UVs for top stamp
    const sleeperGeo = new THREE.BoxGeometry(1.68, 0.11, 0.26);

    return {
      railGeo,
      sleeperGeo,
      clipGeo: new THREE.TorusGeometry(0.045, 0.016, 6, 10, Math.PI * 1.4),
      stoneGeo: new THREE.DodecahedronGeometry(0.065, 0),
      weedGeo: new THREE.DodecahedronGeometry(0.09, 0),
    };
  }, []);

  React.useEffect(() => {
    const dummy = new THREE.Object3D();

    if (sleeperRef.current) {
      let idx = 0;
      for (let i = 0; i < 62; i++) {
        const sz = -24.5 + i * 0.7;
        [32.5, 34.5].forEach((sx) => {
          dummy.position.set(sx, 0.21, sz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          sleeperRef.current.setMatrixAt(idx++, dummy.matrix);
        });
      }
      sleeperRef.current.instanceMatrix.needsUpdate = true;
    }

    if (clipRef.current) {
      let idx = 0;
      for (let i = 0; i < 62; i++) {
        const sz = -24.5 + i * 0.7;
        [32.05, 32.95, 34.05, 34.95].forEach((rx) => {
          dummy.position.set(rx, 0.275, sz);
          dummy.rotation.set(Math.PI / 2, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          clipRef.current.setMatrixAt(idx++, dummy.matrix);
        });
      }
      clipRef.current.instanceMatrix.needsUpdate = true;
    }

    if (stoneRef.current) {
      for (let i = 0; i < 420; i++) {
        const hx = ((i * 73 + 19) % 100) / 100;
        const hz = ((i * 137 + 41) % 1000) / 1000;
        const sx = 31.35 + hx * 4.3;
        const sz = -24.5 + hz * 43.0;
        dummy.position.set(sx, 0.155 + (i % 3) * 0.012, sz);
        dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
        const sc = 0.7 + (i % 5) * 0.22;
        dummy.scale.set(sc * 1.2, sc * 0.75, sc);
        dummy.updateMatrix();
        stoneRef.current.setMatrixAt(i, dummy.matrix);
      }
      stoneRef.current.instanceMatrix.needsUpdate = true;
    }

    if (weedRef.current) {
      for (let i = 0; i < 32; i++) {
        const side = i % 2 === 0 ? 31.45 : 35.55;
        const sz = -23 + i * 1.32;
        dummy.position.set(side + Math.sin(i) * 0.15, 0.2, sz);
        dummy.rotation.set(0, i * 0.9, 0);
        const sc = 0.7 + (i % 3) * 0.35;
        dummy.scale.set(sc, sc * 1.2, sc);
        dummy.updateMatrix();
        weedRef.current.setMatrixAt(i, dummy.matrix);
      }
      weedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  return (
    <group name="IndianRailwayTracks">
      {/* Textured Crushed Ballast Bed */}
      <mesh position={[33.5, 0.08, -3]} receiveShadow>
        <boxGeometry args={[4.6, 0.16, 44]} />
        <meshStandardMaterial
          map={balAlbedo}
          normalMap={balNormal}
          normalScale={[1.0, 1.0]}
          roughnessMap={balRough}
          aoMap={balAO}
          aoMapIntensity={0.8}
          roughness={0.95}
        />
      </mesh>

      {/* 420 Instanced 3D Crushed Ballast Stones */}
      <instancedMesh ref={stoneRef} args={[geos.stoneGeo, null, 420]} frustumCulled={false} receiveShadow>
        <meshStandardMaterial color="#52525b" roughness={0.92} />
      </instancedMesh>

      {/* 32 Instanced Trackside Weeds */}
      <instancedMesh ref={weedRef} args={[geos.weedGeo, null, 32]} frustumCulled={false}>
        <meshStandardMaterial color="#3f6212" roughness={0.9} />
      </instancedMesh>

      {/* 124 Instanced Indian Railways Concrete Sleepers (stamped भारतीय रेल / IR S-12) */}
      <instancedMesh ref={sleeperRef} args={[geos.sleeperGeo, null, 124]} frustumCulled={false} castShadow receiveShadow>
        <meshStandardMaterial
          color="#e2ddd3"
          map={sleeperDecal}
          normalMap={slpNormal}
          normalScale={[0.75, 0.75]}
          roughnessMap={slpRough}
          roughness={0.92}
        />
      </instancedMesh>

      {/* 248 Instanced Rusted Pandrol E-Clip Fasteners */}
      <instancedMesh ref={clipRef} args={[geos.clipGeo, null, 248]} frustumCulled={false}>
        <meshStandardMaterial
          map={rustAlbedo}
          normalMap={rustNormal}
          roughnessMap={rustRough}
          roughness={0.82}
          metalness={0.55}
        />
      </instancedMesh>

      {/* 4 Continuous 3D I-Beam Steel Rails + Bright Polished Running Surfaces */}
      {[32.05, 32.95, 34.05, 34.95].map((rx, i) => (
        <group key={`rail3d_${i}`} position={[rx, 0.255, -3]}>
          <mesh geometry={geos.railGeo} castShadow>
            <meshStandardMaterial
              map={rustAlbedo}
              normalMap={rustNormal}
              roughnessMap={rustRough}
              roughness={0.78}
              metalness={0.62}
            />
          </mesh>
          <mesh position={[0, 0.097, 0]}>
            <boxGeometry args={[0.048, 0.008, 43.5]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function buildRoadLoopPath(points, cornerRadius = 1.6) {
  const path = new THREE.CurvePath();
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const vIn = new THREE.Vector3().subVectors(curr, prev);
    const vOut = new THREE.Vector3().subVectors(next, curr);
    const rIn = Math.min(cornerRadius, vIn.length() * 0.4);
    const rOut = Math.min(cornerRadius, vOut.length() * 0.4);

    const pStart = curr.clone().addScaledVector(vIn.normalize(), -rIn);
    const pEnd = curr.clone().addScaledVector(vOut.normalize(), rOut);

    const prevNext = points[(i + 1) % n];
    const nextAfter = points[(i + 2) % n];
    const vNextOut = new THREE.Vector3().subVectors(nextAfter, prevNext);
    const rNextIn = Math.min(cornerRadius, vOut.length() * 0.4, vNextOut.length() * 0.4);
    const pLineEnd = prevNext.clone().addScaledVector(vOut.clone().normalize(), -rNextIn);

    path.add(new THREE.QuadraticBezierCurve3(pStart, curr.clone(), pEnd));
    path.add(new THREE.LineCurve3(pEnd, pLineEnd));
  }
  return path;
}

export default function MumbaiTraffic({ visible, isNight = false }) {
  // Outer Lane (clockwise): stays strictly on asphalt roads (width 5.4..6.8)
  const outerLane = useMemo(
    () =>
      buildRoadLoopPath([
        new THREE.Vector3(-26.3, 0.2, 23.4),
        new THREE.Vector3(-26.3, 0.2, -25.2),
        new THREE.Vector3(5.3, 0.2, -25.2),
        new THREE.Vector3(5.3, 0.2, 23.4),
      ]),
    []
  );

  // Inner Lane (counter-clockwise): separated laterally by 2.6m so lanes never overlap
  const innerLane = useMemo(
    () =>
      buildRoadLoopPath([
        new THREE.Vector3(-23.7, 0.2, 20.6),
        new THREE.Vector3(2.7, 0.2, 20.6),
        new THREE.Vector3(2.7, 0.2, -22.8),
        new THREE.Vector3(-23.7, 0.2, -22.8),
      ]),
    []
  );

  // Curved Sea Link Approach Viaduct + Bridge Deck Shuttle (two separated lanes)
  const seaLinkCurve = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const rampCenter = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-25.0, 0.22, -30.5),
      new THREE.Vector3(-25.0, 0.64, -35.8),
      new THREE.Vector3(-28.8, 1.77, -40.5),
      new THREE.Vector3(-37.0, 3.27, -41.5),
      new THREE.Vector3(-46.0, 3.98, -41.5),
    ]);
    const offsetPoint = (t, lat) => {
      const p = rampCenter.getPointAt(t);
      const tan = rampCenter.getTangentAt(t);
      const flatTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
      const right = new THREE.Vector3().crossVectors(flatTan, up).normalize();
      return new THREE.Vector3(p.x + right.x * lat, p.y, p.z + right.z * lat);
    };

    const outPts = [];
    for (let i = 0; i <= 16; i++) outPts.push(offsetPoint(i / 16, -1.05));
    outPts.push(new THREE.Vector3(-77.5, 3.98, -40.45));

    const inPts = [];
    inPts.push(new THREE.Vector3(-77.5, 3.98, -42.55));
    for (let i = 16; i >= 0; i--) inPts.push(offsetPoint(i / 16, 1.05));

    return new THREE.CatmullRomCurve3([...outPts, ...inPts], true, 'centripetal', 0.2);
  }, []);

  const railCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(31, 0.12, 28),
          new THREE.Vector3(31, 0.12, -32),
          new THREE.Vector3(33, 0.12, -32),
          new THREE.Vector3(33, 0.12, 28),
        ],
        true
      ),
    []
  );

  const boatCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-56, 0, 32),
          new THREE.Vector3(-12, 0, 48),
          new THREE.Vector3(34, 0, 46),
          new THREE.Vector3(46, 0, 12),
          new THREE.Vector3(36, 0, 50),
          new THREE.Vector3(-52, 0, 48),
        ],
        true
      ),
    []
  );

  // Synchronized lane speeds + even spacing guarantee ZERO vehicle-to-vehicle overlap
  const fleet = useMemo(() => {
    const outerTypes = ['double-bus', 'taxi', 'bus', 'taxi', 'scooter', 'car'];
    const innerTypes = ['taxi', 'double-bus', 'scooter', 'taxi', 'bus'];
    const list = [];
    outerTypes.forEach((type, i) => {
      list.push({ type, curve: outerLane, speed: 0.025, offset: i / outerTypes.length });
    });
    innerTypes.forEach((type, i) => {
      list.push({ type, curve: innerLane, speed: 0.032, offset: i / innerTypes.length });
    });
    list.push({ type: 'taxi', curve: seaLinkCurve, speed: 0.038, offset: 0.1 });
    list.push({ type: 'car', curve: seaLinkCurve, speed: 0.038, offset: 0.6 });
    return list;
  }, [outerLane, innerLane, seaLinkCurve]);

  if (!visible) return null;

  return (
    <group name="MumbaiTraffic">
      {fleet.map((v, i) => (
        <AnimatedVehicle key={i} curve={v.curve} speed={v.speed} initialOffset={v.offset} type={v.type} isNight={isNight} />
      ))}

      {/* Authentic 3D Indian Broad-Gauge Railway Tracks, Platform & OHE Catenary */}
      <group name="RailwayEnvironment">
        <IndianRailwayTracks />
        <IndianRailwayPlatform />
        {/* Overhead OHE Catenary Masts & Contact Wires */}
        {[-21, -11, -1, 9, 17].map((oz, i) => (
          <group key={`ohe_${i}`} position={[35.9, 0, oz]}>
            <mesh position={[0, 1.5, 0]} castShadow>
              <boxGeometry args={[0.1, 3.0, 0.1]} />
              <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.4} />
            </mesh>
            <mesh position={[-2.4, 2.75, 0]}>
              <boxGeometry args={[4.8, 0.06, 0.06]} />
              <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.4} />
            </mesh>
          </group>
        ))}
        {[32.5, 34.5].map((wx, i) => (
          <mesh key={`wire_${i}`} position={[wx, 2.42, -3]}>
            <boxGeometry args={[0.02, 0.02, 43]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} />
          </mesh>
        ))}
      </group>
      <LocalTrain />

      {/* Harbour Ferries & Boats */}
      <AnimatedBoat curve={boatCurve} speed={0.018} initialOffset={0.1} />
      <AnimatedBoat curve={boatCurve} speed={0.016} initialOffset={0.45} />
      <AnimatedBoat curve={boatCurve} speed={0.02} initialOffset={0.78} />
    </group>
  );
}
