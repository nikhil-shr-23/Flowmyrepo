/**
 * ExportButton.tsx
 * Exports the React Flow canvas to SVG using html-to-image and triggers download.
 */

"use client";

import React from "react";
import { toSvg } from "html-to-image";
import { Button } from "@/components/ui/button";

type ExportButtonProps = {
  targetSelector?: string; // CSS selector for the ReactFlow wrapper
  filename?: string;
};

export default function ExportButton({ targetSelector = ".react-flow", filename = "diagram.svg" }: ExportButtonProps) {
  const handleExport = async () => {
    const el = document.querySelector(targetSelector) as HTMLElement | null;
    if (!el) return;
    try {
      const svgString = await toSvg(el, { cacheBust: true, width: el.clientWidth, height: el.clientHeight });
      const blob = new Blob([svgString], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Export failed", e);
    }
  };

  return (
    <Button onClick={handleExport} variant="default">Export SVG</Button>
  );
}


