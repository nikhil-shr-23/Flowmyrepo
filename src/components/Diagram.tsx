/**
 * Diagram.tsx
 * Renders a React Flow diagram from provided nodes and edges.
 * Supports per-node background color via node.data.color and interactive color editing.
 */

"use client";

import React, { useCallback, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  useEdgesState,
  useNodesState,
  NodeTypes,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HexColorPicker } from "react-colorful";

type DiagramProps = {
  initialNodes: Node[];
  initialEdges: Edge[];
  onNodesChange?: (nodes: Node[]) => void;
};

// Default theme colors
const DEFAULTS = {
  primary: "#fb923c", // orange-400
  background: "#ffffff",
  text: "#374151", // gray-700
  border: "#e5e7eb", // gray-200
  nodeBorder: "#d1d5db", // gray-300
  nodeText: "#1f2937", // gray-800
};

// Custom node wrapper to allow color picking per node
type ColorableNodeData = {
  label?: string;
  description?: string;
  color?: string;
  typeColor?: string;
  textColor?: string;
  onColor?: (c: string) => void;
};

function ColorableNode({ data }: { data: ColorableNodeData }) {
  const [open, setOpen] = useState(false);
  const color: string | undefined = data?.color;
  const bg = color ?? data?.typeColor ?? DEFAULTS.background;
  const text = data?.textColor ?? DEFAULTS.nodeText;
  const border = DEFAULTS.nodeBorder;

  return (
    <div
      className="rounded-md border text-sm px-3 py-2 shadow-sm"
      style={{ backgroundColor: bg, color: text, borderColor: border }}
    >
      {/* Target handle on the left, Source handle on the right so edges can connect */}
      <Handle type="target" position={Position.Left} />
      <div className="flex items-center gap-2">
        <span className="font-medium">{data?.label ?? "Node"}</span>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              aria-label="Pick color"
              className="h-4 w-4 rounded-full border"
              style={{ backgroundColor: bg, borderColor: border }}
              title="Pick color"
            />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-2">
            <HexColorPicker color={bg} onChange={(c) => data?.onColor?.(c)} />
          </PopoverContent>
        </Popover>
      </div>
      {data?.description ? (
        <div className="mt-1 text-xs opacity-80">{data.description}</div>
      ) : null}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes: NodeTypes = { colorable: ColorableNode };

export default function Diagram({ initialNodes, initialEdges, onNodesChange }: DiagramProps) {
  const [nodes, setNodes, onNodesChangeState] = useNodesState(
    (initialNodes ?? []).map((n) => withDefaults(n))
  );
  const [edges, , onEdgesChange] = useEdgesState(initialEdges ?? []);

  const handleNodeColor = useCallback(
    (nodeId: string, color: string) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, color } } : n))
      );
    },
    [setNodes]
  );

  const augmentedNodes = useMemo(
    () =>
      nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          onColor: (c: string) => handleNodeColor(n.id, c),
        },
      })),
    [nodes, handleNodeColor]
  );

  const combinedOnNodesChange = useCallback(
    (changes: Parameters<typeof onNodesChangeState>[0]) => {
      onNodesChangeState(changes);
      if (onNodesChange) {
        // propagate updated nodes
        setTimeout(() => onNodesChange(augmentedNodes), 0);
      }
    },
    [onNodesChangeState, onNodesChange, augmentedNodes]
  );

  return (
    <div className="h-[600px] w-full rounded-lg border" style={{ borderColor: DEFAULTS.border }}>
      <ReactFlow
        nodes={augmentedNodes}
        edges={edges}
        onNodesChange={combinedOnNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
      >
        <Background />
        <MiniMap pannable zoomable />
        <Controls />
      </ReactFlow>
    </div>
  );
}

function withDefaults(node: Node): Node {
  // Map React Flow node type to default color/text
  const type = (node as Node & { type?: string }).type || "default";
  let bg = DEFAULTS.background;
  let text = DEFAULTS.nodeText;
  if (type === "input") {
    bg = DEFAULTS.primary;
    text = "#ffffff";
  } else if (type === "output") {
    bg = DEFAULTS.text;
    text = "#ffffff";
  }

  // Ensure our colorable node renderer
  const renderType = "colorable";
  type NodeWithData = Node & { data?: Partial<ColorableNodeData> };
  const data = (node as NodeWithData).data;
  return {
    ...node,
    type: renderType,
    data: {
      label: data?.label ?? "",
      description: data?.description,
      typeColor: bg,
      color: data?.color,
      textColor: text,
    },
    style: {
      ...(node.style || {}),
      borderColor: DEFAULTS.nodeBorder,
    },
  } as Node;
}


