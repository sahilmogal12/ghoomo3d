import React, { useEffect, useState } from 'react';

export default function LandmarkPanel({ landmark, onClose }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [landmark]);

  if (!landmark) return null;

  return (
    <aside className="landmark-panel spatial-glass">
      <div className="panel-photo-wrap">
        {!imgError ? (
          <img
            src={landmark.photo}
            alt={landmark.name}
            className="panel-photo"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="panel-photo-fallback">{landmark.name}</div>
        )}
        <button type="button" className="panel-close" onClick={onClose} aria-label="Close">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div className="panel-body">
        <div className="panel-title-row">
          <h2 className="panel-title">{landmark.name}</h2>
          <span className="panel-badge">★ {landmark.category}</span>
        </div>
        <div className="panel-location">{landmark.location}</div>
        <p className="panel-desc">{landmark.description}</p>

        {landmark.gallery?.length > 0 && (
          <div className="panel-gallery">
            {landmark.gallery.map((src, i) => (
              <img key={i} src={src} alt={`${landmark.name} ${i + 1}`} className="gallery-thumb" />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
