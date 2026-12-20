import React, { useState } from 'react';
import MumbaiExperience from './scene/MumbaiExperience.jsx';
import TopNav from './ui/TopNav.jsx';
import LeftControls from './ui/LeftControls.jsx';
import LandmarkPanel from './ui/LandmarkPanel.jsx';
import BottomCarousel from './ui/BottomCarousel.jsx';
import LoadingScreen from './ui/LoadingScreen.jsx';
import { LANDMARKS } from './data/landmarks.js';

export default function App() {
  const [selectedLandmark, setSelectedLandmark] = useState(null);
  const [activeTab, setActiveTab] = useState('Explore');
  const [isNight, setIsNight] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [controlMode, setControlMode] = useState('orbit');
  const [resetTrigger, setResetTrigger] = useState(0);
  const [zoomDelta, setZoomDelta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLayers, setShowLayers] = useState({
    roads: true,
    skyline: true,
    trees: true,
    traffic: true,
  });

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'Landmarks') setSelectedLandmark(LANDMARKS[0]);
    else if (tab === 'Culture') setSelectedLandmark(LANDMARKS[1]);
    else if (tab === 'Stories') setSelectedLandmark(LANDMARKS[3]);
    else if (tab === 'Explore') {
      setSelectedLandmark(null);
      setResetTrigger((n) => n + 1);
    }
  };

  return (
    <div className="app-shell">
      <div className="canvas-wrap">
        <MumbaiExperience
          selectedLandmark={selectedLandmark}
          onSelectLandmark={setSelectedLandmark}
          isNight={isNight}
          autoRotate={autoRotate}
          controlMode={controlMode}
          resetTrigger={resetTrigger}
          zoomDelta={zoomDelta}
          showLayers={showLayers}
          onSceneReady={() => setTimeout(() => setLoading(false), 350)}
        />
      </div>

      <TopNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
        isNight={isNight}
        onToggleNight={() => setIsNight((v) => !v)}
      />

      <LeftControls
        controlMode={controlMode}
        onSetControlMode={setControlMode}
        onZoomIn={() => setZoomDelta({ factor: 0.78, id: Date.now() })}
        onZoomOut={() => setZoomDelta({ factor: 1.28, id: Date.now() })}
        onReset={() => {
          setSelectedLandmark(null);
          setAutoRotate(false);
          setResetTrigger((n) => n + 1);
        }}
        isNight={isNight}
        onToggleNight={() => setIsNight((v) => !v)}
        showLayers={showLayers}
        onToggleLayer={(key) =>
          setShowLayers((prev) => ({ ...prev, [key]: !prev[key] }))
        }
      />

      <LandmarkPanel
        landmark={selectedLandmark}
        onClose={() => setSelectedLandmark(null)}
      />

      <BottomCarousel
        selectedId={selectedLandmark?.id}
        onSelect={(lm) => {
          setAutoRotate(false);
          setSelectedLandmark(lm);
        }}
      />

      <LoadingScreen visible={loading} />
    </div>
  );
}
