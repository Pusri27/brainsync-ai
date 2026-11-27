'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Network, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import { DocumentItem } from '@/types';

interface GraphNode {
  id: string;
  label: string;
  type: string;
  category: string;
  val: number;
  x?: number;
  y?: number;
}

interface GraphEdge {
  source: string;
  target: string;
  similarity: number;
}

interface KnowledgeGraphProps {
  documents?: DocumentItem[];
  user?: { id: string; name: string; email: string } | null;
}

export default function KnowledgeGraph({ documents = [], user }: KnowledgeGraphProps) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const fetchGraphData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/graph');
      if (res.ok) {
        const data = await res.json();
        const rawNodes: GraphNode[] = data.nodes || [];
        const rawEdges: GraphEdge[] = data.edges || [];

        const width = 820;
        const height = 460;
        const radius = Math.min(width, height) * 0.34;
        const center = { x: width / 2, y: height / 2 };

        const positionedNodes = rawNodes.map((node, i) => {
          const angle = (i / Math.max(1, rawNodes.length)) * 2 * Math.PI;
          return {
            ...node,
            x: rawNodes.length === 1 ? center.x : center.x + radius * Math.cos(angle),
            y: rawNodes.length === 1 ? center.y : center.y + radius * Math.sin(angle),
          };
        });

        setNodes(positionedNodes);
        setEdges(rawEdges);
      }
    } catch (err) {
      console.warn('Failed to load graph data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGraphData();
  }, [user, documents.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || nodes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    // Warm paper canvas
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grid
    ctx.strokeStyle = '#ECE9E1';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.save();
    ctx.scale(zoom, zoom);

    // Edges
    edges.forEach((edge) => {
      const s = nodes.find((n) => n.id === edge.source);
      const t = nodes.find((n) => n.id === edge.target);
      if (s?.x && s?.y && t?.x && t?.y) {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.strokeStyle = `rgba(31, 111, 84, ${Math.min(0.65, Math.max(0.2, edge.similarity * 0.6))})`;
        ctx.lineWidth = Math.max(1.2, edge.similarity * 2.4);
        ctx.stroke();
      }
    });

    // Nodes
    nodes.forEach((node) => {
      if (!node.x || !node.y) return;
      const isSelected = selectedNode?.id === node.id;
      const r = (node.val || 13) + (isSelected ? 3 : 0);

      let fill = '#1F6F54';
      if (node.category === 'web') fill = '#0D9488';
      else if (node.category === 'image') fill = '#B45309';

      ctx.beginPath();
      ctx.arc(node.x, node.y, r + 5, 0, 2 * Math.PI);
      ctx.fillStyle = isSelected ? 'rgba(31, 111, 84, 0.22)' : 'rgba(31, 111, 84, 0.1)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.strokeStyle = isSelected ? '#181A18' : '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = isSelected ? '600 12px sans-serif' : '500 11px sans-serif';
      ctx.fillStyle = '#181A18';
      ctx.textAlign = 'center';
      const label = node.label.length > 26 ? `${node.label.slice(0, 24)}...` : node.label;
      ctx.fillText(label, node.x, node.y + r + 16);
    });

    ctx.restore();
  }, [nodes, edges, zoom, selectedNode]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clickX = ((e.clientX - rect.left) * scaleX) / zoom;
    const clickY = ((e.clientY - rect.top) * scaleY) / zoom;

    const clicked = nodes.find((n) => {
      if (!n.x || !n.y) return false;
      const dist = Math.hypot(n.x - clickX, n.y - clickY);
      return dist <= (n.val || 13) + 8;
    });
    setSelectedNode(clicked || null);
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#181A18] tracking-tight">
            Knowledge Connections
          </h1>
          <p className="text-xs sm:text-sm text-[#5C615C] mt-0.5">
            Visual map of shared themes and conceptual links across your library.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))}
            aria-label="Zoom out"
            className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E6E3DA] hover:bg-[#F3F1EB] text-[#5C615C] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(1))))}
            aria-label="Zoom in"
            className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E6E3DA] hover:bg-[#F3F1EB] text-[#5C615C] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={fetchGraphData}
            disabled={loading}
            className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E3DA] hover:bg-[#F3F1EB] text-xs font-medium text-[#181A18] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="h-[380px] flex items-center justify-center text-xs text-[#5C615C] gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#1F6F54]" />
            <span>Mapping document connections...</span>
          </div>
        ) : nodes.length === 0 ? (
          <div className="h-[360px] flex flex-col items-center justify-center text-center p-6 space-y-2">
            <Network className="w-7 h-7 text-[#BDB8AA]" />
            <p className="text-sm font-semibold text-[#181A18]">No connections mapped yet</p>
            <p className="text-xs text-[#8A8F8A] max-w-sm">
              Add at least two notes or documents to visualize shared topics across your library.
            </p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={820}
            height={460}
            onClick={handleCanvasClick}
            className="w-full h-auto block cursor-pointer"
          />
        )}
      </div>

      {selectedNode && (
        <div className="bg-[#FFFFFF] border border-[#E6E3DA] rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#8A8F8A] uppercase font-semibold">Selected Source</p>
            <p className="text-sm font-semibold text-[#181A18] mt-0.5">{selectedNode.label}</p>
          </div>
          <span className="text-xs font-mono bg-[#E8F3EE] text-[#165640] px-2.5 py-1 rounded-lg">
            {selectedNode.type}
          </span>
        </div>
      )}
    </div>
  );
}
