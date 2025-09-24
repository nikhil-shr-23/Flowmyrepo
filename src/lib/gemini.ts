/**
 * gemini.ts
 * Provides generateDiagram(prompt) and analyzeRepo(url) using @google/generative-ai.
 * Ensures JSON-only response with nodes/edges for React Flow.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

export type DiagramNode = {
  id: string;
  type?: "input" | "default" | "output";
  data: { label: string; color?: string; description?: string };
  position: { x: number; y: number };
};

export type DiagramEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
};

export type DiagramJSON = {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
};

const MODEL_NAME = "gemini-1.5-flash";

function getClient() {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("Missing GOOGLE_API_KEY or NEXT_PUBLIC_GOOGLE_API_KEY");
  return new GoogleGenerativeAI(apiKey);
}

const SYSTEM_INSTRUCTIONS = `You are a diagram generator. Return ONLY JSON adhering to this exact schema:
{
  "nodes": [
    { "id": "string", "type": "input|default|output?", "data": { "label": "string", "color?": "#RRGGBB" }, "position": { "x": number, "y": number } }
  ],
  "edges": [
    { "id": "string", "source": "string", "target": "string", "label?": "string" }
  ]
}
Rules:
- Output JSON only. No code fences.
- Positions must be present.
- If node.type is "input" use it for sources, "output" for sinks; otherwise "default".
- Optionally include data.color (#RRGGBB).`;

export async function generateDiagram(prompt: string): Promise<DiagramJSON> {
  const client = getClient();
  const model = client.getGenerativeModel({ model: MODEL_NAME, systemInstruction: SYSTEM_INSTRUCTIONS });
  const result = await model.generateContent([{ text: prompt }]);
  const text = result.response.text().trim();
  const json = safeParseDiagram(text);
  return json;
}

export async function analyzeRepo(repoUrl: string): Promise<DiagramJSON> {
  const client = getClient();
  const model = client.getGenerativeModel({ model: MODEL_NAME, systemInstruction: SYSTEM_INSTRUCTIONS });
  const guidance = `Analyze this GitHub repository at ${repoUrl} and produce a high-level component/service/data flow. Use generic positions.`;
  const result = await model.generateContent([{ text: guidance }]);
  const text = result.response.text().trim();
  const json = safeParseDiagram(text);
  return json;
}

function safeParseDiagram(text: string): DiagramJSON {
  // Strip possible code fences or prose, extract first JSON object
  const extracted = extractJson(text);
  try {
    const parsed = JSON.parse(extracted) as Partial<DiagramJSON>;
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON root");
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error("Missing nodes/edges arrays");
    return {
      nodes: parsed.nodes as DiagramNode[],
      edges: parsed.edges as DiagramEdge[],
    };
  } catch (e) {
    console.warn("Gemini JSON parse failed; returning fallback", e);
    return {
      nodes: [
        { id: "1", type: "input", data: { label: "Invalid JSON" }, position: { x: 0, y: 100 } },
        { id: "2", type: "output", data: { label: "Check prompt" }, position: { x: 220, y: 100 } },
      ],
      edges: [{ id: "e1-2", source: "1", target: "2", label: "error" }],
    };
  }
}

function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) return text.slice(start, end + 1);
  return text;
}


