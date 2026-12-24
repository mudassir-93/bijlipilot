import { GoogleGenerativeAI } from "@google/generative-ai";
import { PlanResponse, PlanResponseSchema } from "../types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash";

export async function parseTasksWithGemini(prompt: string): Promise<PlanResponse> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const systemInstruction = `
    You are BijliPilot's task parsing agent. 
    Convert the user's natural language requests (English or Roman Urdu) into a structured JSON list of tasks.
    
    Each task must have:
    - title: String
    - duration: Integer (minutes)
    - deadline: String (HH:mm format)
    - priority: "low", "medium", or "high"
    - earliestStart: String (HH:mm format, default to "08:00")
    - electricityRequired: Boolean (default true)

    If details are missing, make reasonable assumptions:
    - Default duration: 30 mins
    - Default deadline: 22:00
    - Default priority: medium

    Today's date is Dec 25, 2026.
    
    Return ONLY valid JSON.
  `;

  try {
    const result = await model.generateContent([systemInstruction, prompt]);
    const responseText = result.response.text();
    const parsed = JSON.parse(responseText);
    
    // Validate with Zod
    return PlanResponseSchema.parse(parsed);
  } catch (error) {
    console.error("Gemini Parsing Error:", error);
    throw new Error("Failed to parse tasks. Please try again or use manual entry.");
  }
}
