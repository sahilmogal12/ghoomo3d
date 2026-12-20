import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { Howl } from 'howler';
import { LANDMARKS } from '../data/landmarks.js';
import FloatingIsland from './FloatingIsland.jsx';
import Landmarks from './Landmarks.jsx';
import MumbaiTraffic from './MumbaiTraffic.jsx';

const DEFAULT_CAM = { pos: [34, 28, 70], target: [-2, 4, 4] };

function ProximityAudio() {
  const { camera } = useThree();
  const howlsRef = useRef({});
  const volumesRef = useRef({});
  const unlockedRef = useRef(false);

  useEffect(() => {
    const unlock = () => {
      unlockedRef.current = true;
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('wheel', unlock, { once: true });

    const uniqueFiles = [...new Set(LANDMARKS.map((lm) => lm.audioFile).filter(Boolean))];
    uniqueFiles.forEach((file) => {
      howlsRef.current[file] = new Howl({
        src: [file],
        loop: true,
        volume: 0,
        preload: true,
      });
      volumesRef.current[file] = 0;
    });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('wheel', unlock);
      Object.values(howlsRef.current).forEach((h) => h.unload());
      howlsRef.current = {};
      volumesRef.current = {};
    };
  }, []);

  useFrame((_, delta) => {
    if (!unlockedRef.current) return;
    const camPos = camera.position;
    const minDist = 24;
    const maxDist = 56;
    const maxVol = 0.55;
    const targetVols = {};

    for (const lm of LANDMARKS) {
      if (!lm.audioFile) continue;
      const dx = camPos.x - lm.position[0];
      const dy = camPos.y - lm.position[1];
      const dz = camPos.z - lm.position[2];
      const dist = Math.hypot(dx, dy, dz);
      const t = 1 - THREE.MathUtils.clamp((dist - minDist) / (maxDist - minDist), 0, 1);
      const vol = t * t * maxVol;
      if ((targetVols[lm.audioFile] || 0) < vol) {
        targetVols[lm.audioFile] = vol;
      }
    }

    const lerpAmt = Math.min(1, delta * 3.5);
    for (const [file, howl] of Object.entries(howlsRef.current)) {
      const target = targetVols[file] || 0;
      const current = volumesRef.current[file] || 0;
      const next = current + (target - current) * lerpAmt;
      volumesRef.current[file] = next;

      if (next > 0.01) {
        if (!howl.playing()) howl.play();
        howl.volume(next);
      } else if (howl.playing()) {
        howl.volume(0);
        howl.pause();
      }
    }
  });

  return null;
}

function ResponsiveCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    // Widen FOV slightly on narrow portrait phones (iPhone/Android) so the island stays framed
    const targetFov = aspect < 0.75 ? 58 : aspect < 1.0 ? 50 : aspect > 2.0 ? 38 : 40;
    if (camera.fov !== targetFov) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

  return null;
}

