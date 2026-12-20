import React, { useMemo } from 'react';
import * as THREE from 'three';

let cachedDDAssets = null;

function buildDDSideLivery(flipX = false) {
  const W = 1024;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Iconic BEST deep red metallic paint
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#dc1422');
  grad.addColorStop(0.55, '#c20f1c');
  grad.addColorStop(1, '#990a14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical panel seams
  ctx.strokeStyle = 'rgba(40, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 120; x < W; x += 135) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, H - 8);
    ctx.stroke();
  }

  // Thin yellow belt stripe along top edge
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 4, W, 10);

  ctx.save();
  if (flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }

  // White Mumbai landmark line-art (Gateway, CSMT, Skyline, Bandra-Worli Sea Link)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  const baseY = H - 18;

  // Gateway of India
  ctx.beginPath();
  ctx.moveTo(145, baseY);
  ctx.lineTo(145, baseY - 105);
  ctx.lineTo(170, baseY - 105);
  ctx.lineTo(170, baseY - 128);
  ctx.lineTo(220, baseY - 128);
  ctx.lineTo(220, baseY - 105);
  ctx.lineTo(245, baseY - 105);
  ctx.lineTo(245, baseY);
  ctx.moveTo(178, baseY);
  ctx.lineTo(178, baseY - 62);
  ctx.arc(195, baseY - 62, 17, Math.PI, 0, false);
  ctx.lineTo(212, baseY);
  ctx.stroke();

  // CSMT & Towers
  ctx.beginPath();
  ctx.moveTo(265, baseY);
  ctx.lineTo(265, baseY - 82);
  ctx.lineTo(290, baseY - 125);
  ctx.lineTo(315, baseY - 82);
  ctx.lineTo(350, baseY - 82);
  ctx.lineTo(350, baseY - 135);
  ctx.lineTo(375, baseY - 160);
  ctx.lineTo(400, baseY - 135);
  ctx.lineTo(400, baseY);
  ctx.stroke();

  // Bandra-Worli Sea Link
  ctx.beginPath();
  ctx.moveTo(570, baseY);
  ctx.lineTo(620, baseY - 145);
  ctx.lineTo(650, baseY);
  ctx.moveTo(680, baseY);
  ctx.lineTo(720, baseY - 118);
  ctx.lineTo(745, baseY);
  ctx.moveTo(550, baseY - 34);
  ctx.lineTo(780, baseY - 34);
  for (let i = 0; i < 6; i++) {
    ctx.moveTo(620, baseY - 130 + i * 12);
    ctx.lineTo(560 + i * 10, baseY - 34);
    ctx.moveTo(620, baseY - 130 + i * 12);
    ctx.lineTo(670 - i * 8, baseY - 34);
  }
  ctx.stroke();

  // White oval badge with red "बेस्ट"
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(490, 155, 58, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#c8101c';
  ctx.font = 'bold 36px "Segoe UI", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('बेस्ट', 490, 158);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildDDUpperHeaderTex() {
  const W = 1024;
  const H = 80;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0b111c';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚡ 100% Electric', 48, H / 2);

  ctx.textAlign = 'right';
  ctx.fillText('❄ AC Double Decker', W - 48, H / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDDRearTex() {
  const W = 512;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#c20f1c';
  ctx.fillRect(0, 0, W, H);

  // Upper rear window
  ctx.fillStyle = '#0b111c';
  ctx.fillRect(54, 48, W - 108, 128);

  // White oval "बेस्ट"
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(W / 2, 232, 56, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8101c';
  ctx.font = 'bold 34px "Segoe UI", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('बेस्ट', W / 2, 235);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BEST', W / 2, 290);

  // Rear ventilation louvers
  ctx.fillStyle = '#1f2937';
  for (let y = 335; y < 445; y += 16) {
    ctx.fillRect(105, y, W - 210, 8);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AC Electric ❄', W / 2, 492);
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('100% Electric', W / 2, 534);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDestTex(text) {
  const W = 512;
  const H = 88;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 38px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSeatTex() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e3a8a';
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

function getDoubleDeckerAssets() {
  if (cachedDDAssets) return cachedDDAssets;
  cachedDDAssets = {
    sideLeftTex: buildDDSideLivery(false),
    sideRightTex: buildDDSideLivery(true),
    upperHeaderTex: buildDDUpperHeaderTex(),
    rearTex: buildDDRearTex(),
    frontDestTex: buildDestTex('A-137  Colaba Depot'),
    seatTex: buildSeatTex(),
  };
  return cachedDDAssets;
}

export default function BestDoubleDeckerBus({ isNight }) {
  const assets = useMemo(() => getDoubleDeckerAssets(), []);

  // Authentic tri-axle (6-wheel) layout: front axle + tandem rear axles
  const wheelCoords = [
    [-0.82, 0.28, 1.46],
    [0.82, 0.28, 1.46],
    [-0.82, 0.28, -1.12],
    [0.82, 0.28, -1.12],
    [-0.82, 0.28, -1.78],
    [0.82, 0.28, -1.78],
  ];

  return (
    <group name="BestDoubleDeckerElectricBus">
      {/* Dark Structural Undercarriage & Tri-Axle Frame */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[1.54, 0.14, 4.48]} />
        <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.35} />
      </mesh>

      {/* Lower Deck Anti-Slip Floor */}
      <mesh position={[0, 0.37, 0]} receiveShadow>
        <boxGeometry args={[1.68, 0.05, 4.42]} />
        <meshStandardMaterial color="#334155" roughness={0.92} />
      </mesh>

      {/* Lower Red Painted Body Skirt */}
      <mesh position={[0, 0.61, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.46, 4.62]} />
        <meshPhysicalMaterial
          color="#c4101d"
          roughness={0.28}
          metalness={0.18}
          clearcoat={0.75}
          clearcoatRoughness={0.18}
        />
      </mesh>

      {/* Left & Right Lower BEST Livery Panels (Landmarks, बेस्ट, Yellow Belt) */}
      <mesh position={[-0.885, 0.62, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.58, 0.46]} />
        <meshPhysicalMaterial map={assets.sideLeftTex} roughness={0.3} metalness={0.15} clearcoat={0.65} />
      </mesh>
      <mesh position={[0.885, 0.62, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.58, 0.46]} />
        <meshPhysicalMaterial map={assets.sideRightTex} roughness={0.3} metalness={0.15} clearcoat={0.65} />
      </mesh>

      {/* Lower Deck Interior: Blue Seats, Yellow Grab Poles & Angled Staircase */}
      {[-1.55, -0.85, 0.35, 1.05].map((sz, rIdx) => (
        <React.Fragment key={`ld_seats_${rIdx}`}>
          {[-0.54, 0.54].map((sx, sIdx) => (
            <group key={`ld_seat_${rIdx}_${sIdx}`} position={[sx, 0.54, sz]}>
              <mesh>
                <boxGeometry args={[0.4, 0.12, 0.32]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.22, -0.13]}>
                <boxGeometry args={[0.4, 0.34, 0.08]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}
      {/* Staircase to Upper Deck (visible through left/mid windows) */}
      <mesh position={[-0.45, 1.05, -0.35]} rotation={[0.55, 0, 0]}>
        <boxGeometry args={[0.48, 0.12, 1.25]} />
        <meshStandardMaterial color="#475569" roughness={0.85} />
      </mesh>
      {/* Lower Deck Yellow Handrails & Vertical Poles */}
      {[-0.3, 0.3].map((hx, i) => (
        <mesh key={`ld_rail_${i}`} position={[hx, 1.42, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 3.8, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} />
        </mesh>
      ))}
      {[-1.2, -0.15, 0.85, 1.65].map((pz, i) => (
        <mesh key={`ld_pole_${i}`} position={[0.28, 0.94, pz]}>
          <cylinderGeometry args={[0.015, 0.015, 1.08, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} />
        </mesh>
      ))}

      {/* Lower Deck Black Tinted Panoramic Glass */}
      <mesh position={[0, 1.16, 0.02]}>
        <boxGeometry args={[1.75, 0.64, 4.54]} />
        <meshPhysicalMaterial
          color="#0a101a"
          roughness={0.08}
          metalness={0.55}
          clearcoat={1.0}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Lower Deck Vertical Window Mullions */}
      {[-1.85, -1.15, -0.45, 0.25, 0.95, 1.65].map((wz, i) => (
        <mesh key={`ld_mull_${i}`} position={[0, 1.16, wz]}>
          <boxGeometry args={[1.775, 0.65, 0.045]} />
          <meshStandardMaterial color="#0f172a" roughness={0.55} />
        </mesh>
      ))}

      {/* Automatic Kerbside Passenger Door (+X Front) */}
      <group position={[0.885, 0.96, 1.68]}>
        <mesh>
          <boxGeometry args={[0.03, 1.12, 0.64]} />
          <meshStandardMaterial color="#111827" roughness={0.45} />
        </mesh>
        <mesh position={[0.012, 0.04, 0]}>
          <boxGeometry args={[0.015, 0.94, 0.5]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.1} metalness={0.6} transparent opacity={0.75} />
        </mesh>
        <mesh position={[-0.02, -0.04, 0]}>
          <boxGeometry args={[0.015, 0.46, 0.03]} />
          <meshStandardMaterial color="#facc15" roughness={0.4} />
        </mesh>
      </group>

      {/* Red Inter-Deck Structural Belt (Separates Lower & Upper Floors) */}
      <mesh position={[0, 1.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.77, 0.18, 4.64]} />
        <meshPhysicalMaterial color="#c4101d" roughness={0.28} metalness={0.18} clearcoat={0.72} />
      </mesh>
      {/* Front Inter-Deck Amber LED Destination Display ("A-137 Colaba Depot") */}
      <mesh position={[0, 1.56, 2.325]}>
        <planeGeometry args={[1.24, 0.14]} />
        <meshStandardMaterial
          map={assets.frontDestTex}
          emissive="#f59e0b"
          emissiveMap={assets.frontDestTex}
          emissiveIntensity={1.15}
        />
      </mesh>

      {/* Upper Deck Anti-Slip Floor */}
      <mesh position={[0, 1.66, 0]} receiveShadow>
        <boxGeometry args={[1.68, 0.04, 4.44]} />
        <meshStandardMaterial color="#334155" roughness={0.92} />
      </mesh>

      {/* Upper Deck Interior: Blue Seats, Yellow Handrails & Ceiling LED Strip */}
      {[-1.75, -1.05, -0.35, 0.35, 1.05, 1.75].map((sz, rIdx) => (
        <React.Fragment key={`ud_seats_${rIdx}`}>
          {[-0.54, 0.54].map((sx, sIdx) => (
            <group key={`ud_seat_${rIdx}_${sIdx}`} position={[sx, 1.82, sz]}>
              <mesh>
                <boxGeometry args={[0.4, 0.12, 0.32]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.22, -0.13]}>
                <boxGeometry args={[0.4, 0.34, 0.08]} />
                <meshStandardMaterial map={assets.seatTex} roughness={0.85} />
              </mesh>
            </group>
          ))}
        </React.Fragment>
      ))}
      {[-0.3, 0.3].map((hx, i) => (
        <mesh key={`ud_rail_${i}`} position={[hx, 2.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 4.0, 6]} />
          <meshStandardMaterial color="#facc15" roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 2.52, 0]}>
        <boxGeometry args={[0.28, 0.025, 4.0]} />
        <meshStandardMaterial color="#fef9c3" emissive="#fde68a" emissiveIntensity={isNight ? 1.15 : 0.25} />
      </mesh>

      {/* Upper Deck Black Tinted Panoramic Glass */}
      <mesh position={[0, 2.08, 0.02]}>
        <boxGeometry args={[1.75, 0.78, 4.54]} />
        <meshPhysicalMaterial
          color="#0a101a"
          roughness={0.08}
          metalness={0.55}
          clearcoat={1.0}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Upper Deck Vertical Window Mullions */}
      {[-1.85, -1.15, -0.45, 0.25, 0.95, 1.65].map((wz, i) => (
        <mesh key={`ud_mull_${i}`} position={[0, 2.08, wz]}>
          <boxGeometry args={[1.775, 0.79, 0.045]} />
          <meshStandardMaterial color="#0f172a" roughness={0.55} />
        </mesh>
      ))}

      {/* Upper Deck Header Graphics ("100% Electric" & "AC Double Decker") */}
      <mesh position={[-0.88, 2.43, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4.48, 0.14]} />
        <meshStandardMaterial map={assets.upperHeaderTex} roughness={0.35} />
      </mesh>
      <mesh position={[0.88, 2.43, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4.48, 0.14]} />
        <meshStandardMaterial map={assets.upperHeaderTex} roughness={0.35} />
      </mesh>

      {/* Red Roof Crown & Roof-Mounted AC / Battery Cooling Units */}
      <mesh position={[0, 2.57, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.16, 4.6]} />
        <meshPhysicalMaterial color="#c4101d" roughness={0.28} metalness={0.18} clearcoat={0.72} />
      </mesh>
      <group position={[0, 2.71, -0.1]}>
        <mesh castShadow>
          <boxGeometry args={[1.18, 0.14, 1.95]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
        </mesh>
        {[-0.45, 0.45].map((fz, i) => (
          <mesh key={`dd_acfan_${i}`} position={[0, 0.075, fz]} rotation={[-Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.26, 0.26, 0.02, 16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} metalness={0.3} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 2.69, -1.55]} castShadow>
        <boxGeometry args={[1.08, 0.11, 0.78]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>

      {/* Front Bumper, Headlights, Wipers, Mirrors & Rear Bulkhead */}
      <mesh position={[0, 0.42, 2.32]} castShadow>
        <boxGeometry args={[1.74, 0.22, 0.08]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.48, 2.365]}>
        <boxGeometry args={[0.36, 0.075, 0.015]} />
        <meshStandardMaterial color="#15803d" roughness={0.45} />
      </mesh>
      {[-0.36, 0.36].map((wx, i) => (
        <mesh key={`dd_wiper_${i}`} position={[wx, 0.9, 2.32]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.4, 0.02, 0.02]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
      ))}
      {[-0.94, 0.94].map((mx, i) => (
        <group key={`dd_mirror_${i}`} position={[mx, 1.38, 2.28]}>
          <mesh position={[mx > 0 ? -0.04 : 0.04, 0, -0.05]}>
            <boxGeometry args={[0.1, 0.025, 0.1]} />
            <meshStandardMaterial color="#111827" roughness={0.6} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.04, 0.2, 0.08]} />
            <meshStandardMaterial color="#111827" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {[-0.64, 0.64].map((lx, i) => (
        <React.Fragment key={`dd_lights_${i}`}>
          <mesh position={[lx, 0.48, 2.34]}>
            <boxGeometry args={[0.22, 0.11, 0.05]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={isNight ? 1.85 : 0.45}
            />
          </mesh>
          <mesh position={[lx, 0.72, -2.33]}>
            <boxGeometry args={[0.12, 0.38, 0.05]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.15} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Rear BEST Bulkhead Texture (-Z) */}
      <mesh position={[0, 1.48, -2.322]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.74, 2.08]} />
        <meshPhysicalMaterial map={assets.rearTex} roughness={0.32} clearcoat={0.55} />
      </mesh>

      {/* 6 Independent Tri-Axle 3D Wheels */}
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
