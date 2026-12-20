import React from 'react';

const NAV_ITEMS = ['Explore', 'Landmarks', 'Culture', 'Stories'];

export default function TopNav({
  activeTab,
  onTabChange,
  autoRotate,
  onToggleAutoRotate,
  isNight,
  onToggleNight,
}) {
  return (
    <header className="top-nav">
      <div className="brand">
        <span className="brand-name">Ghoomo3D</span>
      </div>

      <nav className="nav-pill-bar spatial-glass" aria-label="Primary">
        <div className="nav-segments">
          {NAV_ITEMS.map((item, idx) => (
            <React.Fragment key={item}>
              {idx > 0 && <span className="nav-divider" />}
              <button
                type="button"
                className={`nav-link ${activeTab === item ? 'active' : ''}`}
                onClick={() => onTabChange(item)}
              >
                {item}
              </button>
            </React.Fragment>
          ))}
        </div>
        <button
          type="button"
          className={`btn-360-circle ${autoRotate ? 'active' : ''}`}
          onClick={onToggleAutoRotate}
          title="Toggle 360° Orbit"
          aria-label="Toggle 360° Orbit"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-3.2-6.9" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
        </button>
      </nav>

      <div className="top-right-actions">
        <button
          type="button"
          className="spatial-circle-btn spatial-glass"
          onClick={onToggleNight}
          title={isNight ? 'Switch to Day' : 'Switch to Night'}
          aria-label="Toggle Day or Night"
        >
          {isNight ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <line x1="12" y1="2" x2="12" y2="4" />
              <line x1="12" y1="20" x2="12" y2="22" />
              <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
              <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
              <line x1="2" y1="12" x2="4" y2="12" />
              <line x1="20" y1="12" x2="22" y2="12" />
            </svg>
          )}
        </button>
        <div className="spatial-status-pill spatial-glass">
          <span className="status-dot" />
          <span>{isNight ? 'Night' : 'Day'}</span>
        </div>
      </div>
    </header>
  );
}
