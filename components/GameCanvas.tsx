import React, { useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import { 
  TILE_SIZE, GRID_W, GRID_H, TOWER_TYPES, ENEMY_TYPES
} from '../constants';
import { 
  LevelData, TowerType, TowerEntity, EnemyEntity, Projectile, 
  Particle, EnemyType
} from '../types';
import { soundManager } from '../utils/soundManager';

export interface GameCanvasHandle {
  upgradeTower: (towerId: string) => void;
}

interface GameCanvasProps {
  levelData: LevelData;
  selectedTowerType: TowerType | null;
  onTowerSelect: (tower: TowerEntity | null) => void;
  money: number;
  setMoney: React.Dispatch<React.SetStateAction<number>>;
  setLives: React.Dispatch<React.SetStateAction<number>>;
  setWave: React.Dispatch<React.SetStateAction<number>>;
  gameState: 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'VICTORY';
  setGameState: React.Dispatch<React.SetStateAction<'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'VICTORY'>>;
  resetKey: number;
}

const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(({ 
  levelData, selectedTowerType, onTowerSelect, money, setMoney, setLives, setWave, gameState, setGameState, resetKey
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Game State Refs (Mutable for performance)
  const towersRef = useRef<TowerEntity[]>([]);
  const enemiesRef = useRef<EnemyEntity[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  
  const waveIndexRef = useRef(0);
  const waveFrameCounterRef = useRef(0);
  const enemiesSpawnedInWaveRef = useRef(0);
  const moneyRef = useRef(money); // Sync ref for loop access
  const livesRef = useRef(20);
  const gameTimeRef = useRef(0);

  // Expose methods to parent
  useImperativeHandle(ref, () => ({
    upgradeTower: (towerId: string) => {
      const tower = towersRef.current.find(t => t.id === towerId);
      if (tower && tower.level < 3) {
        tower.level += 1;
        tower.damage = Math.floor(tower.damage * 1.5);
        tower.range = Math.floor(tower.range * 1.2);
        tower.cooldown = Math.max(5, Math.floor(tower.cooldown * 0.85));
        
        spawnParticle(tower.x * TILE_SIZE + TILE_SIZE/2, tower.y * TILE_SIZE + TILE_SIZE/2, '#fbbf24', 15);
        soundManager.playShoot(TowerType.BLASTER); // Reuse sound for now
      }
    }
  }));

  // Sync React state to Refs when props change
  useEffect(() => {
    moneyRef.current = money;
  }, [money]);

  // Reset game when level changes or resetKey increments
  useEffect(() => {
    towersRef.current = [];
    enemiesRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    waveIndexRef.current = 0;
    waveFrameCounterRef.current = 0;
    enemiesSpawnedInWaveRef.current = 0;
    livesRef.current = 20;
    gameTimeRef.current = 0;
    onTowerSelect(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelData, resetKey]);

  // Handle Game State Sounds
  useEffect(() => {
    if (gameState === 'GAMEOVER') {
        soundManager.playGameOver();
    } else if (gameState === 'VICTORY') {
        soundManager.playVictory();
    }
  }, [gameState]);

  const spawnParticle = (x: number, y: number, color: string, count: number = 5) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        id: Math.random().toString(),
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 4,
        life: 30 + Math.random() * 20,
        color
      });
    }
  };

  const update = () => {
    if (gameState !== 'PLAYING') return;

    gameTimeRef.current++;

    // --- Wave Management ---
    const waves = levelData.waves || [];
    
    // Safety check: if waves are somehow empty, trigger victory or handle gracefully
    if (waves.length === 0) {
       setGameState('VICTORY');
       return;
    }

    const currentWave = waves[waveIndexRef.current];

    if (currentWave) {
      // Ensure we have a valid count >= 1
      const safeEnemyCount = Math.max(1, currentWave.enemyCount || 1);

      if (enemiesSpawnedInWaveRef.current < safeEnemyCount) {
        waveFrameCounterRef.current++;
        if (waveFrameCounterRef.current >= currentWave.spawnInterval) {
          
          // Spawn Enemy
          const config = ENEMY_TYPES[currentWave.enemyType];
          const waypoints = levelData.waypoints || [];
          
          if (waypoints.length === 0) {
            setGameState('PAUSED'); // Stop if no path
            return; 
          }

          const startNode = waypoints[0]; 
          
          if (startNode && config) {
            enemiesRef.current.push({
              ...config,
              id: Math.random().toString(),
              x: startNode.x * TILE_SIZE + TILE_SIZE / 2,
              y: startNode.y * TILE_SIZE + TILE_SIZE / 2,
              currentHp: config.hp,
              maxHp: config.hp, // Store maxHp for calculations
              pathIndex: 0,
              distanceTraveled: 0,
              frozen: 0,
              lastHealFrame: 0
            });
            enemiesSpawnedInWaveRef.current++;
            waveFrameCounterRef.current = 0;
          }
        }
      } else if (enemiesRef.current.length === 0) {
        // Wave Complete (All enemies dead)
        if (waveIndexRef.current < waves.length - 1) {
          waveIndexRef.current++;
          enemiesSpawnedInWaveRef.current = 0;
          waveFrameCounterRef.current = -300; // 5 second delay between waves
          setWave(waveIndexRef.current + 1); // Update UI wave counter
          soundManager.playWaveStart(); 
        } else {
          setGameState('VICTORY');
        }
      }
    } else {
      // Index out of bounds? Victory
      setGameState('VICTORY');
    }

    // --- Towers ---
    towersRef.current.forEach(tower => {
      // Cooldown
      if (gameTimeRef.current - tower.lastFired < tower.cooldown) return;

      // Find Target
      let target: EnemyEntity | null = null;
      let maxDistTraveled = -1;

      for (const enemy of enemiesRef.current) {
        const dx = enemy.x - (tower.x * TILE_SIZE + TILE_SIZE/2);
        const dy = enemy.y - (tower.y * TILE_SIZE + TILE_SIZE/2);
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist <= tower.range) {
          if (enemy.distanceTraveled > maxDistTraveled) {
            maxDistTraveled = enemy.distanceTraveled;
            target = enemy;
          }
        }
      }

      if (target) {
        tower.lastFired = gameTimeRef.current;
        tower.targetId = target.id;
        soundManager.playShoot(tower.type);
        projectilesRef.current.push({
          id: Math.random().toString(),
          x: tower.x * TILE_SIZE + TILE_SIZE/2,
          y: tower.y * TILE_SIZE + TILE_SIZE/2,
          targetId: target.id,
          damage: tower.damage,
          speed: 10, 
          color: tower.color,
          type: tower.type
        });
      }
    });

    // --- Projectiles ---
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
      const p = projectilesRef.current[i];
      const target = enemiesRef.current.find(e => e.id === p.targetId);

      if (!target) {
        projectilesRef.current.splice(i, 1);
        continue;
      }

      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.sqrt(dx*dx + dy*dy);

      if (dist < p.speed) {
        // Hit
        target.currentHp -= p.damage;
        if (p.type === TowerType.FREEZER) {
          target.frozen = 60; 
        }
        
        spawnParticle(target.x, target.y, p.color, 3);
        projectilesRef.current.splice(i, 1);

        if (target.currentHp <= 0) {
          // Kill
          moneyRef.current += target.reward;
          setMoney(moneyRef.current);
          spawnParticle(target.x, target.y, '#ffffff', 8);
          soundManager.playExplosion();
        }
      } else {
        const angle = Math.atan2(dy, dx);
        p.x += Math.cos(angle) * p.speed;
        p.y += Math.sin(angle) * p.speed;
      }
    }

    // --- Enemies ---
    for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
      const enemy = enemiesRef.current[i];
      
      if (enemy.currentHp <= 0) {
        enemiesRef.current.splice(i, 1);
        continue;
      }

      // Healer Logic
      if (enemy.type === EnemyType.HEALER && enemy.healPower && enemy.healRadius && enemy.healInterval) {
        if (gameTimeRef.current - (enemy.lastHealFrame || 0) > enemy.healInterval) {
           let healedSome = false;
           enemiesRef.current.forEach(other => {
             if (other !== enemy) {
               const dist = Math.sqrt(Math.pow(enemy.x - other.x, 2) + Math.pow(enemy.y - other.y, 2));
               if (dist <= (enemy.healRadius || 0)) {
                 if (other.currentHp < other.maxHp) {
                   other.currentHp = Math.min(other.currentHp + (enemy.healPower || 0), other.maxHp);
                   spawnParticle(other.x, other.y, '#10b981', 2); 
                   healedSome = true;
                 }
               }
             }
           });
           if (healedSome) {
              enemy.lastHealFrame = gameTimeRef.current;
              spawnParticle(enemy.x, enemy.y, '#ffffff', 4); 
           }
        }
      }

      // Movement Logic
      const waypoints = levelData.waypoints || [];
      let moveSpeed = enemy.speed;
      
      if (enemy.frozen > 0) {
        moveSpeed *= 0.5;
        enemy.frozen--;
      }

      let targetX, targetY, reachedTarget = false;
      let distToNext = 0;

      if (enemy.isFlying) {
         if (waypoints.length > 0) {
           const finalNode = waypoints[waypoints.length - 1];
           targetX = finalNode.x * TILE_SIZE + TILE_SIZE / 2;
           targetY = finalNode.y * TILE_SIZE + TILE_SIZE / 2;

           const dx = targetX - enemy.x;
           const dy = targetY - enemy.y;
           distToNext = Math.sqrt(dx*dx + dy*dy);
           
           if (distToNext < moveSpeed) {
              reachedTarget = true; 
           } else {
             const angle = Math.atan2(dy, dx);
             enemy.x += Math.cos(angle) * moveSpeed;
             enemy.y += Math.sin(angle) * moveSpeed;
             enemy.distanceTraveled += moveSpeed;
           }
         }
      } else {
        if (enemy.pathIndex >= waypoints.length - 1) {
          reachedTarget = true; 
        } else {
          const currentTargetNode = waypoints[enemy.pathIndex + 1];
          if (currentTargetNode) {
            targetX = currentTargetNode.x * TILE_SIZE + TILE_SIZE/2;
            targetY = currentTargetNode.y * TILE_SIZE + TILE_SIZE/2;

            const dx = targetX - enemy.x;
            const dy = targetY - enemy.y;
            distToNext = Math.sqrt(dx*dx + dy*dy);

            if (distToNext < moveSpeed) {
              enemy.x = targetX;
              enemy.y = targetY;
              enemy.pathIndex++;
              enemy.distanceTraveled += distToNext;
              if (enemy.pathIndex >= waypoints.length - 1) {
                reachedTarget = true;
              }
            } else {
              const angle = Math.atan2(dy, dx);
              enemy.x += Math.cos(angle) * moveSpeed;
              enemy.y += Math.sin(angle) * moveSpeed;
              enemy.distanceTraveled += moveSpeed;
            }
          }
        }
      }

      if (reachedTarget) {
        livesRef.current -= 1;
        setLives(livesRef.current);
        enemiesRef.current.splice(i, 1);
        if (livesRef.current <= 0) {
          setGameState('GAMEOVER');
        }
      }
    }

    // Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) particlesRef.current.splice(i, 1);
    }
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#0f172a'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_W; x++) {
      ctx.beginPath(); ctx.moveTo(x * TILE_SIZE, 0); ctx.lineTo(x * TILE_SIZE, GRID_H * TILE_SIZE); ctx.stroke();
    }
    for (let y = 0; y <= GRID_H; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * TILE_SIZE); ctx.lineTo(GRID_W * TILE_SIZE, y * TILE_SIZE); ctx.stroke();
    }

    // Path
    if (levelData.waypoints && levelData.waypoints.length > 0) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = TILE_SIZE * 0.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      levelData.waypoints.forEach((p, i) => {
        const x = p.x * TILE_SIZE + TILE_SIZE/2;
        const y = p.y * TILE_SIZE + TILE_SIZE/2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Neon Guide
      ctx.strokeStyle = '#06b6d4'; 
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#06b6d4';
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Towers
    towersRef.current.forEach(t => {
      const cx = t.x * TILE_SIZE + TILE_SIZE/2;
      const cy = t.y * TILE_SIZE + TILE_SIZE/2;
      
      // Base
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(t.x * TILE_SIZE + 4, t.y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      
      // Level Indicators
      ctx.fillStyle = '#f59e0b'; // Amber
      for (let i = 0; i < t.level; i++) {
        // Draw small stars/dots indicating level
        ctx.beginPath();
        // Offset dots so they don't overlap too much
        ctx.arc(t.x * TILE_SIZE + 8 + (i * 6), t.y * TILE_SIZE + 8, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Turret
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();

      // Barrel
      let angle = 0;
      if (t.targetId) {
        const target = enemiesRef.current.find(e => e.id === t.targetId);
        if (target) {
          angle = Math.atan2(target.y - cy, target.x - cx);
        }
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, -3, 18, 6);
      ctx.restore();
    });

    // Enemies
    enemiesRef.current.forEach(e => {
      const enemyConfig = ENEMY_TYPES[e.type];
      if (e.isFlying) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.arc(e.x + 6, e.y + 6, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = e.frozen > 0 ? '#67e8f9' : e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();

      if (e.type === EnemyType.HEALER) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x - 4, e.y);
        ctx.lineTo(e.x + 4, e.y);
        ctx.moveTo(e.x, e.y - 4);
        ctx.lineTo(e.x, e.y + 4);
        ctx.stroke();
      }
      
      // HP Bar
      const hpPct = e.currentHp / (e.maxHp || 1);
      ctx.fillStyle = 'red';
      ctx.fillRect(e.x - 10, e.y - e.radius - 6, 20, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(e.x - 10, e.y - e.radius - 6, Math.max(0, 20 * hpPct), 4);
    });

    // Projectiles
    projectilesRef.current.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Particles
    particlesRef.current.forEach(p => {
      ctx.globalAlpha = p.life / 30;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (gameState === 'GAMEOVER' || gameState === 'VICTORY') return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    // Responsive click handling
    // Get the bounding rect (display size) and calculate scale factors vs logical size
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    // Map click coordinates to logical grid coordinates
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;
    
    const gx = Math.floor(clickX / TILE_SIZE);
    const gy = Math.floor(clickY / TILE_SIZE);

    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return;
    
    // 1. Check if clicking on an existing tower (Selection)
    const existingTower = towersRef.current.find(t => t.x === gx && t.y === gy);
    if (existingTower) {
      onTowerSelect(existingTower);
      return;
    }

    // 2. Build new tower
    if (!selectedTowerType) {
       onTowerSelect(null); // Deselect if clicking empty space with no build tool
       return;
    }

    // Check path collision
    let onPath = false;
    if (levelData.waypoints && levelData.waypoints.length > 1) {
      for (let i = 0; i < levelData.waypoints.length - 1; i++) {
        const p1 = levelData.waypoints[i];
        const p2 = levelData.waypoints[i+1];
        const minX = Math.min(p1.x, p2.x);
        const maxX = Math.max(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);

        if (gx >= minX && gx <= maxX && gy >= minY && gy <= maxY) {
          onPath = true;
          break;
        }
      }
    }

    if (onPath) return; 

    // Cost check
    const towerConfig = TOWER_TYPES[selectedTowerType];
    if (moneyRef.current >= towerConfig.cost) {
      moneyRef.current -= towerConfig.cost;
      setMoney(moneyRef.current);
      
      const newTower: TowerEntity = {
        ...towerConfig,
        id: Math.random().toString(),
        x: gx,
        y: gy,
        lastFired: 0,
        targetId: null,
        level: 1
      };
      
      towersRef.current.push(newTower);
      spawnParticle(gx * TILE_SIZE + TILE_SIZE/2, gy * TILE_SIZE + TILE_SIZE/2, '#ffffff', 10);
      soundManager.playShoot(selectedTowerType);
      
      // Auto-select the new tower
      onTowerSelect(newTower);
    }
  };

  useEffect(() => {
    let animationId: number;
    const loop = () => {
      update();
      draw();
      animationId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(animationId);
  }, [gameState, levelData, resetKey]);

  return (
    <canvas 
      ref={canvasRef} 
      width={GRID_W * TILE_SIZE} 
      height={GRID_H * TILE_SIZE}
      className="w-full h-auto max-w-full max-h-full object-contain cursor-crosshair shadow-2xl rounded-lg border border-slate-700 bg-slate-900"
      style={{ aspectRatio: `${GRID_W}/${GRID_H}` }}
      onClick={handleCanvasClick}
    />
  );
});

export default GameCanvas;