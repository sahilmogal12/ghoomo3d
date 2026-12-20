import React from 'react';
import { LANDMARKS } from '../data/landmarks.js';

export default function BottomCarousel({ selectedId, onSelect }) {
  return (
    <div className="bottom-carousel-wrap">
      <div className="bottom-carousel spatial-glass">
        {LANDMARKS.map((lm) => (
          <button
            key={lm.id}
            type="button"
            className={`carousel-card ${selectedId === lm.id ? 'active' : ''}`}
            onClick={() => onSelect(lm)}
          >
            <span className="carousel-name">{lm.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
