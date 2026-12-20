import React, { useMemo } from 'react';
import * as THREE from 'three';

let cachedAssets = null;

function buildSideLiveryTexture(flipX = false) {
  const W = 1024;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Lower red BEST body paint with subtle vertical panel seams
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#d91826');
  grad.addColorStop(0.55, '#c4101d');
  grad.addColorStop(1, '#9e0b16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle panel seams
  ctx.strokeStyle = 'rgba(40, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 128; x < W; x += 140) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, H - 8);
    ctx.stroke();
  }

  // Top yellow belt stripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 24, W, 3);

  ctx.save();
  if (flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }

  // White Mumbai landmark line-art illustrations (Gateway, CSMT, Skyline, Sea Link)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  const baseY = H - 22;

  // Gateway of India silhouette (left)
  ctx.beginPath();
  ctx.moveTo(150, baseY);
  ctx.lineTo(150, baseY - 125);
  ctx.lineTo(175, baseY - 125);
  ctx.lineTo(175, baseY - 148);
  ctx.lineTo(225, baseY - 148);
  ctx.lineTo(225, baseY - 125);
  ctx.lineTo(250, baseY - 125);
  ctx.lineTo(250, baseY);
  // Central arch
  ctx.moveTo(182, baseY);
  ctx.lineTo(182, baseY - 75);
  ctx.arc(200, baseY - 75, 18, Math.PI, 0, false);
  ctx.lineTo(218, baseY);
  // Side domes
  ctx.moveTo(154, baseY - 125);
  ctx.arc(163, baseY - 125, 9, Math.PI, 0, false);
  ctx.moveTo(228, baseY - 125);
  ctx.arc(237, baseY - 125, 9, Math.PI, 0, false);
  ctx.stroke();

  // CSMT & Towers silhouette (center-left)
  ctx.beginPath();
  ctx.moveTo(270, baseY);
  ctx.lineTo(270, baseY - 95);
  ctx.lineTo(295, baseY - 145);
  ctx.lineTo(320, baseY - 95);
  ctx.lineTo(355, baseY - 95);
  ctx.lineTo(355, baseY - 155);
  ctx.lineTo(380, baseY - 185);
  ctx.lineTo(405, baseY - 155);
  ctx.lineTo(405, baseY);
  ctx.stroke();

  // Bandra-Worli Sea Link cables (center-right)
  ctx.beginPath();
  ctx.moveTo(575, baseY);
  ctx.lineTo(625, baseY - 165);
  ctx.lineTo(655, baseY);
  ctx.moveTo(685, baseY);
  ctx.lineTo(725, baseY - 135);
  ctx.lineTo(750, baseY);
  ctx.moveTo(555, baseY - 40);
  ctx.lineTo(785, baseY - 40);
  for (let i = 0; i < 6; i++) {
    ctx.moveTo(625, baseY - 150 + i * 14);
    ctx.lineTo(565 + i * 10, baseY - 40);
    ctx.moveTo(625, baseY - 150 + i * 14);
    ctx.lineTo(675 - i * 8, baseY - 40);
  }
  ctx.stroke();

  // Twin diagonal white stripes at rear corner
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(855, H);
  ctx.lineTo(915, 46);
  ctx.lineTo(942, 46);
  ctx.lineTo(882, H);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(900, H);
  ctx.lineTo(960, 46);
  ctx.lineTo(987, 46);
  ctx.lineTo(927, H);
  ctx.closePath();
  ctx.fill();

  // White oval badge with red "बेस्ट"
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(495, 192, 62, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#c8101c';
  ctx.font = 'bold 38px "Segoe UI", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('बेस्ट', 495, 195);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildHeaderTextTexture(leftText, rightText) {
  const W = 1024;
  const H = 96;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftText, 48, H / 2);

  ctx.textAlign = 'right';
  ctx.fillText(rightText, W - 48, H / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDestinationTexture(text) {
  const W = 512;
  const H = 96;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 42px "Consolas", "Segoe UI", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSeatFabricTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#facc15' : i % 3 === 1 ? '#60a5fa' : '#ef4444';
    ctx.fillRect((i * 37) % S, (i * 61) % S, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function getBestBusAssets() {
  if (cachedAssets) return cachedAssets;

  cachedAssets = {
    sideLeftTex: buildSideLiveryTexture(false),
    sideRightTex: buildSideLiveryTexture(true),
    headerTex: buildHeaderTextTexture('⚡ 100% Electric', 'AC Electric Bus ❄'),
    frontDestTex: buildDestinationTexture('A-115  Colaba Depot'),
    rearDestTex: buildDestinationTexture('A-115'),
    seatTex: buildSeatFabricTexture(),
  };
  return cachedAssets;
}

export default function BestElectricBus({ isNight }) {
  const assets = useMemo(() => getBestBusAssets(), []);

  const wheelCoords = [
    [-0.81, 0.28, 1.38],
    [0.81, 0.28, 1.38],
    [-0.81, 0.28, -1.38],
    [0.81, 0.28, -1.38],
  ];

  return (
    <group name="BestACElectricBus">
      {/* Dark Structural Undercarriage & Axle Beams */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[1.52, 0.14, 4.28]} />
        <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.35} />
      </mesh>

      {/* Anti-Slip Interior Floor */}
      <mesh position={[0, 0.37, 0]} receiveShadow>
        <boxGeometry args={[1.64, 0.05, 4.22]} />
        <meshStandardMaterial color="#334155" roughness={0.92} />
      </mesh>

      {/* Lower Red Painted Body Shell (Front & Rear Bulkheads + Lower Side Skirts) */}
      <mesh position={[0, 0.61, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.72, 0.46, 4.42]} />
        <meshPhysicalMaterial
          color="#c8101c"
          roughness={0.28}
          metalness={0.18}
          clearcoat={0.72}
          clearcoatRoughness={0.2}
        />
      </mesh>

      {/* Left & Right BEST Livery Side Panels (Landmarks, बेस्ट, Yellow Belt, Stripes) */}
      <mesh position={[-0.865, 0.63, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.38, 0.48]} />
        <meshPhysicalMaterial
          map={assets.sideLeftTex}
          roughness={0.3}
          metalness={0.15}
          clearcoat={0.65}
        />
      </mesh>
      <mesh position={[0.865, 0.63, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.38, 0.48]} />
        <meshPhysicalMaterial
          map={assets.sideRightTex}
          roughness={0.3}
          metalness={0.15}
          clearcoat={0.65}
        />
      </mesh>

      {/* Interior Blue Passenger Seats (4 rows x 2 sides, visible through tinted windows) */}
      {[-1.55, -0.85, 0.35, 1.05].map((sz, rIdx) => (
        <React.Fragment key={`seats_${rIdx}`}>
          {[-0.52, 0.52].map((sx, sIdx) => (
            <group key={`seat_${rIdx}_${sIdx}`} position={[sx, 0.56, sz]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.42, 0.14, 0.34]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.24, -0.14]}>
                <boxGeometry args={[0.42, 0.38, 0.08]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}

      {/* Interior Yellow Grab Rails & Overhead Handrails */}
      {[-0.32, 0.32].map((hx, i) => (
        <mesh key={`hrail_${i}`} position={[hx, 1.48, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 3.6, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} metalness={0.25} />
        </mesh>
      ))}
      {[-1.2, -0.2, 0.8, 1.55].map((pz, i) => (
        <mesh key={`vpole_${i}`} position={[0.28, 0.96, pz]}>
          <cylinderGeometry args={[0.015, 0.015, 1.12, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} metalness={0.25} />
        </mesh>
      ))}

      {/* Subtle Warm-White Interior LED Strip */}
      <mesh position={[0, 1.62, 0]}>
        <boxGeometry args={[0.26, 0.03, 3.8]} />
        <meshStandardMaterial
          color="#fef9c3"
          emissive="#fde68a"
          emissiveIntensity={isNight ? 1.15 : 0.25}
        />
      </mesh>

      {/* Black Tinted Panoramic Side & Front Glass */}
      <mesh position={[0, 1.24, 0.02]}>
        <boxGeometry args={[1.71, 0.72, 4.34]} />
        <meshPhysicalMaterial
          color="#0a101a"
          roughness={0.08}
          metalness={0.55}
          clearcoat={1.0}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Side Window Mullions / Vertical Frames */}
      {[-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].map((wz, i) => (
        <mesh key={`mull_${i}`} position={[0, 1.24, wz]}>
          <boxGeometry args={[1.735, 0.73, 0.045]} />
          <meshStandardMaterial color="#0f172a" roughness={0.55} />
        </mesh>
      ))}

      {/* Automatic Sliding / Bi-Fold Passenger Doors (Kerbside +X: Front & Center) */}
      {[1.58, -0.18].map((dz, i) => (
        <group key={`door_${i}`} position={[0.865, 1.02, dz]}>
          <mesh>
            <boxGeometry args={[0.03, 1.24, 0.62]} />
            <meshStandardMaterial color="#111827" roughness={0.45} />
          </mesh>
          <mesh position={[0.012, 0.04, 0]}>
            <boxGeometry args={[0.015, 1.04, 0.48]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.1} metalness={0.6} transparent opacity={0.75} />
          </mesh>
          {/* Yellow interior door grab bar */}
          <mesh position={[-0.02, -0.05, 0]}>
            <boxGeometry args={[0.015, 0.52, 0.03]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Upper Black Header Band with "100% Electric" & "AC Electric Bus" */}
      <mesh position={[-0.864, 1.66, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.36, 0.16]} />
        <meshStandardMaterial map={assets.headerTex} roughness={0.35} />
      </mesh>
      <mesh position={[0.864, 1.66, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.36, 0.16]} />
        <meshStandardMaterial map={assets.headerTex} roughness={0.35} />
      </mesh>

      {/* Aerodynamic Front Cabin Nose (+Z) */}
      <mesh position={[0, 1.67, 2.215]}>
        <boxGeometry args={[1.66, 0.18, 0.04]} />
        <meshStandardMaterial color="#c8101c" roughness={0.3} />
      </mesh>
      {/* Front Amber LED Destination Display ("A-115 Colaba Depot") */}
      <mesh position={[0, 1.66, 2.238]}>
        <planeGeometry args={[1.18, 0.14]} />
        <meshStandardMaterial
          map={assets.frontDestTex}
          emissive="#f59e0b"
          emissiveMap={assets.frontDestTex}
          emissiveIntensity={1.1}
        />
      </mesh>
      {/* Front Curved Windshield Wipers */}
      {[-0.36, 0.36].map((wx, i) => (
        <mesh key={`wiper_${i}`} position={[wx, 0.94, 2.225]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.42, 0.02, 0.02]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
      ))}
      {/* Front Bumper, Lower Grille, White Trim & EV Number Plate */}
      <mesh position={[0, 0.42, 2.22]} castShadow>
        <boxGeometry args={[1.7, 0.22, 0.08]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.38, 2.265]}>
        <boxGeometry args={[0.72, 0.1, 0.02]} />
        <meshStandardMaterial color="#111827" roughness={0.8} />
      </mesh>
      {/* Green EV Registration Plate */}
      <mesh position={[0, 0.48, 2.266]}>
        <boxGeometry args={[0.34, 0.075, 0.015]} />
        <meshStandardMaterial color="#15803d" roughness={0.45} />
      </mesh>
      {/* Side Rear-View Mirrors */}
      {[-0.92, 0.92].map((mx, i) => (
        <group key={`mirror_${i}`} position={[mx, 1.38, 2.18]}>
          <mesh position={[mx > 0 ? -0.04 : 0.04, 0, -0.05]}>
            <boxGeometry args={[0.1, 0.025, 0.1]} />
            <meshStandardMaterial color="#111827" roughness={0.6} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.04, 0.18, 0.08]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Front Headlights & Amber Indicators */}
      {[-0.64, 0.64].map((lx, i) => (
        <React.Fragment key={`lights_${i}`}>
          <mesh position={[lx, 0.48, 2.24]}>
            <boxGeometry args={[0.2, 0.11, 0.05]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={isNight ? 1.8 : 0.45}
            />
          </mesh>
          {/* Rear Tail-Light Cluster */}
          <mesh position={[lx, 0.68, -2.23]}>
            <boxGeometry args={[0.12, 0.34, 0.05]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={1.1}
            />
          </mesh>
        </React.Fragment>
      ))}

      {/* Rear Destination Display & Rear Ventilation Grille (-Z) */}
      <mesh position={[0, 1.56, -2.225]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.72, 0.13]} />
        <meshStandardMaterial
          map={assets.rearDestTex}
          emissive="#f59e0b"
          emissiveMap={assets.rearDestTex}
          emissiveIntensity={1.0}
        />
      </mesh>
      <mesh position={[0, 0.56, -2.225]}>
        <boxGeometry args={[0.92, 0.24, 0.03]} />
        <meshStandardMaterial color="#1f2937" roughness={0.85} />
      </mesh>

      {/* GRP Roof Shell & Red-White Contoured Roof Fairings */}
      <mesh position={[0, 1.77, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.68, 0.08, 4.38]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.65} />
      </mesh>
      {[-0.81, 0.81].map((rx, i) => (
        <mesh key={`rfair_${i}`} position={[rx, 1.82, -0.1]} castShadow>
          <boxGeometry args={[0.09, 0.08, 3.85]} />
          <meshStandardMaterial color="#c8101c" roughness={0.35} />
        </mesh>
      ))}

      {/* Roof-Mounted White AC Pod with Dual Condenser Fans */}
      <group position={[0, 1.88, -0.15]}>
        <mesh castShadow>
          <boxGeometry args={[1.18, 0.16, 1.85]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
        </mesh>
        {[-0.42, 0.42].map((fz, i) => (
          <mesh key={`acfan_${i}`} position={[0, 0.085, fz]} rotation={[-Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.02, 16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} metalness={0.3} />
          </mesh>
        ))}
      </group>
      {/* Rear Roof Electrical Inverter Pod */}
      <mesh position={[0, 1.86, -1.48]} castShadow>
        <boxGeometry args={[1.05, 0.12, 0.72]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>

      {/* Independent Movable 3D Wheels (Rubber Tyres + 10-Lug Alloy Rims) */}
      {wheelCoords.map(([wx, wy, wz], idx) => (
        <group key={idx} position={[wx, wy, wz]} name="wheel">
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.19, 18]} />
            <meshStandardMaterial color="#111827" roughness={0.88} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.17, 0.17, 0.2, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.26} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.215, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
