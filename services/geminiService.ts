import { GoogleGenAI } from "@google/genai";
import { SimulationStats, IntersectionState } from "../types";

const apiKey = process.env.API_KEY || '';

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const analyzeTrafficState = async (
  stats: SimulationStats,
  intersection: IntersectionState,
  queueLengths: Record<string, number>
): Promise<string> => {
  if (!ai) {
    return "Gemini API Key not configured. Unable to generate AI insights.";
  }

  // Detect active strategies
  const greenWaveInfo = intersection.greenWaveActive 
    ? `ACTIVATED. Green light extended for ${intersection.activeDirection} lane due to approaching heavy vehicle.` 
    : "Inactive. Standard rotation.";

  const prompt = `
    You are an advanced Traffic Control AI Agent (MARL) optimized for Carbon Emission Reduction.
    Analyze the current intersection state where 4 lanes (North, East, South, West) rotate green lights sequentially.
    
    Current State:
    - Total CO2 Emitted: ${stats.totalCO2.toFixed(2)}g
    - Signal Phase Active: ${intersection.activeDirection}
    - Queues: N:${queueLengths.N}, S:${queueLengths.S}, E:${queueLengths.E}, W:${queueLengths.W}
    - GREEN WAVE STRATEGY: ${greenWaveInfo}

    Goal: Minimize CO2. 
    Rule 1: Buses and Trucks emit 5x more CO2 when stopping/starting.
    Rule 2: The system monitors the ACTIVE green lane. If a heavy vehicle approaches as the green timer ends, it extends the green light (Green Wave) by 3-5 seconds.

    Provide a concise 2-3 sentence insight.
    Example: "Currently holding Green for Westbound traffic. A heavy truck was detected approaching the stop line, so I extended the green phase to avoid a high-emission stop event."
    Format as a direct thought process from the AI.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "No insight generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error connecting to AI Agent for insight.";
  }
};