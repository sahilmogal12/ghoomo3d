import * as THREE from 'three';
import { isValidCoord } from './coordinates.js';
import {
  applyVertexColor,
  buildPolylineRibbon,
  buildWorldScaledCurbMeshGeometry,
  polygonCoordsToShape,
  safeMergeGeometries,
} from './geometryUtils.js';

const ROAD_STYLE = {
  motorway: { width: 14.5, y: 0.20, color: 0x868d96, tier: 'major' },
  motorway_link: { width: 10.0, y: 0.195, color: 0x838a93, tier: 'major' },
  primary: { width: 12.0, y: 0.19, color: 0x858c95, tier: 'major' },
  primary_link: { width: 8.2, y: 0.185, color: 0x808790, tier: 'secondary' },
  secondary: { width: 9.2, y: 0.18, color: 0x828992, tier: 'secondary' },
  secondary_link: { width: 6.8, y: 0.175, color: 0x7d848d, tier: 'minor' },
  tertiary: { width: 7.2, y: 0.17, color: 0x7e858e, tier: 'minor' },
  tertiary_link: { width: 5.6, y: 0.165, color: 0x7a818a, tier: 'minor' },
  residential: { width: 5.4, y: 0.16, color: 0x787f88, tier: 'minor' },
  living_street: { width: 4.8, y: 0.155, color: 0x787f88, tier: 'minor' },
  service: { width: 3.8, y: 0.15, color: 0x747b84, tier: 'minor' },
  pedestrian: { width: 4.5, y: 0.16, color: 0xcfc6b8, tier: 'footpath' },
  construction: { width: 5.8, y: 0.15, color: 0x8c7f70, tier: 'minor' },
  footway: { width: 2.4, y: 0.16, color: 0xc8bfb1, tier: 'footpath' },
  steps: { width: 2.6, y: 0.18, color: 0xbeb5a7, tier: 'footpath' },
  path: { width: 2.0, y: 0.15, color: 0xbeb5a7, tier: 'footpath' },
};

function projectLineString(coords, project) {
  const pts = [];
  for (let i = 0; i < coords.length; i++) {
    const c = coords[i];
    if (!isValidCoord(c)) continue;
    pts.push(project(c[0], c[1]));
  }
  return pts;
}

function nodeKey(p) {
  return `${Math.round(p.x * 2)}_${Math.round(p.z * 2)}`;
}

/**
 * Generates dashed centerlines and trims them cleanly away from intersections.
 */
function collectTrimmedSegmentDetails(
  pts,
  style,
  yOffset,
  nodeCounts,
  whiteStripes,
  curbs,
  zebraStripes
) {
  const halfW = style.width * 0.5;
  const isMajor = style.tier === 'major';
  const isSecondary = style.tier === 'secondary';

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1.0) continue;

    const nodeA = nodeCounts.get(nodeKey(a));
    const nodeB = nodeCounts.get(nodeKey(b));
    const trimStart = nodeA && nodeA.count >= 3 ? nodeA.width * 0.72 : 0;
    const trimEnd = nodeB && nodeB.count >= 3 ? nodeB.width * 0.72 : 0;

    const usableLen = segLen - trimStart - trimEnd;
    if (usableLen < 2.0) continue;

    const ux = dx / segLen;
    const uz = dz / segLen;
    const nx = -uz;
    const nz = ux;
    const angle = Math.atan2(-dz, dx);

    const sx = a.x + ux * trimStart;
    const sz = a.z + uz * trimStart;
    const ex = b.x - ux * trimEnd;
    const ez = b.z - uz * trimEnd;
    const mx = (sx + ex) * 0.5;
    const mz = (sz + ez) * 0.5;

    // 1. Subtle solid concrete curbs flanking major/secondary road shoulders
    if (isMajor || isSecondary) {
      curbs.push({ x: mx + nx * (halfW + 0.22), y: yOffset + 0.06, z: mz + nz * (halfW + 0.22), len: usableLen, angle });
      curbs.push({ x: mx - nx * (halfW + 0.22), y: yOffset + 0.06, z: mz - nz * (halfW + 0.22), len: usableLen, angle });
    }

    // 2. Shoulder edge markings (never crossing intersections!)
    if (isMajor) {
      whiteStripes.push({ x: mx + nx * (halfW - 0.4), y: yOffset + 0.03, z: mz + nz * (halfW - 0.4), len: usableLen, w: 0.18, angle });
      whiteStripes.push({ x: mx - nx * (halfW - 0.4), y: yOffset + 0.03, z: mz - nz * (halfW - 0.4), len: usableLen, w: 0.18, angle });
    }

    // 3. Dashed lane divider
    if (isMajor || isSecondary) {
      const dashLen = 4.0;
      const gapLen = 5.0;
      const step = dashLen + gapLen;
      for (let d = 1.5; d + dashLen < usableLen - 1.5; d += step) {
        const cx = sx + ux * (d + dashLen * 0.5);
        const cz = sz + uz * (d + dashLen * 0.5);
        whiteStripes.push({ x: cx, y: yOffset + 0.032, z: cz, len: dashLen, w: 0.22, angle });
      }
    }

    // 4. Zebra crossings & stop line at major intersection approaches
    if ((isMajor || isSecondary) && usableLen > 9) {
      const placeZebra = (baseX, baseZ, dirX, dirZ) => {
        const zx = baseX + dirX * 2.2;
        const zz = baseZ + dirZ * 2.2;
        const stripeCount = Math.max(4, Math.floor((style.width - 1.4) / 1.1));
        for (let k = 0; k < stripeCount; k++) {
          const offset = (k - (stripeCount - 1) * 0.5) * 1.1;
          zebraStripes.push({
            x: zx + nx * offset,
            y: yOffset + 0.034,
            z: zz + nz * offset,
            len: 2.8,
            w: 0.52,
            angle,
          });
        }
      };

      if (trimStart > 0) placeZebra(sx, sz, ux, uz);
      if (trimEnd > 0) placeZebra(ex, ez, -ux, -uz);
    }
  }
}

