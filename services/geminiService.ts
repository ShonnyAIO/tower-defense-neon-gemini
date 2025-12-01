
import { GoogleGenAI, Type } from "@google/genai";
import { LevelData, EnemyType, Coordinate, Wave } from '../types';
import { GRID_W, GRID_H } from '../constants';

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API Key not found in process.env.API_KEY");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateLevelAI = async (difficulty: 'Easy' | 'Medium' | 'Hard', theme: string): Promise<LevelData | null> => {
  const ai = getAiClient();
  if (!ai) return null;

  const prompt = `
    Create a HARD and challenging level for a grid-based Tower Defense game.
    Grid Size: ${GRID_W}x${GRID_H}.
    Difficulty: ${difficulty}.
    Theme: ${theme}.
    
    The level must have:
    1. A single continuous path defined by a list of Waypoints (coordinates).
    2. The path must start at x=0 and end at x=${GRID_W - 1}.
    3. The path should be complex with turns to give towers more time.
    4. A list of 12 to 15 waves of enemies with steep difficulty progression.
    5. Early waves should have 15+ enemies, later waves should have 30-50 enemies.
    6. Use a variety of enemy types: BASIC, FAST, TANK, BOSS, FLYING (ignores path), HEALER (heals nearby).
    7. Ensure spawnInterval is low (20-40) for fast paced action in later waves.
    
    Return pure JSON with this structure:
    {
      "name": "Level Name",
      "description": "Short flavor text describing the mission.",
      "waypoints": [{"x": number, "y": number}, ...],
      "waves": [
        {"enemyCount": number, "enemyType": "BASIC"|"FAST"|"TANK"|"BOSS"|"FLYING"|"HEALER", "spawnInterval": number}
      ]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            waypoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  x: { type: Type.INTEGER },
                  y: { type: Type.INTEGER }
                }
              }
            },
            waves: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  enemyCount: { type: Type.INTEGER },
                  enemyType: { type: Type.STRING, enum: Object.values(EnemyType) },
                  spawnInterval: { type: Type.INTEGER, description: "Frames between spawns (60 = 1 sec)" }
                }
              }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    
    const data = JSON.parse(text);
    // Validation / Sanitization
    const sanitizedWaves = Array.isArray(data.waves) 
      ? data.waves.map((w: any) => ({
          ...w,
          // Ensure at least 5 enemies to prevent instant win, or strictly 1 if data is weird
          enemyCount: Math.max(5, w.enemyCount || 5) 
        }))
      : [];
      
    // If no waves generated, fallback
    if (sanitizedWaves.length === 0) {
        return null;
    }

    const sanitizedData: LevelData = {
        name: data.name || "Unknown Sector",
        description: data.description || "No data available.",
        waypoints: Array.isArray(data.waypoints) ? data.waypoints : [],
        waves: sanitizedWaves
    };

    return sanitizedData;
    
  } catch (error) {
    console.error("Gemini Level Generation Failed:", error);
    return null;
  }
};

export const getTacticalAdvice = async (gameState: any): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "Tactical uplink offline.";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are a sci-fi tactical advisor. The player has ${gameState.lives} lives and ${gameState.money} credits. Current wave: ${gameState.wave}. Give a short, intense one-sentence tactical advice.`,
    });
    return response.text || "Hold the line!";
  } catch (e) {
    return "Communications jammed.";
  }
}
