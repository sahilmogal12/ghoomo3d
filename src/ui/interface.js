import { DATASET_MANIFEST } from '../city/dataLoader.js';

const LAYER_CONFIG = [
  { key: 'mumbai2075', label: '2075 District & EV', color: '#00e5ff' },
  { key: 'buildings', label: 'Buildings', color: '#38bdf8' },
  { key: 'roads', label: 'Roads & Paths', color: '#2979ff' },
  { key: 'water', label: 'Water & Coast', color: '#0284c7' },
  { key: 'trees', label: 'Trees & Parks', color: '#10b981' },
  { key: 'railway', label: 'Railway & FOBs', color: '#60a5fa' },
  { key: 'infrastructure', label: 'Street Infra', color: '#ff9e2c' },
];

/**
 * Builds and manages the MUMBAI 2075 Futuristic Digital Twin HUD.
 */
export function createInterface({
  onToggleLayer,
  onResetCamera,
  onStreetLevel,
  onToggleFlyThrough,
  onFocusTestZone,
  onFocusWankhede,
  onToggleCompare,
  onSpeedChange,
  onToggleFullscreen,
  onToggleLighting,
}) {
  const root = document.getElementById('ui-root');

  const datasetItemsHtml = DATASET_MANIFEST.map(
    (d) => `
    <div class="dataset-item" data-ds="${d.key}">
      <span>${d.label}</span>
      <span class="ds-badge">...</span>
    </div>`
  ).join('');

  const layerItemsHtml = LAYER_CONFIG.map(
    (l) => `
    <div class="layer-toggle active" data-layer="${l.key}" role="button" tabindex="0">
      <div class="layer-toggle-left">
        <span class="layer-swatch" style="background:${l.color}; box-shadow: 0 0 8px ${l.color}66;"></span>
        <span>${l.label}</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="layer-count" data-count="${l.key}">—</span>
        <span class="toggle-switch"></span>
      </div>
    </div>`
  ).join('');

  root.innerHTML = `
    <div class="hud-panel hud-header">
      <div class="hud-title-row">
        <span class="status-dot loading" id="hud-status-dot"></span>
        <h1 class="hud-title">MUMBAI 2075</h1>
      </div>
      <div class="hud-subtitle" id="hud-subtitle">INITIALIZING DIGITAL TWIN...</div>
      <div class="hud-telemetry" id="hud-telemetry">
        <span>BLDG <strong id="tel-bldg">0</strong></span>
        <span>ROAD <strong id="tel-road">0</strong></span>
        <span>RAIL <strong id="tel-rail">0</strong></span>
        <span>EV <strong id="tel-ev">0</strong></span>
      </div>
    </div>

    <div class="hud-actions">
      <button class="hud-btn" id="btn-reset-cam" title="Aerial Megacity View">AERIAL</button>
      <button class="hud-btn" id="btn-street" title="Street-Level Exploration">STREET</button>
      <button class="hud-btn" id="btn-fly" title="Cinematic Fly-Through">FLY-THROUGH</button>
      <button class="hud-btn" id="btn-test-zone" title="Focus Fort 2075 District">FORT 2075</button>
      <button class="hud-btn" id="btn-wankhede" title="Focus Wankhede Stadium">WANKHEDE</button>
      <button class="hud-btn active" id="btn-compare" title="Compare Improved Photoreal Test District vs Existing Version">
        <span id="btn-compare-label">COMPARE: PHOTOREAL</span>
      </button>
      <button class="hud-btn" id="btn-lighting" title="Toggle 2075 Dusk / Coastal Daylight">
        <span id="btn-lighting-label">2075 DUSK</span>
      </button>
      <button class="hud-btn" id="btn-fullscreen" title="Toggle Fullscreen">FULLSCREEN</button>
    </div>

    <div class="hud-panel hud-inspector" id="hud-inspector">
      <div class="inspector-header">
        <span class="inspector-title" id="insp-title">BUILDING</span>
        <button class="inspector-close" id="insp-close" title="Close">×</button>
      </div>
      <div id="insp-body"></div>
    </div>

    <div class="hud-panel hud-layers">
      <div class="hud-section-label">2075 Digital Twin Layers</div>
      <div class="layer-list">
        ${layerItemsHtml}
      </div>
      <div class="speed-row">
        <span>CAM SPEED</span>
        <input type="range" id="cam-speed" min="0.5" max="2.5" step="0.1" value="1.0" />
        <span id="cam-speed-val">1.0×</span>
      </div>
    </div>

    <div class="hud-panel hud-status-bar">
      <div>CLICK BUILDING TO INSPECT • SIMULATED EV & TELEMETRY ARCS</div>
      <div class="accent" id="hud-dataset-summary">LOADING 12 DATASETS...</div>
      <div>DRAG: ORBIT • RIGHT-DRAG: PAN • SCROLL: ZOOM</div>
    </div>

    <div class="loading-overlay" id="loading-overlay">
      <div class="hud-panel loading-card">
        <div class="loading-header">
          <span class="loading-title">MUMBAI 2075 DIGITAL TWIN</span>
          <span class="loading-percent" id="loading-percent">0%</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="progress-fill"></div>
        </div>
        <div class="loading-status-text" id="loading-status-text">Fetching GeoJSON datasets...</div>
        <div class="dataset-grid">
          ${datasetItemsHtml}
        </div>
      </div>
    </div>
  `;

  const overlay = document.getElementById('loading-overlay');
  const progressFill = document.getElementById('progress-fill');
  const loadingPercent = document.getElementById('loading-percent');
  const loadingStatusText = document.getElementById('loading-status-text');
  const statusDot = document.getElementById('hud-status-dot');
  const subtitle = document.getElementById('hud-subtitle');
  const datasetSummary = document.getElementById('hud-dataset-summary');
  const inspector = document.getElementById('hud-inspector');
  const inspTitle = document.getElementById('insp-title');
  const inspBody = document.getElementById('insp-body');

  root.querySelectorAll('.layer-toggle').forEach((el) => {
    const toggle = () => {
      const key = el.getAttribute('data-layer');
      const next = !el.classList.contains('active');
      el.classList.toggle('active', next);
      onToggleLayer(key, next);
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });

  const btnFly = document.getElementById('btn-fly');
  document.getElementById('btn-reset-cam').addEventListener('click', () => {
    btnFly.classList.remove('active');
    onResetCamera?.();
  });
  document.getElementById('btn-street').addEventListener('click', () => {
    btnFly.classList.remove('active');
    onStreetLevel?.();
  });
  btnFly.addEventListener('click', () => {
    const active = onToggleFlyThrough?.();
    btnFly.classList.toggle('active', Boolean(active));
  });
  document.getElementById('btn-wankhede').addEventListener('click', () => {
    btnFly.classList.remove('active');
    onFocusWankhede?.();
  });
  document.getElementById('btn-test-zone').addEventListener('click', () => {
    btnFly.classList.remove('active');
    onFocusTestZone?.();
  });

  let isPhotoreal = true;
  const btnCompare = document.getElementById('btn-compare');
  btnCompare.addEventListener('click', () => {
    isPhotoreal = !isPhotoreal;
    btnCompare.classList.toggle('active', isPhotoreal);
    document.getElementById('btn-compare-label').textContent = isPhotoreal
      ? 'COMPARE: PHOTOREAL'
      : 'COMPARE: EXISTING';
    onToggleCompare?.(isPhotoreal ? 'photoreal' : 'existing');
  });

  let isNight = true;
  document.getElementById('btn-lighting').addEventListener('click', () => {
    isNight = !isNight;
    document.getElementById('btn-lighting-label').textContent = isNight ? '2075 DUSK' : 'DAYLIGHT';
    onToggleLighting?.(isNight);
  });
  document.getElementById('btn-fullscreen').addEventListener('click', onToggleFullscreen);

  const speedInput = document.getElementById('cam-speed');
  const speedVal = document.getElementById('cam-speed-val');
  speedInput.addEventListener('input', () => {
    const v = parseFloat(speedInput.value);
    speedVal.textContent = `${v.toFixed(1)}×`;
    onSpeedChange?.(v);
  });

  document.getElementById('insp-close').addEventListener('click', () => {
    inspector.classList.remove('visible');
  });

  function showBuildingInfo(rec) {
    if (!rec) {
      inspector.classList.remove('visible');
      return;
    }
    const p = rec.props || {};
    inspTitle.textContent = p.name || p['name:en'] || 'BUILDING RECORD';
    const rows = [
      ['OSM ID', p['@id'] || 'N/A'],
      ['OSM TYPE', p.building || 'yes'],
      ['STYLE', `${rec.style.replace('_', ' ')} (${rec.verified ? 'Verified' : 'Inferred'})`],
      ['HEIGHT', p.height ? `${p.height} (OSM)` : `${rec.height}m (Est.)`],
      ['LEVELS', p['building:levels'] || 'Not tagged'],
      ['STREET', p['addr:street'] || 'South Mumbai'],
    ];
    inspBody.innerHTML = rows
      .map(([k, v]) => `<div class="inspector-row"><span>${k}</span><strong>${v}</strong></div>`)
      .join('');
    inspector.classList.add('visible');
  }

  function updateProgress({ completed, total, percent, lastLabel, stats }) {
    progressFill.style.width = `${percent}%`;
    loadingPercent.textContent = `${percent}%`;
    loadingStatusText.textContent = `Loaded ${lastLabel} (${completed}/${total})`;

    for (const [key, info] of Object.entries(stats)) {
      const item = root.querySelector(`.dataset-item[data-ds="${key}"]`);
      if (!item) continue;
      const badge = item.querySelector('.ds-badge');
      item.classList.toggle('loaded', info.status === 'loaded');
      item.classList.toggle('error', info.status === 'error');
      badge.textContent = info.status === 'loaded' ? `${info.count}` : 'ERR';
    }
  }

  function setLoadingStatus(text) {
    loadingStatusText.textContent = text;
  }

  function finishLoading({ originLat, originLon, counts, totalFeatures }) {
    statusDot.classList.remove('loading');
    subtitle.textContent = `SOUTH MUMBAI 2075 • ${originLat.toFixed(4)}°N, ${originLon.toFixed(4)}°E`;
    datasetSummary.textContent = `12/12 GEOJSON ACTIVE • ${totalFeatures.toLocaleString()} FEATURES`;

    document.getElementById('tel-bldg').textContent = counts.buildings;
    document.getElementById('tel-road').textContent = counts.roads;
    document.getElementById('tel-rail').textContent = counts.railway;
    document.getElementById('tel-ev').textContent = counts.mumbai2075;

    for (const [key, val] of Object.entries(counts)) {
      const el = root.querySelector(`[data-count="${key}"]`);
      if (el) el.textContent = val;
    }

    setTimeout(() => {
      overlay.classList.add('hidden');
    }, 280);
  }

  return {
    updateProgress,
    setLoadingStatus,
    finishLoading,
    showBuildingInfo,
  };
}
