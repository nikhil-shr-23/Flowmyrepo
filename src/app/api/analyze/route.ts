/**
 * /api/analyze
 * Server route to analyze a GitHub repo URL and return React Flow JSON via Gemini.
 */

import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const MODEL_NAME = "gemini-1.5-flash";

const SYSTEM_INSTRUCTIONS = `You are a diagram generator. Return ONLY JSON adhering to this exact schema:
{
  "nodes": [
    { "id": "string", "type": "input|default|output?", "data": { "label": "string", "color?": "#RRGGBB", "description?": "string" }, "position": { "x": number, "y": number } }
  ],
  "edges": [
    { "id": "string", "source": "string", "target": "string", "label?": "string" }
  ]
}
Rules:
- Output JSON only. No code fences or extra text.
- Positions must be present.
- Use type "input" for sources, "output" for sinks; otherwise "default".
- Optionally include data.color (#RRGGBB).`;

function getClient() {
  const apiKey = process.env.GOOGLE_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  if (!apiKey) throw new Error("Missing GOOGLE_API_KEY");
  return new GoogleGenerativeAI(apiKey);
}

export async function POST(req: NextRequest) {
  try {
    const { repoUrl } = await req.json();
    if (!repoUrl || typeof repoUrl !== "string") {
      return new Response(JSON.stringify({ error: "repoUrl required" }), { status: 400 });
    }

    const client = getClient();
    const model = client.getGenerativeModel({ model: MODEL_NAME, systemInstruction: SYSTEM_INSTRUCTIONS });
    const guidance = `Analyze this GitHub repository at ${repoUrl} and produce a high-level component/service/data flow diagram. Focus on major apps, services, packages, queues, databases, and their relationships. Use generic positions.`;
    const result = await model.generateContent([{ text: guidance }]);
    const text = result.response.text().trim();
    const json = safeParseDiagram(text);
    return new Response(JSON.stringify(json), { status: 200, headers: { "content-type": "application/json" } });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
}

function safeParseDiagram(text: string) {
  const extracted = extractJson(text);
  try {
    const parsed = JSON.parse(extracted);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON root");
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) throw new Error("Missing nodes/edges arrays");
    return parsed;
  } catch {
    return {
      nodes: [
        { id: "1", type: "input", data: { label: "Invalid JSON" }, position: { x: 0, y: 100 } },
        { id: "2", type: "output", data: { label: "Check API key or repo URL" }, position: { x: 220, y: 100 } },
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


