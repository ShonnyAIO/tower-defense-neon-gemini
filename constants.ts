
import { TowerType, TowerConfig, EnemyType, EnemyConfig } from './types';

export const TILE_SIZE = 40;
export const GRID_W = 24; // 960px width
export const GRID_H = 16; // 640px height

export const FPS = 60;

export const TOWER_TYPES: Record<TowerType, TowerConfig> = {
  [TowerType.BLASTER]: {
    type: TowerType.BLASTER,
    name: "Blaster",
    cost: 60,
    range: 120,
    damage: 30, // Slight buff
    cooldown: 30,
    color: '#3b82f6', // blue-500
    description: "Balanced damage and rate of fire."
  },
  [TowerType.RAPID]: {
    type: TowerType.RAPID,
    name: "Minigun",
    cost: 140,
    range: 100,
    damage: 12, // Slight buff
    cooldown: 5,
    color: '#eab308', // yellow-500
    description: "High fire rate, low damage."
  },
  [TowerType.SNIPER]: {
    type: TowerType.SNIPER,
    name: "Railgun",
    cost: 220,
    range: 300,
    damage: 150, // Buff
    cooldown: 90,
    color: '#ef4444', // red-500
    description: "Massive range and damage, slow reload."
  },
  [TowerType.FREEZER]: {
    type: TowerType.FREEZER,
    name: "Cryo",
    cost: 160,
    range: 110,
    damage: 10,
    cooldown: 40,
    color: '#06b6d4', // cyan-500
    description: "Slows enemies down."
  }
};

export const ENEMY_TYPES: Record<EnemyType, EnemyConfig> = {
  [EnemyType.BASIC]: {
    type: EnemyType.BASIC,
    hp: 120, // Increased from 80
    speed: 1.5,
    reward: 8, // Reduced reward
    color: '#a855f7', // purple-500
    radius: 12
  },
  [EnemyType.FAST]: {
    type: EnemyType.FAST,
    hp: 80, // Increased from 50
    speed: 3.0,
    reward: 12,
    color: '#f472b6', // pink-400
    radius: 10
  },
  [EnemyType.TANK]: {
    type: EnemyType.TANK,
    hp: 800, // Increased from 500
    speed: 0.7,
    reward: 45,
    color: '#22c55e', // green-500
    radius: 18
  },
  [EnemyType.BOSS]: {
    type: EnemyType.BOSS,
    hp: 8000, // Doubled
    speed: 0.5,
    reward: 800,
    color: '#dc2626', // red-600
    radius: 24
  },
  [EnemyType.FLYING]: {
    type: EnemyType.FLYING,
    hp: 100,
    speed: 2.2,
    reward: 15,
    color: '#fbbf24', // amber-400
    radius: 10,
    isFlying: true
  },
  [EnemyType.HEALER]: {
    type: EnemyType.HEALER,
    hp: 250,
    speed: 1.1,
    reward: 25,
    color: '#10b981', // emerald-500
    radius: 14,
    healRadius: 100,
    healPower: 30,
    healInterval: 60 // 1 second
  }
};

// Default level if AI fails or initial load
export const DEFAULT_LEVEL: { waypoints: {x:number, y:number}[], waves: any[] } = {
  waypoints: [
    { x: 0, y: 2 },
    { x: 5, y: 2 },
    { x: 5, y: 10 },
    { x: 12, y: 10 },
    { x: 12, y: 4 },
    { x: 18, y: 4 },
    { x: 18, y: 12 },
    { x: 23, y: 12 }
  ],
  waves: [
    { enemyCount: 15, enemyType: EnemyType.BASIC, spawnInterval: 45 },
    { enemyCount: 20, enemyType: EnemyType.FAST, spawnInterval: 30 },
    { enemyCount: 10, enemyType: EnemyType.FLYING, spawnInterval: 40 },
    { enemyCount: 30, enemyType: EnemyType.BASIC, spawnInterval: 35 },
    { enemyCount: 8, enemyType: EnemyType.TANK, spawnInterval: 65 },
    { enemyCount: 15, enemyType: EnemyType.HEALER, spawnInterval: 50 },
    { enemyCount: 40, enemyType: EnemyType.FAST, spawnInterval: 20 },
    { enemyCount: 20, enemyType: EnemyType.FLYING, spawnInterval: 35 },
    { enemyCount: 15, enemyType: EnemyType.TANK, spawnInterval: 60 },
    { enemyCount: 50, enemyType: EnemyType.BASIC, spawnInterval: 20 },
    { enemyCount: 25, enemyType: EnemyType.HEALER, spawnInterval: 45 },
    { enemyCount: 3, enemyType: EnemyType.BOSS, spawnInterval: 120 }
  ]
};
