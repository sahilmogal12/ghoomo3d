import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isValidCoord } from './coordinates.js';

/**
 * Deterministic 32-bit hash for reproducible procedural attributes.
 */
export function hashString(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Converts a GeoJSON Polygon ring (array of [lon, lat]) into 2D THREE.Vector2 points
 * in Shape space (x = east, y = north = -z) so rotateX(-PI/2) aligns (x, y) -> (x, 0, -y) = (x, 0, z).
 */
export function ringToShapePoints(ring, project) {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  const pts = [];
  for (let i = 0; i < ring.length; i++) {
    const c = ring[i];
    if (!isValidCoord(c)) continue;
    const p = project(c[0], c[1]);
    const vx = p.x;
    const vy = -p.z;
    // Skip consecutive duplicate points
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      if (Math.hypot(vx - prev.x, vy - prev.y) < 0.05) continue;
    }
    pts.push(new THREE.Vector2(vx, vy));
  }
  // Remove closing point if identical to start
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.05) {
      pts.pop();
    }
  }
  return pts.length >= 3 ? pts : null;
}

/**
 * Builds a THREE.Shape (with optional holes) from GeoJSON Polygon coordinates.
 * Enforces CCW winding for outer rings and CW winding for holes so
 * THREE.ShapeUtils.triangulateShape never inverts or fills polygon interiors.
 */
export function polygonCoordsToShape(rings, project) {
  if (!Array.isArray(rings) || rings.length === 0) return null;
  let outer = ringToShapePoints(rings[0], project);
  if (!outer) return null;

  if (THREE.ShapeUtils.isClockWise(outer)) {
    outer = outer.slice().reverse();
  }
  const outerArea = computeRingArea(outer);
  if (outerArea < 0.5) return null;

  const shape = new THREE.Shape(outer);
  for (let i = 1; i < rings.length; i++) {
    let holePts = ringToShapePoints(rings[i], project);
    if (!holePts) continue;
    const holeArea = computeRingArea(holePts);
    if (holeArea < 0.5 || holeArea >= outerArea) continue;
    if (!THREE.ShapeUtils.isClockWise(holePts)) {
      holePts = holePts.slice().reverse();
    }
    shape.holes.push(new THREE.Path(holePts));
  }
  return shape;
}

/**
 * Computes signed 2D area of a Vector2 ring (used for height heuristics).
 */
