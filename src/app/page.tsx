"use client";

import { useState } from "react";
import Diagram from "@/components/Diagram";
import ExportButton from "@/components/ExportButton";
import { generateDiagram, type DiagramJSON } from "@/lib/gemini";
import type { Node, Edge } from "reactflow";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function Home() {
  const [prompt, setPrompt] = useState("Create a system with User → Frontend → Backend → Database.");
  const [repoUrl, setRepoUrl] = useState("");
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await generateDiagram(prompt);
      const mapped = mapToReactFlow(json);
      setNodes(mapped.nodes);
      setEdges(mapped.edges);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const onAnalyzeRepo = async () => {
    if (!repoUrl) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repoUrl }),
      });
      const payload: unknown = await res.json();
      if (!res.ok) {
        const err = payload as { error?: string };
        throw new Error(err?.error || "Analyze failed");
      }
      const mapped = mapToReactFlow(payload as DiagramJSON);
      setNodes(mapped.nodes);
      setEdges(mapped.edges);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold " style={{ color: "#374151" }}>FlowmyRepo</h1>
        <ExportButton />
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Natural language</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="prompt">Describe your system</Label>
            <Textarea id="prompt" rows={6} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            <div className="flex items-center gap-3">
              <Button onClick={onGenerate} disabled={loading} className="bg-orange-400 text-white">
                {loading ? "Generating..." : "Generate"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => {
                const example = mapToReactFlow({
                  nodes: [
                    { id: "1", type: "input", data: { label: "User" }, position: { x: 0, y: 100 } },
                    { id: "2", type: "default", data: { label: "Frontend" }, position: { x: 220, y: 100 } },
                    { id: "3", type: "default", data: { label: "Backend" }, position: { x: 440, y: 100 } },
                    { id: "4", type: "output", data: { label: "Database" }, position: { x: 660, y: 100 } },
                  ],
                  edges: [
                    { id: "e1-2", source: "1", target: "2", label: "uses" },
                    { id: "e2-3", source: "2", target: "3", label: "calls" },
                    { id: "e3-4", source: "3", target: "4", label: "queries" },
                  ],
                });
                setNodes(example.nodes);
                setEdges(example.edges);
              }}>
                Load Example
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>GitHub repository</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="repo">Repo URL</Label>
            <Input id="repo" placeholder="https://github.com/user/repo" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} />
            <Button onClick={onAnalyzeRepo} disabled={loading || !repoUrl} variant="secondary">
              {loading ? "Analyzing..." : "Analyze & Generate"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {error ? (
        <div className="text-red-600 text-sm">{error}</div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Preview</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[660px] w-full">
            {nodes.length > 0 ? (
              <Diagram initialNodes={nodes} initialEdges={edges} />
            ) : (
              <div className="h-[600px] w-full flex items-center justify-center text-gray-500 border rounded-md" style={{ borderColor: "#e5e7eb" }}>
                No diagram yet. Generate one or Load Example.
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>
      <div className="text-sm text-gray-500">
        Tip: add the exported SVG to your README: <code>![Diagram](./diagram.svg)</code>
      </div>
    </main>
  );
}

function mapToReactFlow(json: DiagramJSON): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = (json.nodes ?? []).map((n, idx) => {
    const id = String(n.id ?? idx + 1);
    const type = n.type === "input" || n.type === "output" || n.type === "default" ? n.type : "default";
    const position = typeof n.position?.x === "number" && typeof n.position?.y === "number"
      ? n.position
      : { x: idx * 180, y: 100 };
    const label = typeof n.data?.label === "string" ? n.data.label : String(n.data?.label ?? "");
    const color = typeof n.data?.color === "string" ? n.data.color : undefined;
    const description = typeof n.data?.description === "string" ? n.data.description : undefined;
    return {
      id,
      type,
      data: { label, color, description },
      position,
    };
  });

  const edges: Edge[] = (json.edges ?? []).map((e, idx) => {
    const id = String(e.id ?? `e${idx}`);
    const source = String(e.source);
    const target = String(e.target);
    const label = typeof e.label === "string" ? e.label : undefined;
    return { id, source, target, label };
  });

  return { nodes, edges };
}
