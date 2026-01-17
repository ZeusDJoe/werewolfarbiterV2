
import { GoogleGenAI } from "@google/genai";

export const generateNarration = async (deaths: string[], day: number) => {
  try {
    // Use process.env.API_KEY directly as per guidelines
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const prompt = `You are a dark, mysterious narrator for a Werewolf Kill game. 
    It is Day ${day}. The following happened last night: ${deaths.length > 0 ? deaths.join(", ") : "Nobody died, it was a silent night"}.
    Write a short, immersive atmosphere-setting paragraph (max 3 sentences) in Chinese to announce the morning.`;
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    
    // response.text is a property, not a method
    return response.text || "太阳升起，新的一天开始了。";
  } catch (error) {
    console.error("Narration error:", error);
    return "太阳照常升起，但空气中弥漫着不安的味道。";
  }
};