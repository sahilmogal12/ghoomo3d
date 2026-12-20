import * as THREE from 'three';

const TEXTURE_MANIFEST = [
  // Asphalt (Poly Haven asphalt_02)
  { key: 'asphalt_color', url: '/textures/asphalt/asphalt_color.jpg', srgb: true },
  { key: 'asphalt_normal', url: '/textures/asphalt/asphalt_normal.jpg', srgb: false },
  { key: 'asphalt_roughness', url: '/textures/asphalt/asphalt_roughness.jpg', srgb: false },
  { key: 'asphalt_ao', url: '/textures/asphalt/asphalt_ao.jpg', srgb: false },

  // Sidewalks (Poly Haven pavement_02)
  { key: 'sidewalk_color', url: '/textures/sidewalks/sidewalk_color.jpg', srgb: true },
  { key: 'sidewalk_normal', url: '/textures/sidewalks/sidewalk_normal.jpg', srgb: false },
  { key: 'sidewalk_roughness', url: '/textures/sidewalks/sidewalk_roughness.jpg', srgb: false },
  { key: 'sidewalk_ao', url: '/textures/sidewalks/sidewalk_ao.jpg', srgb: false },

  // Concrete (Poly Haven concrete_wall_008)
  { key: 'concrete_color', url: '/textures/concrete/concrete_color.jpg', srgb: true },
  { key: 'concrete_normal', url: '/textures/concrete/concrete_normal.jpg', srgb: false },
  { key: 'concrete_roughness', url: '/textures/concrete/concrete_roughness.jpg', srgb: false },
  { key: 'concrete_ao', url: '/textures/concrete/concrete_ao.jpg', srgb: false },

  // Real Photographed ambientCG Futuristic & Architectural Building Facades (Facade021A..025A)
  ...['Facade021A', 'Facade022A', 'Facade023A', 'Facade024A', 'Facade025A'].flatMap((id) => [
    { key: `${id}_color`, url: `/textures/buildings/${id}_1K-JPG_Color.jpg`, srgb: true },
    { key: `${id}_normal`, url: `/textures/buildings/${id}_1K-JPG_NormalGL.jpg`, srgb: false },
    { key: `${id}_roughness`, url: `/textures/buildings/${id}_1K-JPG_Roughness.jpg`, srgb: false },
    { key: `${id}_metalness`, url: `/textures/buildings/${id}_1K-JPG_Metalness.jpg`, srgb: false },
    { key: `${id}_ao`, url: `/textures/buildings/${id}_1K-JPG_AmbientOcclusion.jpg`, srgb: false },
    { key: `${id}_emission`, url: `/textures/buildings/${id}_1K-JPG_Emission.jpg`, srgb: true },
  ]),

  // Metal (Poly Haven corrugated_iron)
  { key: 'metal_color', url: '/textures/metal/metal_color.jpg', srgb: true },
  { key: 'metal_normal', url: '/textures/metal/metal_normal.jpg', srgb: false },
  { key: 'metal_roughness', url: '/textures/metal/metal_roughness.jpg', srgb: false },
  { key: 'metal_ao', url: '/textures/metal/metal_ao.jpg', srgb: false },

  // Vegetation (Poly Haven leafy_grass)
  { key: 'foliage_color', url: '/textures/vegetation/foliage_color.jpg', srgb: true },
  { key: 'foliage_normal', url: '/textures/vegetation/foliage_normal.jpg', srgb: false },
  { key: 'foliage_roughness', url: '/textures/vegetation/foliage_roughness.jpg', srgb: false },
  { key: 'foliage_ao', url: '/textures/vegetation/foliage_ao.jpg', srgb: false },

  // Water
  { key: 'water_normal', url: '/textures/water/water_normal.png', srgb: false },
];

/**
 * Generates Mumbai's signature black-and-white painted curbstone texture.
 */
