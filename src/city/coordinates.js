const EARTH_RADIUS_M = 6378137;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Validates a GeoJSON [lon, lat] coordinate pair.
 */
export function isValidCoord(coord) {
  return (
    Array.isArray(coord) &&
    coord.length >= 2 &&
    Number.isFinite(coord[0]) &&
    Number.isFinite(coord[1])
  );
}

/**
 * Recursively walks GeoJSON coordinate arrays and invokes cb(lon, lat).
 */
export function walkCoordinates(coords, cb) {
  if (!Array.isArray(coords)) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    if (isValidCoord(coords)) {
      cb(coords[0], coords[1]);
    }
    return;
  }
  for (let i = 0; i < coords.length; i++) {
    walkCoordinates(coords[i], cb);
  }
}

/**
 * Computes a shared local tangent-plane projection (1 Three.js unit = 1 meter).
 * +X = East, -Z = North, +Y = Up.
 * Origin is centered on the core urban datasets so long rail corridors
 * do not skew the city center.
 */
export function createGeoProjection(datasets) {
  const coreKeys = ['buildings', 'parks', 'trafficSignals', 'busStops', 'shops', 'trees'];
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const key of coreKeys) {
    const fc = datasets[key];
    if (!fc || !Array.isArray(fc.features)) continue;
    for (const feature of fc.features) {
      if (!feature?.geometry?.coordinates) continue;
      walkCoordinates(feature.geometry.coordinates, (lon, lat) => {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      });
    }
  }

  // Fallback to Mumbai Fort/Churchgate center if core datasets are empty
  if (!Number.isFinite(minLon)) {
    minLon = 72.822;
    maxLon = 72.839;
    minLat = 18.928;
    maxLat = 18.948;
  }

  const originLon = (minLon + maxLon) * 0.5;
  const originLat = (minLat + maxLat) * 0.5;
  const cosLat0 = Math.cos(originLat * DEG_TO_RAD);

  function project(lon, lat) {
    const x = (lon - originLon) * DEG_TO_RAD * EARTH_RADIUS_M * cosLat0;
    const z = -(lat - originLat) * DEG_TO_RAD * EARTH_RADIUS_M;
    return { x, z };
  }

  const sw = project(minLon, minLat);
  const ne = project(maxLon, maxLat);

  const bounds = {
    originLon,
    originLat,
    minLon,
    maxLon,
    minLat,
    maxLat,
    minX: Math.min(sw.x, ne.x),
    maxX: Math.max(sw.x, ne.x),
    minZ: Math.min(sw.z, ne.z),
    maxZ: Math.max(sw.z, ne.z),
    width: Math.abs(ne.x - sw.x),
    depth: Math.abs(ne.z - sw.z),
    centerX: (sw.x + ne.x) * 0.5,
    centerZ: (sw.z + ne.z) * 0.5,
  };

  return {
    project,
    bounds,
    originLon,
    originLat,
  };
}
