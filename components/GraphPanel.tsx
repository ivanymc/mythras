"use client";

import { useRef, useEffect } from "react";
import * as echarts from "echarts";
import type { ExtractionResult } from "@/lib/types";
import { NODE_TYPE_CONFIG } from "@/lib/types";

interface GraphPanelProps {
  result: ExtractionResult | null;
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
}

const NODE_SIZE: Record<string, number> = {
  Project: 45,
  Risk: 35,
  Decision: 35,
  Milestone: 30,
  Person: 25,
  OrgGroup: 28,
  Action: 28,
  Insight: 30,
  Regulation: 28,
  Region: 28,
};

export default function GraphPanel({ result, selectedNodeId, onSelectNode }: GraphPanelProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  // Build chart when result changes
  useEffect(() => {
    if (!chartRef.current || !result) return;

    chartInstance.current ??= echarts.init(chartRef.current);

    const nodeIds = new Set(result.nodes.map((n) => n.id));

    // Build categories from the unique node types present
    const typeSet = new Set(result.nodes.map((n) => n.type));
    const categories = Array.from(typeSet).map((type) => ({
      name: NODE_TYPE_CONFIG[type].label,
      itemStyle: { color: NODE_TYPE_CONFIG[type].graphColor },
    }));
    const categoryIndex = new Map(Array.from(typeSet).map((t, i) => [t, i]));

    const nodes = result.nodes.map((node) => {
      const isFocused = node.id === selectedNodeId;
      const baseSize = NODE_SIZE[node.type] ?? 25;

      return {
        id: node.id,
        name: node.label,
        symbolSize: isFocused ? baseSize * 1.4 : baseSize,
        category: categoryIndex.get(node.type) ?? 0,
        itemStyle: {
          color: NODE_TYPE_CONFIG[node.type].graphColor,
          borderColor: isFocused ? "#18181b" : "transparent",
          borderWidth: isFocused ? 3 : 0,
          shadowBlur: isFocused ? 15 : 0,
          shadowColor: isFocused ? "rgba(0,0,0,0.3)" : "transparent",
        },
      };
    });

    const links = result.edges
      .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
      .map((edge) => ({
        source: edge.source,
        target: edge.target,
        value: edge.label || edge.type,
        lineStyle: {
          color: "#d4d4d8",
          curveness: 0.2,
        },
      }));

    const option = {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "item",
        formatter: (params: Record<string, unknown>) => {
          const dataType = params.dataType as string;
          const data = params.data as Record<string, unknown>;

          if (dataType === "node") {
            const node = result.nodes.find((n) => n.label === data.name);
            if (!node) return "";
            return `
              <strong>${node.label}</strong><br/>
              <span style="color:#999">${node.type}</span><br/>
              <span style="font-size:11px;color:#666">${node.summary}</span>
            `;
          } else if (dataType === "edge") {
            const sourceNode = result.nodes.find((n) => n.id === data.source);
            const targetNode = result.nodes.find((n) => n.id === data.target);
            return `
              <strong>${sourceNode?.label ?? data.source}</strong>
              &rarr;
              <strong>${targetNode?.label ?? data.target}</strong><br/>
              <span style="color:#999">${data.value}</span>
            `;
          }
          return "";
        },
      },
      legend: {
        data: categories.map((c) => c.name),
        orient: "horizontal",
        bottom: 10,
        textStyle: { color: "#71717a", fontSize: 10 },
        itemWidth: 10,
        itemHeight: 10,
      },
      series: [
        {
          type: "graph",
          layout: "force",
          data: nodes,
          links,
          categories,
          roam: true,
          draggable: true,
          force: {
            repulsion: 500,
            gravity: 0.15,
            edgeLength: 150,
            layoutAnimation: true,
          },
          emphasis: {
            focus: "adjacency",
            lineStyle: { width: 4 },
          },
          edgeSymbol: ["none", "arrow"],
          edgeSymbolSize: [4, 8],
          label: {
            show: true,
            position: "right",
            formatter: "{b}",
            fontSize: 10,
            color: "#3f3f46",
          },
          lineStyle: {
            opacity: 0.6,
            width: 1.5,
          },
        },
      ],
    } as unknown as echarts.EChartsOption;

    chartInstance.current.setOption(option, true);

    // Click handler
    chartInstance.current.off("click");
    chartInstance.current.on("click", (params) => {
      if (params.dataType === "node") {
        const data = params.data as Record<string, unknown>;
        onSelectNode(data.id as string);
      }
    });
  }, [result, selectedNodeId, onSelectNode]);

  // Focus highlight via ECharts dispatch
  useEffect(() => {
    if (!chartInstance.current || !result || !selectedNodeId) return;

    const nodeIndex = result.nodes.findIndex((n) => n.id === selectedNodeId);
    if (nodeIndex === -1) return;

    chartInstance.current.dispatchAction({
      type: "highlight",
      seriesIndex: 0,
      dataIndex: nodeIndex,
    });
    chartInstance.current.dispatchAction({
      type: "focusNodeAdjacency",
      seriesIndex: 0,
      dataIndex: nodeIndex,
    });

    return () => {
      chartInstance.current?.dispatchAction({
        type: "downplay",
        seriesIndex: 0,
        dataIndex: nodeIndex,
      });
      chartInstance.current?.dispatchAction({
        type: "unfocusNodeAdjacency",
        seriesIndex: 0,
      });
    };
  }, [selectedNodeId, result]);

  // Resize handling
  useEffect(() => {
    if (!chartRef.current) return;

    const observer = new ResizeObserver(() => {
      chartInstance.current?.resize();
    });
    observer.observe(chartRef.current);

    return () => observer.disconnect();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  if (!result) {
    return (
      <div className="flex flex-col h-full border-l border-zinc-200 bg-white">
        <div className="px-4 py-2.5 border-b border-zinc-200">
          <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Graph</h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm px-8 text-center">
          Relationship graph will appear here after extraction.
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full border-l border-zinc-200 bg-white">
      <div className="px-4 py-2.5 border-b border-zinc-200">
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Graph</h2>
      </div>
      <div ref={chartRef} className="flex-1 w-full min-h-0 overflow-hidden" />
    </div>
  );
}
