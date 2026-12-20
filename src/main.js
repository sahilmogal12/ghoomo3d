import './style.css';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { loadAllDatasets } from './city/dataLoader.js';
import { loadAllTextures } from './city/textureManager.js';
import { createGeoProjection } from './city/coordinates.js';
import { createBuildingsLayer } from './city/buildings.js';
import { createRoadsLayer } from './city/roads.js';
import { createWaterLayer } from './city/water.js';
import { createVegetationLayer } from './city/vegetation.js';
import { createInfrastructureLayers } from './city/infrastructure.js';
import { createMumbai2075Layer } from './city/mumbai2075.js';
import { FORT_TEST_ZONE } from './city/mumbaiArchitecture.js';
import { createCameraController } from './controls/camera.js';
import { createInterface } from './ui/interface.js';

async function init() {
  const container = document.getElementById('canvas-container');
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const nightFogColor = new THREE.Color(0x132033);
  const dayFogColor = new THREE.Color(0xdad2c4);
  scene.background = nightFogColor.clone();
  scene.fog = new THREE.FogExp2(0x132033, 0.00015);

  // Seamless Twilight Sky Dome for 2075 Dusk (eliminates black ceiling above sea horizon)
  const duskSkyGeom = new THREE.SphereGeometry(11500, 32, 16);
  const duskSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topCol: { value: new THREE.Color(0x071224) },
      horCol: { value: new THREE.Color(0x182a42) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topCol;
      uniform vec3 horCol;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y, 0.0, 1.0);
        gl_FragColor = vec4(mix(horCol, topCol, pow(h, 0.5)), 1.0);
      }
    `,
  });
  const duskSky = new THREE.Mesh(duskSkyGeom, duskSkyMat);
  scene.add(duskSky);

  // Physical Atmospheric Sky (visible in Daylight mode)
  const sky = new Sky();
  sky.scale.setScalar(11000);
  sky.visible = false;
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = 5.5;
  skyUniforms.rayleigh.value = 1.6;
  skyUniforms.mieCoefficient.value = 0.004;
  skyUniforms.mieDirectionalG.value = 0.8;

  const sunVec = new THREE.Vector3();
  const phi = THREE.MathUtils.degToRad(90 - 28);
  const theta = THREE.MathUtils.degToRad(-125);
  sunVec.setFromSphericalCoords(1, phi, theta);
  skyUniforms.sunPosition.value.copy(sunVec);
  scene.add(sky);

  // Bake Sky reflections into PMREM
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(1000);
  envSky.material.uniforms.turbidity.value = 5.5;
  envSky.material.uniforms.rayleigh.value = 1.6;
  envSky.material.uniforms.mieCoefficient.value = 0.004;
  envSky.material.uniforms.mieDirectionalG.value = 0.8;
  envSky.material.uniforms.sunPosition.value.copy(sunVec);
  envSky.material.uniforms.showSunDisc.value = 0;
  envScene.add(envSky);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.58;

  // Cinematic 2075 Lighting (Cool cyan sky fill + warm amber architectural rim + moonlight/sunlight)
  const ambientLight = new THREE.AmbientLight(0x1e293b, 0.24);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0b101a, 0.48);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
  sunLight.position.copy(sunVec).multiplyScalar(2200);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 250;
  sunLight.shadow.camera.far = 5200;
  const d = 1600;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.05;
  scene.add(sunLight);

  const amberRimLight = new THREE.DirectionalLight(0xff9e2c, 0.55);
  amberRimLight.position.set(1100, 650, -900);
  scene.add(amberRimLight);

  const cameraCtrl = createCameraController(renderer, container);

  // Post-Processing: Render -> GTAO -> Controlled Bloom -> ACES Output
  // Note: samples: 0 avoids WebGL2 multisampled HalfFloat framebuffer issues with GTAOPass on Windows ANGLE
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  composer.setSize(width, height);

  composer.addPass(new RenderPass(scene, cameraCtrl.camera));

  const gtaoPass = new GTAOPass(scene, cameraCtrl.camera, width, height);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.92;
  gtaoPass.updateGtaoMaterial({
    radius: 5.0,
    distanceExponent: 1.5,
    thickness: 2.0,
    scale: 1.0,
    samples: 12,
    distanceFallOff: 1.0,
  });
  composer.addPass(gtaoPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.16, 0.35, 0.94);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const layers = {};
  let dayMix = 0; // Default: 0 = 2075 Cinematic Dusk/Night, 1 = Daylight
  let targetDayMix = 0;
  let currentProjection = null;
  let wankhedeFocusCenter = null;
  let fortCenter = null;
  let buildingRecords = [];
  let setBuildingCompareMode = null;

  const ui = createInterface({
    onToggleLayer: (key, visible) => {
      if (layers[key]) layers[key].visible = visible;
    },
    onResetCamera: () => cameraCtrl.resetCamera(),
    onStreetLevel: () => {
      if (fortCenter) cameraCtrl.setStreetLevel(fortCenter.x, fortCenter.z);
    },
    onToggleFlyThrough: () => {
      const cx = fortCenter?.x ?? 0;
      const cz = fortCenter?.z ?? 0;
      return cameraCtrl.toggleFlyThrough(cx, cz);
    },
    onFocusWankhede: () => {
      if (wankhedeFocusCenter) {
        cameraCtrl.focusArea(wankhedeFocusCenter.x, wankhedeFocusCenter.z, 360);
      }
    },
    onFocusTestZone: () => {
      if (fortCenter) cameraCtrl.focusArea(fortCenter.x, fortCenter.z, 190);
    },
    onToggleCompare: (mode) => setBuildingCompareMode?.(mode),
    onSpeedChange: (v) => cameraCtrl.setSpeed(v),
    onToggleLighting: (isNight) => {
      targetDayMix = isNight ? 0 : 1;
    },
    onToggleFullscreen: () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    },
  });

  window.addEventListener('resize', () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    gtaoPass.setSize(w, h);
    cameraCtrl.resize(w, h);
  });

  // Load GeoJSON datasets and local PBR textures in parallel
  const [{ datasets, stats }, textureBank] = await Promise.all([
    loadAllDatasets((progress) => {
      ui.updateProgress(progress);
    }),
    loadAllTextures(renderer, (texProg) => {
      ui.setLoadingStatus(`Loading PBR textures (${texProg.loaded}/${texProg.total})...`);
    }),
  ]);

  ui.setLoadingStatus('Projecting coordinates & building MUMBAI 2075...');

  const projection = createGeoProjection(datasets);
  currentProjection = projection;
  fortCenter = projection.project(
    (FORT_TEST_ZONE.minLon + FORT_TEST_ZONE.maxLon) * 0.5,
    (FORT_TEST_ZONE.minLat + FORT_TEST_ZONE.maxLat) * 0.5
  );

  // Set wet-asphalt reflection feel in 2075 dusk mode
  if (textureBank?.materials?.asphalt) {
    textureBank.materials.asphalt.roughness = 0.34;
    textureBank.materials.asphalt.metalness = 0.25;
  }

  const buildingsRes = createBuildingsLayer(datasets.buildings, projection, textureBank);
  wankhedeFocusCenter = buildingsRes.wankhedeCenter;
  buildingRecords = buildingsRes.buildingRecords || [];
  setBuildingCompareMode = buildingsRes.setComparisonMode;

  const roadsRes = createRoadsLayer(datasets.roads, datasets.footpaths, projection, textureBank);
  const waterRes = createWaterLayer(datasets.water, projection, textureBank);
  const vegRes = createVegetationLayer(
    datasets.parks,
    datasets.trees,
    projection,
    textureBank,
    datasets.water,
    datasets.roads
  );
  const infraRes = createInfrastructureLayers(
    {
      railway: datasets.railway,
      roads: datasets.roads,
      footpaths: datasets.footpaths,
      trafficSignals: datasets.trafficSignals,
      streetLamps: datasets.streetLamps,
      busStops: datasets.busStops,
      shops: datasets.shops,
      bridges: datasets.bridges,
    },
    projection,
    textureBank
  );
  const mumbai2075Res = createMumbai2075Layer(
    {
      buildings: datasets.buildings,
      roads: datasets.roads,
      shops: datasets.shops,
      railway: datasets.railway,
    },
    projection
  );

  layers.mumbai2075 = mumbai2075Res.group;
  layers.buildings = buildingsRes.group;
  layers.roads = roadsRes.group;
  layers.water = waterRes.group;
  layers.trees = vegRes.group;
  layers.railway = infraRes.railwayGroup;
  layers.infrastructure = infraRes.infraGroup;

  Object.values(layers).forEach((group) => scene.add(group));
  if (waterRes.landMesh) {
    scene.add(waterRes.landMesh);
  }

  // Set initial deep-navy 2075 Arabian Sea tone
  if (waterRes.material) {
    waterRes.material.color.setHex(0x0d2136);
  }

  cameraCtrl.frameBounds(projection.bounds, true);
  gtaoPass.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

  // Click-to-inspect building identification (Raycast against BuildingsLayer)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = { x: 0, y: 0 };

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, cameraCtrl.camera);
    const hits = raycaster.intersectObject(buildingsRes.group, true);
    if (hits.length > 0) {
      const pt = hits[0].point;
      let best = null;
      let bestD = Infinity;
      for (const rec of buildingRecords) {
        const dSq = (rec.cx - pt.x) ** 2 + (rec.cz - pt.z) ** 2;
        if (dSq < bestD) {
          bestD = dSq;
          best = rec;
        }
      }
      if (best && bestD < 12000) ui.showBuildingInfo(best);
    }
  });

  const totalFeatures = Object.values(stats).reduce((sum, s) => sum + s.count, 0);
  const infraTotal =
    infraRes.stats.signalCount +
    infraRes.stats.lampCount +
    infraRes.stats.busStopCount +
    infraRes.stats.shopCount +
    infraRes.stats.bridgeCount;

  ui.finishLoading({
    originLat: projection.originLat,
    originLon: projection.originLon,
    totalFeatures,
    counts: {
      mumbai2075: mumbai2075Res.stats.autonomousVehicles,
      buildings: buildingsRes.stats.renderedCount,
      roads: roadsRes.stats.roadCount + roadsRes.stats.footpathCount,
      water: waterRes.stats.dockCount + waterRes.stats.coastlineCount,
      trees: vegRes.stats.treeCount + vegRes.stats.parkCount,
      railway: infraRes.stats.trackCount + infraRes.stats.stationCount,
      infrastructure: infraTotal,
    },
  });

  const clock = new THREE.Clock();
  const nightSunColor = new THREE.Color(0x93c5fd);
  const daySunColor = new THREE.Color(0xffeacc);
  const nightSeaColor = new THREE.Color(0x0d2136);
  const daySeaColor = new THREE.Color(0x62736d);

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);

    if (Math.abs(dayMix - targetDayMix) > 0.001) {
      dayMix += (targetDayMix - dayMix) * Math.min(dt * 4, 1);
      sky.visible = dayMix > 0.15;
      duskSky.visible = dayMix <= 0.15;
      scene.background.lerpColors(nightFogColor, dayFogColor, dayMix);
      scene.fog.color.copy(scene.background);
      scene.fog.density = 0.00015 - dayMix * 0.00007;
      scene.environmentIntensity = 0.58 + dayMix * 0.12;
      renderer.toneMappingExposure = 0.88 - dayMix * 0.08;
      bloomPass.strength = 0.16 * (1 - dayMix);

      if (textureBank?.facadeMaterials) {
        for (const fm of textureBank.facadeMaterials) {
          fm.emissiveIntensity = 0.24 - dayMix * 0.20;
        }
      }

      ambientLight.intensity = 0.24 - dayMix * 0.08;
      hemiLight.intensity = 0.48;
      sunLight.intensity = 1.05 + dayMix * 0.7;
      sunLight.color.lerpColors(nightSunColor, daySunColor, dayMix);
      amberRimLight.intensity = 0.55 - dayMix * 0.27;

      if (waterRes.material) {
        waterRes.material.color.lerpColors(nightSeaColor, daySeaColor, dayMix);
      }
      if (textureBank?.materials?.asphalt) {
        textureBank.materials.asphalt.roughness = 0.34 + dayMix * 0.54;
      }
    }

    mumbai2075Res.update(dt);
    waterRes.update(dt);
    cameraCtrl.update(dt);
    try {
      composer.render();
    } catch {
      renderer.render(scene, cameraCtrl.camera);
    }
  }
  animate();
}

init().catch((err) => {
  console.error('Fatal initialization error:', err);
  const statusEl = document.getElementById('loading-status-text');
  if (statusEl) {
    statusEl.textContent = `Error: ${err.message}`;
    statusEl.style.color = '#ef4444';
  }
});