export function computeRingArea(pts) {
  if (!pts || pts.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Applies a uniform vertex color to a BufferGeometry.
 */
export function applyVertexColor(geometry, color) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const r = color.r;
  const g = color.g;
  const b = color.b;
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Normalizes attributes and safely merges an array of BufferGeometries.
 */
export function safeMergeGeometries(geometries, { preserveUV = false } = {}) {
  if (!geometries || geometries.length === 0) return null;
  const prepared = [];
  for (let i = 0; i < geometries.length; i++) {
    let g = geometries[i];
    if (!g || !g.attributes?.position || g.attributes.position.count === 0) continue;
    if (g.index) {
      g = g.toNonIndexed();
    }
    if (!preserveUV && g.attributes.uv) {
      g.deleteAttribute('uv');
    } else if (preserveUV && !g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    prepared.push(g);
  }
  if (prepared.length === 0) return null;
  const merged = mergeGeometries(prepared, false);
  for (let i = 0; i < prepared.length; i++) {
    prepared[i].dispose();
  }
  return merged;
}

/**
 * Builds a flat or 3D-extruded ribbon BufferGeometry along a polyline in XZ space
 * with smooth 14-segment round joints and world-scale (or width-fit) UVs.
 */
export function buildPolylineRibbon(
  points,
  width,
  yOffset,
  thickness = 0,
  uvScale = 1 / 6,
  fitWidthUV = false
) {
  if (!points || points.length < 2) return null;
  const halfW = width * 0.5;
  const positions = [];
  const normals = [];
  const uvs = [];

  const pushTri = (
    ax, ay, az, au, av,
    bx, by, bz, bu, bv,
    cx, cy, cz, cu, cv,
    nx = 0, ny = 1, nz = 0
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  const botY = yOffset;
  const topY = yOffset + thickness;
  const vMax = fitWidthUV ? 1.0 : width * uvScale;
  let distAcc = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;

    const ux = -dz / len;
    const uz = dx / len;
    const px = ux * halfW;
    const pz = uz * halfW;

    const u0 = distAcc * uvScale;
    const u1 = (distAcc + len) * uvScale;
    distAcc += len;

    const aLx = a.x + px, aLz = a.z + pz;
    const aRx = a.x - px, aRz = a.z - pz;
    const bLx = b.x + px, bLz = b.z + pz;
    const bRx = b.x - px, bRz = b.z - pz;

    // Top face (+Y front-facing CCW winding)
    pushTri(aLx, topY, aLz, u0, 0, bLx, topY, bLz, u1, 0, aRx, topY, aRz, u0, vMax);
    pushTri(aRx, topY, aRz, u0, vMax, bLx, topY, bLz, u1, 0, bRx, topY, bRz, u1, vMax);

    // Optional 3D curb vertical side faces when thickness > 0 (outward CCW winding)
    if (thickness > 0.01) {
      pushTri(aLx, topY, aLz, u0, 0, aLx, botY, aLz, u0, 0.2, bLx, topY, bLz, u1, 0, ux, 0, uz);
      pushTri(bLx, topY, bLz, u1, 0, aLx, botY, aLz, u0, 0.2, bLx, botY, bLz, u1, 0.2, ux, 0, uz);
      pushTri(aRx, topY, aRz, u0, 0, bRx, topY, bRz, u1, 0, aRx, botY, aRz, u0, 0.2, -ux, 0, -uz);
      pushTri(bRx, topY, bRz, u1, 0, bRx, botY, bRz, u1, 0.2, aRx, botY, aRz, u0, 0.2, -ux, 0, -uz);
    }
  }

  const segments = 14;
  for (let i = 0; i < points.length; i++) {
    const c = points[i];
    for (let s = 0; s < segments; s++) {
      const a0 = (s / segments) * Math.PI * 2;
      const a1 = ((s + 1) / segments) * Math.PI * 2;
      const x1 = c.x + Math.cos(a1) * halfW;
      const z1 = c.z + Math.sin(a1) * halfW;
      const x0 = c.x + Math.cos(a0) * halfW;
      const z0 = c.z + Math.sin(a0) * halfW;
      pushTri(
        c.x, topY, c.z, 0.5, 0.5,
        x1, topY, z1, 0.5, 0.5,
        x0, topY, z0, 0.5, 0.5
      );
    }
  }

  if (positions.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geom;
}

/**
 * Merges oriented box curb/divider segments with world-scale UVs along length
 * (1 UV tile = 2 meters = 1 white + 1 black block) so textures never stretch.
 */
export function buildWorldScaledCurbMeshGeometry(items, height, width, uvRepeatPerMeter = 0.5) {
  if (!items || items.length === 0) return null;
  const geoms = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.len < 0.4) continue;
    const g = new THREE.BoxGeometry(it.len, height, width);
    const uv = g.attributes.uv;
    const norm = g.attributes.normal;
    const pos = g.attributes.position;
    for (let k = 0; k < uv.count; k++) {
      // Scale U along the box's local X (length) axis
      const u = (pos.getX(k) + it.len * 0.5) * uvRepeatPerMeter;
      const v = Math.abs(norm.getY(k)) > 0.5 ? (pos.getZ(k) + width * 0.5) / width : (pos.getY(k) + height * 0.5) / height;
      uv.setXY(k, u, v);
    }
    g.rotateY(it.angle);
    g.translate(it.x, it.y ?? height * 0.5, it.z);
    geoms.push(g);
  }
  return safeMergeGeometries(geoms, { preserveUV: true });
}