function CameraRig({ selectedLandmark, resetTrigger, zoomDelta, controlMode, autoRotate }) {
  const { camera } = useThree();
  const controlsRef = useRef();

  useEffect(() => {
    if (!selectedLandmark || !controlsRef.current) return;
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controlsRef.current.target);

    gsap.to(camera.position, {
      x: selectedLandmark.cameraPos[0],
      y: selectedLandmark.cameraPos[1],
      z: selectedLandmark.cameraPos[2],
      duration: 1.35,
      ease: 'power3.inOut',
    });
    gsap.to(controlsRef.current.target, {
      x: selectedLandmark.cameraTarget[0],
      y: selectedLandmark.cameraTarget[1],
      z: selectedLandmark.cameraTarget[2],
      duration: 1.35,
      ease: 'power3.inOut',
    });
  }, [selectedLandmark, camera]);

  useEffect(() => {
    if (!resetTrigger || !controlsRef.current) return;
    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(controlsRef.current.target);

    gsap.to(camera.position, {
      x: DEFAULT_CAM.pos[0],
      y: DEFAULT_CAM.pos[1],
      z: DEFAULT_CAM.pos[2],
      duration: 1.1,
      ease: 'power2.inOut',
    });
    gsap.to(controlsRef.current.target, {
      x: DEFAULT_CAM.target[0],
      y: DEFAULT_CAM.target[1],
      z: DEFAULT_CAM.target[2],
      duration: 1.1,
      ease: 'power2.inOut',
    });
  }, [resetTrigger, camera]);

  useEffect(() => {
    if (!zoomDelta || !controlsRef.current) return;
    const dir = new THREE.Vector3().subVectors(camera.position, controlsRef.current.target);
    dir.multiplyScalar(zoomDelta.factor);
    const nextPos = new THREE.Vector3().addVectors(controlsRef.current.target, dir);
    gsap.to(camera.position, {
      x: nextPos.x,
      y: nextPos.y,
      z: nextPos.z,
      duration: 0.45,
      ease: 'power2.out',
    });
  }, [zoomDelta, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={0.7}
      zoomSpeed={0.9}
      panSpeed={0.8}
      minDistance={16}
      maxDistance={150}
      maxPolarAngle={Math.PI * 0.49}
      autoRotate={autoRotate}
      autoRotateSpeed={0.8}
      mouseButtons={{
        LEFT: controlMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
      touches={{
        ONE: controlMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
    />
  );
}

export default function MumbaiExperience({
  selectedLandmark,
  onSelectLandmark,
  isNight,
  autoRotate,
  controlMode,
  resetTrigger,
  zoomDelta,
  showLayers,
  onSceneReady,
}) {
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 820 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));

  return (
    <Canvas
      shadows={isMobile ? true : 'percentage'}
      dpr={isMobile ? [1, 1.35] : [1, 2]}
      camera={{ position: DEFAULT_CAM.pos, fov: 40, near: 0.5, far: 500 }}
      gl={{
        antialias: !isMobile,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      onCreated={() => onSceneReady?.()}
      onPointerMissed={() => onSelectLandmark(null)}
    >
      <color attach="background" args={[isNight ? '#070b14' : '#d5e0ea']} />
      <fog attach="fog" args={[isNight ? '#070b14' : '#d5e0ea', 105, 250]} />

      <ambientLight intensity={isNight ? 0.2 : 0.26} color={isNight ? '#93c5fd' : '#fff4e4'} />
      <hemisphereLight
        args={[isNight ? '#38bdf8' : '#e6f1fb', isNight ? '#1e293b' : '#6e5f4f', isNight ? 0.45 : 0.68]}
      />
      <directionalLight
        position={[-58, 44, 52]}
        intensity={isNight ? 1.3 : 3.15}
        color={isNight ? '#b8d4ff' : '#ffdfb0'}
        castShadow
        shadow-mapSize={isMobile ? [1024, 1024] : [4096, 4096]}
        shadow-radius={isMobile ? 2 : 3.5}
        shadow-camera-near={10}
        shadow-camera-far={200}
        shadow-camera-left={-65}
        shadow-camera-right={65}
        shadow-camera-top={65}
        shadow-camera-bottom={-65}
        shadow-bias={-0.0002}
        shadow-normalBias={0.04}
      />
      <directionalLight
        position={[52, 26, -42]}
        intensity={isNight ? 0.8 : 0.62}
        color={isNight ? '#ff9e44' : '#b7d8f7'}
      />

      <Environment preset={isNight ? 'night' : 'city'} environmentIntensity={isNight ? 0.55 : 0.72} />

      <Suspense fallback={null}>
        <FloatingIsland isNight={isNight} showLayers={showLayers} />
        <Landmarks
          selectedId={selectedLandmark?.id}
          onSelect={onSelectLandmark}
          isNight={isNight}
        />
        <MumbaiTraffic visible={showLayers.traffic} isNight={isNight} />
        <ContactShadows
          position={[0, 0.06, 0]}
          frames={1}
          resolution={isMobile ? 256 : 512}
          opacity={isNight ? 0.5 : 0.36}
          scale={110}
          blur={2.2}
          far={18}
          resolution={1024}
          frames={1}
        />
      </Suspense>

      <ResponsiveCamera />
      <CameraRig
        selectedLandmark={selectedLandmark}
        resetTrigger={resetTrigger}
        zoomDelta={zoomDelta}
        controlMode={controlMode}
        autoRotate={autoRotate}
      />
      <ProximityAudio />
    </Canvas>
  );
}
