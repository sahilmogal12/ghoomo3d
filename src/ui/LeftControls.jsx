import React, { useState } from 'react';

export default function LeftControls({
  controlMode,
  onSetControlMode,
  onZoomIn,
  onZoomOut,
  onReset,
  isNight,
  onToggleNight,
  showLayers,
  onToggleLayer,
}) {
  const [layersOpen, setLayersOpen] = useState(false);

  return (
    <aside className="left-controls">
      <div className="control-dock glass-panel">
        <button
          type="button"
          className={`ctrl-btn ${controlMode === 'orbit' ? 'active' : ''}`}
          onClick={() => onSetControlMode('orbit')}
          data-tooltip="Orbit"
          aria-label="Orbit Mode"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-25 12 12)" />
          </svg>
        </button>
        <button
          type="button"
          className={`ctrl-btn ${controlMode === 'pan' ? 'active' : ''}`}
          onClick={() => onSetControlMode('pan')}
          data-tooltip="Pan"
          aria-label="Pan Mode"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="5 9 2 12 5 15" />
            <polyline points="9 5 12 2 15 5" />
            <polyline points="15 19 12 22 9 19" />
            <polyline points="19 9 22 12 19 15" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <line x1="12" y1="2" x2="12" y2="22" />
          </svg>
        </button>

        <div className="ctrl-sep" />

        <button
          type="button"
          className="ctrl-btn"
          onClick={onZoomIn}
          data-tooltip="Zoom In"
          aria-label="Zoom In"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button
          type="button"
          className="ctrl-btn"
          onClick={onZoomOut}
          data-tooltip="Zoom Out"
          aria-label="Zoom Out"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button
          type="button"
          className="ctrl-btn"
          onClick={onReset}
          data-tooltip="Reset View"
          aria-label="Reset Camera"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 3h6v6" />
            <path d="M9 21H3v-6" />
            <path d="M21 3l-7 7" />
            <path d="M3 21l7-7" />
          </svg>
        </button>

        <div className="ctrl-sep" />

        <button
          type="button"
          className={`ctrl-btn ${isNight ? 'active' : ''}`}
          onClick={onToggleNight}
          data-tooltip={isNight ? 'Night Mode' : 'Day Mode'}
          aria-label="Toggle Day or Night"
        >
          {isNight ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <line x1="12" y1="2" x2="12" y2="4" />
              <line x1="12" y1="20" x2="12" y2="22" />
              <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
              <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
              <line x1="2" y1="12" x2="4" y2="12" />
              <line x1="20" y1="12" x2="22" y2="12" />
              <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
              <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className={`ctrl-btn ${layersOpen ? 'active' : ''}`}
          onClick={() => setLayersOpen((v) => !v)}
          data-tooltip="Layers"
          aria-label="Toggle Scene Layers"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 12 12 17 22 12" />
            <polyline points="2 17 12 22 22 17" />
          </svg>
        </button>
      </div>

      {layersOpen && (
        <div className="layers-popover glass-panel">
          <div className="layers-title">Scene Layers</div>
          {Object.entries(showLayers).map(([key, val]) => (
            <label key={key} className="layer-toggle">
              <span className="layer-name">{key.charAt(0).toUpperCase() + key.slice(1)}</span>
              <input
                type="checkbox"
                checked={val}
                onChange={() => onToggleLayer(key)}
              />
              <span className={`toggle-track ${val ? 'on' : ''}`}>
                <span className="toggle-thumb" />
              </span>
            </label>
          ))}
        </div>
      )}
    </aside>
  );
}