function buildMumbaiCurbTexture(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8e4dc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#22262b';
  ctx.fillRect(128, 0, 128, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 46, 256, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Loads all local PBR textures (Poly Haven + real photographed ambientCG Facades)
 * with THREE.TextureLoader, progress callbacks, anisotropy, and error handling.
 */
export async function loadAllTextures(renderer, onProgress) {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(renderer?.capabilities?.getMaxAnisotropy?.() || 4, 8);
  const textures = {};
  const total = TEXTURE_MANIFEST.length;
  let loaded = 0;

  await Promise.all(
    TEXTURE_MANIFEST.map(
      (entry) =>
        new Promise((resolve) => {
          loader.load(
            entry.url,
            (tex) => {
              tex.wrapS = THREE.RepeatWrapping;
              tex.wrapT = THREE.RepeatWrapping;
              tex.anisotropy = maxAniso;
              tex.colorSpace = entry.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
              textures[entry.key] = tex;
              loaded++;
              onProgress?.({
                loaded,
                total,
                percent: Math.round((loaded / total) * 100),
                lastUrl: entry.url,
              });
              resolve();
            },
            undefined,
            (err) => {
              console.warn(`[textureManager] Missing or failed texture ${entry.url}:`, err);
              textures[entry.key] = null;
              loaded++;
              onProgress?.({
                loaded,
                total,
                percent: Math.round((loaded / total) * 100),
                lastUrl: entry.url,
              });
              resolve();
            }
          );
        })
    )
  );

  const makePBRMaterial = (prefix, opts = {}) =>
    new THREE.MeshStandardMaterial({
      map: textures[`${prefix}_color`] || null,
      normalMap: textures[`${prefix}_normal`] || null,
      roughnessMap: textures[`${prefix}_roughness`] || null,
      aoMap: textures[`${prefix}_ao`] || null,
      aoMapIntensity: opts.aoMapIntensity ?? 0.65,
      normalScale: new THREE.Vector2(opts.normalScale ?? 0.85, opts.normalScale ?? 0.85),
      roughness: opts.roughness ?? 0.85,
      metalness: opts.metalness ?? 0.08,
      color: new THREE.Color(opts.color ?? 0xffffff),
      vertexColors: opts.vertexColors ?? false,
    });

  const makeFacadeMaterial = (facadeId, { physical = false, normalScale = 0.35, baseColor = 0xffffff, metalness = 0.25 } = {}) => {
    const cfg = {
      map: textures[`${facadeId}_color`] || null,
      normalMap: textures[`${facadeId}_normal`] || null,
      roughnessMap: textures[`${facadeId}_roughness`] || null,
      metalnessMap: textures[`${facadeId}_metalness`] || null,
      aoMap: textures[`${facadeId}_ao`] || null,
      emissiveMap: textures[`${facadeId}_emission`] || null,
      emissive: new THREE.Color(0xffd6a0),
      emissiveIntensity: 0.22,
      aoMapIntensity: 0.45,
      normalScale: new THREE.Vector2(normalScale, normalScale),
      roughness: 0.85,
      metalness,
      color: new THREE.Color(baseColor),
      vertexColors: true,
    };
    if (physical) {
      return new THREE.MeshPhysicalMaterial({
        ...cfg,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        reflectivity: 0.95,
      });
    }
    return new THREE.MeshStandardMaterial(cfg);
  };

  const curbMap = buildMumbaiCurbTexture(maxAniso);

  // Real photographed ambientCG PBR facade sets (tuned normalScale & metalness to avoid JPG noise)
  const glassTower = makeFacadeMaterial('Facade021A', { physical: true, normalScale: 0.35, baseColor: 0xd8ecf8, metalness: 0.72 });
  const concrete = makeFacadeMaterial('Facade022A', { physical: true, normalScale: 0.35, baseColor: 0xe6eef5, metalness: 0.45 });
  const plaster = makeFacadeMaterial('Facade023A', { physical: false, normalScale: 0.32, baseColor: 0xf5efe6, metalness: 0.12 });
  const painted = makeFacadeMaterial('Facade024A', { physical: false, normalScale: 0.32, baseColor: 0xf2e8d8, metalness: 0.10 });
  const brick = makeFacadeMaterial('Facade025A', { physical: false, normalScale: 0.35, baseColor: 0xf0dfc8, metalness: 0.08 });

  // Clean noise-free masonry wall backing for the 3D-modeled Photoreal Test District
  const photorealWall = makePBRMaterial('concrete', {
    color: 0xe8e2d7,
    roughness: 0.88,
    metalness: 0.0,
    normalScale: 0.35,
    aoMapIntensity: 0.4,
    vertexColors: true,
  });

  return {
    textures,
    facadeMaterials: [glassTower, concrete, plaster, painted, brick],
    materials: {
      glassTower,
      concrete,
      plaster,
      painted,
      brick,
      photorealWall,
      roofSlab: makePBRMaterial('concrete', {
        color: 0xc2bcb2,
        roughness: 0.9,
        metalness: 0.06,
        normalScale: 0.9,
        vertexColors: true,
      }),
      asphalt: makePBRMaterial('asphalt', {
        color: 0xbec5cf,
        roughness: 0.42,
        metalness: 0.22,
        normalScale: 1.1,
        aoMapIntensity: 0.55,
        vertexColors: true,
      }),
      curb: new THREE.MeshStandardMaterial({
        map: curbMap,
        roughness: 0.85,
        metalness: 0.05,
      }),
      sidewalk: makePBRMaterial('sidewalk', {
        color: 0xeae3d7,
        roughness: 0.86,
        metalness: 0.04,
        normalScale: 1.0,
        aoMapIntensity: 0.5,
        vertexColors: true,
      }),
      metal: makePBRMaterial('metal', {
        color: 0x9aa6b5,
        roughness: 0.38,
        metalness: 0.78,
        normalScale: 0.8,
      }),
      foliage: makePBRMaterial('foliage', {
        color: 0x587a4e,
        roughness: 0.88,
        metalness: 0.04,
        normalScale: 0.9,
      }),
    },
  };
}
