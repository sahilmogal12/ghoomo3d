import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Sets up the PerspectiveCamera, OrbitControls, smooth transitions,
 * speed control, and cinematic fly-through mode.
 */
export function createCameraController(renderer, container) {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(45, width / height, 3, 12000);
  camera.position.set(-1100, 950, 1200);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.65;
  controls.zoomSpeed = 0.95;
  controls.panSpeed = 0.8;
  controls.minDistance = 28;
  controls.maxDistance = 6500;
  controls.maxPolarAngle = Math.PI * 0.488;

  let defaultPosition = new THREE.Vector3(-1100, 950, 1200);
  let defaultTarget = new THREE.Vector3(0, 0, 0);
  let transition = null;
  let speedMultiplier = 1.0;
  let flyThroughActive = false;
  let flyAngle = 0;
  let flyCenter = new THREE.Vector3(0, 0, 0);

  function frameBounds(bounds, immediate = true) {
    const span = Math.max(bounds.width, bounds.depth, 1200);
    defaultTarget.set(bounds.centerX, 0, bounds.centerZ);
    flyCenter.copy(defaultTarget);
    defaultPosition.set(
      bounds.centerX - span * 0.58,
      span * 0.48,
      bounds.centerZ + span * 0.62
    );

    if (immediate) {
      camera.position.copy(defaultPosition);
      controls.target.copy(defaultTarget);
      controls.update();
      transition = null;
    } else {
      flyThroughActive = false;
      transition = {
        startPos: camera.position.clone(),
        startTarget: controls.target.clone(),
        endPos: defaultPosition.clone(),
        endTarget: defaultTarget.clone(),
        progress: 0,
        duration: 0.85,
      };
    }
  }

  function resetCamera() {
    flyThroughActive = false;
    transition = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: defaultPosition.clone(),
      endTarget: defaultTarget.clone(),
      progress: 0,
      duration: 0.8,
    };
  }

  function focusArea(centerX, centerZ, distance = 180, elevationRatio = 0.52) {
    flyThroughActive = false;
    transition = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: new THREE.Vector3(
        centerX - distance * 0.72,
        distance * elevationRatio,
        centerZ + distance * 0.75
      ),
      endTarget: new THREE.Vector3(centerX, 8, centerZ),
      progress: 0,
      duration: 0.9,
    };
  }

  function setStreetLevel(centerX, centerZ) {
    flyThroughActive = false;
    transition = {
      startPos: camera.position.clone(),
      startTarget: controls.target.clone(),
      endPos: new THREE.Vector3(centerX - 48, 16, centerZ + 52),
      endTarget: new THREE.Vector3(centerX + 25, 14, centerZ - 20),
      progress: 0,
      duration: 1.0,
    };
  }

  function setSpeed(mult) {
    speedMultiplier = mult;
    controls.rotateSpeed = 0.65 * mult;
    controls.zoomSpeed = 0.95 * mult;
    controls.panSpeed = 0.8 * mult;
  }

  function toggleFlyThrough(centerX, centerZ) {
    flyThroughActive = !flyThroughActive;
    if (flyThroughActive) {
      transition = null;
      flyCenter.set(centerX, 18, centerZ);
    }
    return flyThroughActive;
  }

  function update(dt) {
    if (flyThroughActive) {
      flyAngle += dt * 0.14 * speedMultiplier;
      const radius = 560;
      const camY = 210 + Math.sin(flyAngle * 1.7) * 55;
      camera.position.set(
        flyCenter.x + Math.cos(flyAngle) * radius,
        camY,
        flyCenter.z + Math.sin(flyAngle) * radius
      );
      controls.target.set(
        flyCenter.x + Math.cos(flyAngle + 0.4) * 120,
        15,
        flyCenter.z + Math.sin(flyAngle + 0.4) * 120
      );
    } else if (transition) {
      transition.progress = Math.min(
        transition.progress + (dt * speedMultiplier) / transition.duration,
        1
      );
      const t = 1 - Math.pow(1 - transition.progress, 3);
      camera.position.lerpVectors(transition.startPos, transition.endPos, t);
      controls.target.lerpVectors(transition.startTarget, transition.endTarget, t);
      if (transition.progress >= 1) {
        transition = null;
      }
    }
    controls.update();
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return {
    camera,
    controls,
    frameBounds,
    resetCamera,
    focusArea,
    setStreetLevel,
    setSpeed,
    toggleFlyThrough,
    update,
    resize,
  };
}
