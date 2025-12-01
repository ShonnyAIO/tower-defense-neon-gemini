
export interface Coordinate {
  x: number;
  y: number;
}

export enum EnemyType {
  BASIC = 'BASIC',
  FAST = 'FAST',
  TANK = 'TANK',
  BOSS = 'BOSS',
  FLYING = 'FLYING',
  HEALER = 'HEALER'
}

export interface EnemyConfig {
  type: EnemyType;
  hp: number;
  speed: number;
  reward: number;
  color: string;
  radius: number;
  isFlying?: boolean;
  healRadius?: number;
  healPower?: number;
  healInterval?: number; // Frames
}

export interface EnemyEntity extends EnemyConfig {
  id: string;
  x: number;
  y: number;
  currentHp: number;
  maxHp: number; // For health bars
  pathIndex: number; // Current target waypoint index
  distanceTraveled: number;
  frozen: number; // 0 if not frozen, >0 is frames remaining
  lastHealFrame?: number;
}

export enum TowerType {
  BLASTER = 'BLASTER', // Basic
  SNIPER = 'SNIPER',   // Long range, high damage, slow
  FREEZER = 'FREEZER', // Slows enemies
  RAPID = 'RAPID'      // Fast fire, low damage
}

export interface TowerConfig {
  type: TowerType;
  name: string;
  cost: number;
  range: number;
  damage: number;
  cooldown: number; // Frames between shots
  color: string;
  description: string;
}

export interface TowerEntity extends TowerConfig {
  id: string;
  x: number; // Grid X
  y: number; // Grid Y
  lastFired: number; // Timestamp/Frame count
  targetId: string | null;
  level: number; // Upgrade level (1-3)
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  targetId: string;
  damage: number;
  speed: number;
  color: string;
  type: TowerType; // To apply special effects like slow
}

export interface Wave {
  enemyCount: number;
  enemyType: EnemyType;
  spawnInterval: number; // Frames between spawns
  initialDelay?: number;
}

export interface LevelData {
  waypoints: Coordinate[]; // Grid coordinates for path corners
  waves: Wave[];
  description: string;
  name: string;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}
