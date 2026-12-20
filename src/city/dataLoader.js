export const DATASET_MANIFEST = [
  { key: 'buildings', label: 'Buildings', file: '/data/mumbai_buildings.geojson' },
  { key: 'roads', label: 'Roads', file: '/data/mumbai_roads.geojson' },
  { key: 'water', label: 'Water & Coast', file: '/data/mumbai_water.geojson' },
  { key: 'footpaths', label: 'Footpaths', file: '/data/mumbai_footpaths.geojson' },
  { key: 'railway', label: 'Railway', file: '/data/mumbai_railway.geojson' },
  { key: 'parks', label: 'Parks', file: '/data/mumbai_parks.geojson' },
  { key: 'trees', label: 'Trees', file: '/data/mumbai_trees.geojson' },
  { key: 'trafficSignals', label: 'Traffic Signals', file: '/data/mumbai_traffic_signals.geojson' },
  { key: 'streetLamps', label: 'Street Lamps', file: '/data/mumbai_street_lamps.geojson' },
  { key: 'busStops', label: 'Bus Stops', file: '/data/mumbai_bus_stops.geojson' },
  { key: 'shops', label: 'Shops', file: '/data/mumbai_shops.geojson' },
  { key: 'bridges', label: 'Bridges', file: '/data/mumbai_bridges.geojson' },
];

/**
 * Fetches and validates all 12 Mumbai GeoJSON datasets with progress reporting.
 */
export async function loadAllDatasets(onProgress) {
  const datasets = {};
  const stats = {};
  const total = DATASET_MANIFEST.length;
  let completed = 0;

  await Promise.all(
    DATASET_MANIFEST.map(async (entry) => {
      try {
        const res = await fetch(entry.file);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${entry.file}`);
        }
        const json = await res.json();
        const features = Array.isArray(json?.features) ? json.features : [];
        datasets[entry.key] = { type: 'FeatureCollection', features };
        stats[entry.key] = {
          status: 'loaded',
          count: features.length,
          label: entry.label,
        };
      } catch (err) {
        console.error(`[dataLoader] Failed to load ${entry.file}:`, err);
        datasets[entry.key] = { type: 'FeatureCollection', features: [] };
        stats[entry.key] = {
          status: 'error',
          count: 0,
          label: entry.label,
          error: err.message,
        };
      } finally {
        completed++;
        if (onProgress) {
          onProgress({
            completed,
            total,
            percent: Math.round((completed / total) * 100),
            lastKey: entry.key,
            lastLabel: entry.label,
            stats: { ...stats },
          });
        }
      }
    })
  );

  return { datasets, stats };
}