/**
 * Builds realistic 3D Mumbai roads, intersection-trimmed lane markings,
 * zebra crossings, raised black-and-white curbs, and 3D footpaths.
 */
export function createRoadsLayer(roadsGeojson, footpathsGeojson, projection, textureBank) {
  const group = new THREE.Group();
  group.name = 'RoadsLayer';

  const asphaltGeoms = [];
  const sidewalkGeoms = [];
  const whiteStripes = [];
  const zebraStripes = [];
  const curbs = [];
  const seenIds = new Set();
  const nodeCounts = new Map();
  const roadItems = [];
  const tempColor = new THREE.Color();

  let roadCount = 0;
  let footpathCount = 0;

  const applyPlanarUVs = (geom, scale = 1 / 6) => {
    const pos = geom.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * scale;
      uvs[i * 2 + 1] = pos.getZ(i) * scale;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  };

  // Pass 1: Project features and build intersection node map
  const ingestFeatures = (features, isFootpathDataset) => {
    for (let i = 0; i < features.length; i++) {
      const f = features[i];
      const geom = f?.geometry;
      if (!geom || !geom.coordinates) continue;

      const props = f.properties || {};
      const fid = props['@id'];
      if (fid && seenIds.has(fid)) continue;
      if (fid) seenIds.add(fid);

      const hw = String(props.highway || (isFootpathDataset ? 'footway' : 'residential')).toLowerCase();
      const style = ROAD_STYLE[hw] || ROAD_STYLE.residential;
      const isSidewalk = style.tier === 'footpath';

      const layerNum = parseInt(props.layer, 10);
      const isBridge = props.bridge === 'yes' || (Number.isFinite(layerNum) && layerNum > 0);
      const isTunnel = props.tunnel === 'yes' || (Number.isFinite(layerNum) && layerNum < 0);
      let yOffset = style.y;
      if (isBridge) yOffset += 3.2;
      else if (isTunnel) yOffset = 0.03;

      if (geom.type === 'Polygon') {
        const shape = polygonCoordsToShape(geom.coordinates, projection.project);
        if (shape) {
          const g = new THREE.ShapeGeometry(shape, 1);
          g.rotateX(-Math.PI / 2);
          g.translate(0, isSidewalk ? yOffset + 0.18 : yOffset, 0);
          applyPlanarUVs(g, 1 / 6);
          tempColor.setHex(style.color);
          applyVertexColor(g, tempColor);
          if (isSidewalk) sidewalkGeoms.push(g);
          else asphaltGeoms.push(g);
          if (isFootpathDataset) footpathCount++;
          else roadCount++;
        }
        continue;
      }

      const lines =
        geom.type === 'LineString'
          ? [geom.coordinates]
          : geom.type === 'MultiLineString'
            ? geom.coordinates
            : null;
      if (!lines) continue;

      for (let l = 0; l < lines.length; l++) {
        const pts = projectLineString(lines[l], projection.project);
        if (pts.length < 2) continue;

        if (!isFootpathDataset && !isTunnel) {
          for (let k = 0; k < pts.length; k++) {
            const key = nodeKey(pts[k]);
            const prev = nodeCounts.get(key);
            if (prev) {
              prev.count++;
              if (style.width > prev.width) {
                prev.width = style.width;
                prev.y = yOffset;
              }
            } else {
              nodeCounts.set(key, { x: pts[k].x, z: pts[k].z, width: style.width, y: yOffset, count: 1 });
            }
          }
        }

        roadItems.push({ pts, style, yOffset, isSidewalk, isFootpathDataset, isBridge, isTunnel });
      }
    }
  };

  ingestFeatures(roadsGeojson?.features || [], false);
  ingestFeatures(footpathsGeojson?.features || [], true);

  // Pass 2: Build road surfaces, 3D raised sidewalks, curbs & trimmed markings
  for (const item of roadItems) {
    const { pts, style, yOffset, isSidewalk, isFootpathDataset, isBridge, isTunnel } = item;

    const ribbon = buildPolylineRibbon(
      pts,
      style.width,
      yOffset,
      isSidewalk ? 0.18 : 0,
      isSidewalk ? 1 / 3.5 : 1 / 4.5,
      false
    );
    if (ribbon) {
      tempColor.setHex(style.color);
      applyVertexColor(ribbon, tempColor);
      if (isSidewalk) sidewalkGeoms.push(ribbon);
      else asphaltGeoms.push(ribbon);
      if (isFootpathDataset) footpathCount++;
      else roadCount++;
    }

    if (!isSidewalk && !isBridge && !isTunnel) {
      collectTrimmedSegmentDetails(pts, style, yOffset, nodeCounts, whiteStripes, curbs, zebraStripes);
    }
  }

  // Smooth 16-segment intersection asphalt hubs (sampling center road asphalt UV so it matches seamlessly)
  tempColor.setHex(0x848b94);
  nodeCounts.forEach((node) => {
    if (node.count >= 3) {
      const disc = new THREE.CircleGeometry(node.width * 0.56, 16);
      disc.rotateX(-Math.PI / 2);
      disc.translate(node.x, node.y + 0.004, node.z);
      const pos = disc.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = pos.getX(i) / 10;
        uvs[i * 2 + 1] = 0.5;
      }
      disc.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      applyVertexColor(disc, tempColor);
      asphaltGeoms.push(disc);
    }
  });

  const mergedAsphalt = safeMergeGeometries(asphaltGeoms, { preserveUV: true });
  if (mergedAsphalt) {
    const mat = textureBank?.materials?.asphalt || new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(mergedAsphalt, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const mergedSidewalk = safeMergeGeometries(sidewalkGeoms, { preserveUV: true });
  if (mergedSidewalk) {
    const mat = textureBank?.materials?.sidewalk || new THREE.MeshStandardMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(mergedSidewalk, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Clean weathered concrete roadside curbs (black-and-white reserved for center medians)
  const mergedCurbs = buildWorldScaledCurbMeshGeometry(curbs, 0.16, 0.36, 0.5);
  if (mergedCurbs) {
    const curbMesh = new THREE.Mesh(
      mergedCurbs,
      new THREE.MeshStandardMaterial({ color: 0x9e978b, roughness: 0.9, metalness: 0.04 })
    );
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // Trimmed painted lane dividers, shoulder stripes & zebra crossings (lit by shadows!)
  const allMarkings = [...whiteStripes, ...zebraStripes];
  if (allMarkings.length > 0) {
    const stripeGeom = new THREE.PlaneGeometry(1, 1);
    stripeGeom.rotateX(-Math.PI / 2);
    const stripeInst = new THREE.InstancedMesh(
      stripeGeom,
      new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.85, metalness: 0.02 }),
      allMarkings.length
    );
    stripeInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < allMarkings.length; i++) {
      const s = allMarkings[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.angle, 0);
      dummy.scale.set(s.len, 1, s.w || 0.22);
      dummy.updateMatrix();
      stripeInst.setMatrixAt(i, dummy.matrix);
    }
    stripeInst.instanceMatrix.needsUpdate = true;
    group.add(stripeInst);
  }

  return {
    group,
    stats: {
      roadCount,
      footpathCount,
    },
  };
}
