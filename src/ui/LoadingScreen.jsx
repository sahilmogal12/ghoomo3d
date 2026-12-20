import React from 'react';

export default function LoadingScreen({ visible }) {
  if (!visible) return null;
  return (
    <div className="loading-screen">
      <div className="loading-inner">
        <div className="loading-logo">Ghoomo3D</div>
        <div className="loading-sub">3D ARCHITECTURAL DIORAMA</div>
        <div className="loading-bar">
          <div className="loading-bar-fill" />
        </div>
      </div>
    </div>
  );
}
