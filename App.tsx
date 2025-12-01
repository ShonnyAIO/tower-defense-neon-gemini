import React, { useState, useEffect, useRef } from 'react';
import GameCanvas, { GameCanvasHandle } from './components/GameCanvas';
import { DEFAULT_LEVEL, TOWER_TYPES } from './constants';
import { LevelData, TowerType, TowerEntity } from './types';
import { generateLevelAI, getTacticalAdvice } from './services/geminiService';
import { soundManager } from './utils/soundManager';

const App: React.FC = () => {
  const [levelData, setLevelData] = useState<LevelData>(DEFAULT_LEVEL as any);
  const [selectedTower, setSelectedTower] = useState<TowerType | null>(null);
  const [inspectedTower, setInspectedTower] = useState<TowerEntity | null>(null);
  
  const [money, setMoney] = useState(400);
  const [lives, setLives] = useState(20);
  const [wave, setWave] = useState(1);
  const [gameState, setGameState] = useState<'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'VICTORY'>('PAUSED');
  const [resetKey, setResetKey] = useState(0); 
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string>("Systems online. Awaiting command.");
  const [theme, setTheme] = useState("Cyberpunk City");
  const [isMuted, setIsMuted] = useState(soundManager.isMuted());

  const canvasRef = useRef<GameCanvasHandle>(null);

  const handleGenerateLevel = async () => {
    soundManager.init();
    if (isGenerating) return;
    setIsGenerating(true);
    setAiAdvice("Accessing satellite data... Generating tactical map...");
    
    // Reset Stats for new level
    setMoney(400);
    setLives(20);
    setWave(1);
    setResetKey(prev => prev + 1); // Triggers canvas cleanup
    
    const newLevel = await generateLevelAI('Hard', theme);
    if (newLevel) {
      setLevelData(newLevel);
      setGameState('PAUSED');
      setAiAdvice(`New sector loaded: ${newLevel.name}. ${newLevel.description}`);
    } else {
      setAiAdvice("Connection failed. Using simulation fallback.");
      setGameState('PAUSED');
    }
    setIsGenerating(false);
  };

  const handleRestart = () => {
    soundManager.init();
    setGameState('PAUSED');
    setMoney(400);
    setLives(20);
    setWave(1);
    setResetKey(prev => prev + 1); // Triggers clearing of towers/enemies in GameCanvas
    setAiAdvice("System rebooted. Tactical map reset.");
    setInspectedTower(null);
  };

  const toggleMute = () => {
    setIsMuted(soundManager.toggleMute());
  };

  const handleStartResume = () => {
    soundManager.init();
    setGameState('PLAYING');
  };

  const handleTowerSelect = (towerType: TowerType) => {
    setSelectedTower(towerType);
    setInspectedTower(null); // Deselect existing tower inspection
  };

  const handleMapTowerSelect = (tower: TowerEntity | null) => {
    setInspectedTower(tower);
    if (tower) setSelectedTower(null); // Stop building mode if inspecting
  };

  const handleUpgradeTower = () => {
    if (!inspectedTower) return;
    const upgradeCost = Math.floor(inspectedTower.cost * 1.5 * inspectedTower.level);
    if (money >= upgradeCost && inspectedTower.level < 3) {
      setMoney(prev => prev - upgradeCost);
      canvasRef.current?.upgradeTower(inspectedTower.id);
      // Optimistically update inspected tower for UI
      setInspectedTower({
        ...inspectedTower,
        level: inspectedTower.level + 1,
        damage: Math.floor(inspectedTower.damage * 1.5),
        range: Math.floor(inspectedTower.range * 1.2),
        cooldown: Math.max(5, Math.floor(inspectedTower.cooldown * 0.85))
      });
      setAiAdvice("Tower upgraded. Efficiency increased.");
    } else {
      setAiAdvice("Insufficient funds for upgrade.");
    }
  };

  useEffect(() => {
    if (gameState === 'PLAYING' && wave % 2 === 0) {
      getTacticalAdvice({ lives, money, wave }).then(setAiAdvice);
    }
  }, [wave, gameState]);

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-slate-950 text-slate-200 overflow-hidden font-sans">
      
      {/* Sidebar Controls - Bottom on mobile, Left on Desktop */}
      <aside className="w-full lg:w-80 h-1/3 lg:h-full bg-slate-900 border-t lg:border-t-0 lg:border-r border-slate-800 flex flex-col shadow-2xl z-10 order-last lg:order-first flex-shrink-0">
        <div className="p-4 lg:p-6 border-b border-slate-800 flex justify-between items-center lg:block">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold font-tech text-cyan-400 tracking-wider mb-1 lg:mb-2">NEON DEFENSE</h1>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <span className={`w-2 h-2 rounded-full ${isGenerating ? 'bg-yellow-400 animate-pulse' : 'bg-green-500'}`}></span>
              <span>AI CORE: ONLINE</span>
            </div>
          </div>
          {/* Mobile Mute/Pause Shortcuts */}
          <div className="lg:hidden flex space-x-2">
             <button onClick={toggleMute} className="p-2 text-slate-400 hover:text-white bg-slate-800 rounded">{isMuted ? "🔇" : "🔊"}</button>
          </div>
        </div>

        {/* Dynamic Panel: Tower Select or Inspection */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {inspectedTower ? (
             <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
               <div className="flex justify-between items-start mb-4">
                 <div>
                   <h3 className="text-lg font-bold text-white">{inspectedTower.name}</h3>
                   <div className="text-xs text-cyan-400">Level {inspectedTower.level} / 3</div>
                 </div>
                 <button onClick={() => setInspectedTower(null)} className="text-slate-500 hover:text-white">✕</button>
               </div>
               
               <div className="space-y-2 text-sm text-slate-300 mb-4">
                 <div className="flex justify-between"><span>Damage</span> <span>{inspectedTower.damage}</span></div>
                 <div className="flex justify-between"><span>Range</span> <span>{inspectedTower.range}</span></div>
                 <div className="flex justify-between"><span>Cooldown</span> <span>{inspectedTower.cooldown}</span></div>
               </div>

               {inspectedTower.level < 3 ? (
                 <button 
                   onClick={handleUpgradeTower}
                   disabled={money < Math.floor(inspectedTower.cost * 1.5 * inspectedTower.level)}
                   className="w-full py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-500 rounded font-bold transition-colors"
                 >
                   UPGRADE (${Math.floor(inspectedTower.cost * 1.5 * inspectedTower.level)})
                 </button>
               ) : (
                 <div className="text-center text-xs text-yellow-500 font-bold border border-yellow-500/30 p-2 rounded">MAX LEVEL</div>
               )}
             </div>
          ) : (
            <>
              {/* Only show generator on desktop or if not inspected to save space */}
              <div className="hidden lg:block mb-6 pb-6 border-b border-slate-800">
                  <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">Mission Generator</h2>
                  <div className="flex flex-col space-y-3">
                    <input 
                      type="text" 
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                      className="bg-slate-900 border border-slate-700 text-sm p-2 rounded text-slate-300 focus:border-cyan-500 outline-none"
                      placeholder="Enter Theme"
                    />
                    <button 
                      onClick={handleGenerateLevel}
                      disabled={isGenerating}
                      className={`py-2 px-4 rounded font-bold text-sm transition-all ${
                        isGenerating 
                          ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
                          : 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 text-white'
                      }`}
                    >
                      {isGenerating ? 'GENERATING...' : 'NEW SECTOR'}
                    </button>
                  </div>
              </div>

              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Defense Systems</h3>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:gap-3">
                {Object.values(TOWER_TYPES).map((tower) => (
                  <button
                    key={tower.type}
                    onClick={() => handleTowerSelect(tower.type)}
                    className={`w-full flex items-center p-2 lg:p-3 rounded-lg border transition-all text-left group ${
                      selectedTower === tower.type 
                        ? 'bg-slate-800 border-cyan-500 ring-1 ring-cyan-500' 
                        : 'bg-slate-900/50 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    <div 
                      className="w-8 h-8 lg:w-10 lg:h-10 rounded-full flex-shrink-0 flex items-center justify-center shadow-lg"
                      style={{ backgroundColor: tower.color }}
                    >
                      <div className="w-3 h-3 lg:w-4 lg:h-4 bg-white/20 rounded-full"></div>
                    </div>
                    <div className="ml-2 lg:ml-3 flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-200 text-sm lg:text-base truncate">{tower.name}</span>
                        <span className="text-yellow-400 text-xs lg:text-sm font-mono ml-1">${tower.cost}</span>
                      </div>
                      <div className="hidden lg:block text-xs text-slate-500 mt-1 truncate">{tower.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Game Area */}
      <main className="flex-1 relative flex flex-col h-2/3 lg:h-full min-h-0">
        {/* Top Bar */}
        <div className="h-14 bg-slate-900/80 border-b border-slate-800 flex items-center px-4 lg:px-6 justify-between backdrop-blur-sm z-10 flex-shrink-0">
          
          {/* Stats Bar (Mobile Optimized) */}
          <div className="flex space-x-4 lg:space-x-8 text-sm lg:text-base">
             <div className="flex items-center space-x-1">
                <span className="text-slate-500 text-xs uppercase">Lives</span>
                <span className="font-bold text-red-400">{lives}</span>
             </div>
             <div className="flex items-center space-x-1">
                <span className="text-slate-500 text-xs uppercase">Creds</span>
                <span className="font-bold text-yellow-400">${money}</span>
             </div>
             <div className="flex items-center space-x-1">
                <span className="text-slate-500 text-xs uppercase">Wave</span>
                <span className="font-bold text-purple-400">{wave}</span>
             </div>
          </div>

          <div className="flex space-x-2 lg:space-x-4 items-center">
            <button onClick={toggleMute} className="hidden lg:block p-2 text-slate-400 hover:text-white transition-colors">
              {isMuted ? "🔇" : "🔊"}
            </button>
            
            {gameState === 'PLAYING' ? (
              <button 
                onClick={() => setGameState('PAUSED')}
                className="px-4 lg:px-6 py-1 bg-yellow-600 hover:bg-yellow-500 text-white rounded font-bold text-xs lg:text-sm shadow-lg"
              >
                PAUSE
              </button>
            ) : (
              <button 
                onClick={handleStartResume}
                disabled={gameState === 'GAMEOVER' || gameState === 'VICTORY'}
                className="px-4 lg:px-6 py-1 bg-green-600 hover:bg-green-500 text-white rounded font-bold text-xs lg:text-sm shadow-lg disabled:opacity-50"
              >
                {gameState === 'PAUSED' ? 'RESUME' : 'START'}
              </button>
            )}
          </div>
        </div>
        
        {/* Advisor Text - Subtle below top bar */}
        <div className="bg-slate-900/50 px-4 py-1 flex items-center space-x-2 text-xs text-cyan-400 border-b border-slate-800/50">
           <span className="font-bold opacity-70">ADVISOR:</span>
           <span className="text-slate-400 truncate">{aiAdvice}</span>
        </div>

        {/* Canvas Container */}
        <div className="flex-1 bg-slate-950 flex items-center justify-center p-2 lg:p-8 overflow-hidden relative">
          <div className="relative w-full h-full flex items-center justify-center">
            <GameCanvas 
              ref={canvasRef}
              levelData={levelData}
              selectedTowerType={selectedTower}
              onTowerSelect={handleMapTowerSelect}
              money={money}
              setMoney={setMoney}
              setLives={setLives}
              setWave={setWave}
              gameState={gameState}
              setGameState={setGameState}
              resetKey={resetKey}
            />

            {/* Overlays */}
            {gameState === 'GAMEOVER' && (
              <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center rounded-lg backdrop-blur-sm animate-fade-in z-20">
                <h2 className="text-3xl lg:text-5xl font-bold font-tech text-red-500 mb-4 tracking-widest text-center">CRITICAL FAILURE</h2>
                <button onClick={handleRestart} className="px-6 py-2 lg:px-8 lg:py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded shadow-lg transition-transform hover:scale-105">
                  REBOOT SYSTEM
                </button>
              </div>
            )}

            {gameState === 'VICTORY' && (
              <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center rounded-lg backdrop-blur-sm animate-fade-in z-20">
                <h2 className="text-3xl lg:text-5xl font-bold font-tech text-cyan-400 mb-4 tracking-widest text-center">SECTOR SECURED</h2>
                <button 
                  onClick={handleGenerateLevel}
                  disabled={isGenerating}
                  className="px-6 py-2 lg:px-8 lg:py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded shadow-lg transition-transform hover:scale-105"
                >
                  {isGenerating ? 'LOADING...' : 'NEXT MISSION'}
                </button>
              </div>
            )}
            
            {gameState === 'PAUSED' && lives === 20 && wave === 1 && (
               <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                 <div className="bg-slate-900/80 px-4 py-3 lg:px-6 lg:py-4 rounded border border-slate-700 backdrop-blur-md animate-bounce">
                   <p className="text-cyan-400 font-bold text-xs lg:text-base">PRESS START TO BEGIN</p>
                 </div>
               </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;