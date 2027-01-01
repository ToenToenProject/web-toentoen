"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  type Edge,
  MiniMap,
  type Node as FlowNode,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Check,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Loader2,
  Maximize2,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  fetchOrgChart,
  type OrgChartNodeData,
  type OrgChartResponse,
} from "@/services/orgChartService";
import {
  buildOrgFlowElements,
  type FlowOrgNodeData,
  indexOrgTree,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "@/lib/orgChartLayout";
import { OrgEmployeeNode } from "@/components/org-chart/OrgEmployeeNode";
import { OrgEmployeeDrawer } from "@/components/org-chart/OrgEmployeeDrawer";

const NODE_TYPES = {
  orgEmployee: OrgEmployeeNode,
};

function getDivisionDotColor(division: string): string {
  const d = division.toLowerCase();
  if (d.includes("leadership") || d.includes("executive")) return "bg-[#00A896]";
  if (d.includes("support") || d.includes("admin")) return "bg-sky-500";
  if (d.includes("sales")) return "bg-emerald-500";
  if (d.includes("social") || d.includes("marketing")) return "bg-amber-500";
  if (d.includes("it") || d.includes("tech")) return "bg-indigo-500";
  if (d.includes("design")) return "bg-rose-400";
  if (d.includes("qa")) return "bg-violet-500";
  return "bg-slate-400";
}

function OrgChartInner() {
  const { setCenter, fitView } = useReactFlow();

  const [data, setData] = useState<OrgChartResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [divisionFilter, setDivisionFilter] = useState<string>("ALL");

  // Search combobox & division dropdown state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [divisionOpen, setDivisionOpen] = useState(false);
  const divisionRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchOrgChart();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load organization chart.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (divisionRef.current && !divisionRef.current.contains(e.target as Node)) {
        setDivisionOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchFocused(false);
        setDivisionOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const indexedMap = useMemo(() => {
    if (!data?.root) return new Map();
    return indexOrgTree(data.root);
  }, [data]);

  const allEmployees = useMemo(() => {
    const list: OrgChartNodeData[] = [];
    indexedMap.forEach((entry) => {
      if (entry.node.type === "employee") {
        list.push(entry.node);
      }
    });
    return list;
  }, [indexedMap]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allEmployees.slice(0, 8);
    return allEmployees
      .filter(
        (emp) =>
          emp.name.toLowerCase().includes(q) ||
          emp.jobTitle.toLowerCase().includes(q) ||
          emp.division.toLowerCase().includes(q) ||
          (emp.email || "").toLowerCase().includes(q) ||
          (emp.workerId || "").toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [allEmployees, searchQuery]);

  const highlightedIds = useMemo(() => {
    if (divisionFilter === "ALL") return null;
    const set = new Set<string>();
    indexedMap.forEach((entry, id) => {
      if (entry.node.division === divisionFilter) {
        set.add(id);
        entry.ancestors.forEach((ancId: string) => set.add(ancId));
      }
    });
    return set;
  }, [divisionFilter, indexedMap]);

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSelectNode = useCallback(
    (id: string) => {
      const entry = indexedMap.get(id);
      if (!entry) return;
      if (entry.node.type === "employee") {
        setSelectedId(id);
      }
    },
    [indexedMap]
  );

  const layout = useMemo(() => {
    if (!data?.root) {
      return {
        nodes: [] as FlowNode<FlowOrgNodeData>[],
        edges: [] as Edge[],
        positions: new Map<string, { x: number; y: number; width: number; height: number }>(),
      };
    }
    return buildOrgFlowElements({
      root: data.root,
      collapsedIds,
      selectedId,
      highlightedIds,
      onToggleCollapse: handleToggleCollapse,
      onSelectNode: handleSelectNode,
    });
  }, [data, collapsedIds, selectedId, highlightedIds, handleToggleCollapse, handleSelectNode]);

  // Pending focus target (used when expanding collapsed ancestors before panning)
  const pendingFocusIdRef = useRef<string | null>(null);

  const focusNodeOnCanvas = useCallback(
    (nodeId: string) => {
      const entry = indexedMap.get(nodeId);
      if (!entry) return;

      // Ensure all ancestors are expanded so the target node is visible
      const needsExpand = entry.ancestors.some((ancId: string) => collapsedIds.has(ancId));
      if (needsExpand) {
        setCollapsedIds((prev) => {
          const next = new Set(prev);
          entry.ancestors.forEach((ancId: string) => next.delete(ancId));
          return next;
        });
        pendingFocusIdRef.current = nodeId;
      } else {
        const pos = layout.positions.get(nodeId);
        if (pos) {
          setCenter(pos.x + NODE_WIDTH / 2, pos.y + NODE_HEIGHT / 2, {
            zoom: 0.95,
            duration: 450,
          });
        }
      }

      if (entry.node.type === "employee") {
        setSelectedId(nodeId);
      }
    },
    [indexedMap, collapsedIds, layout.positions, setCenter]
  );

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    const pos = layout.positions.get(targetId);
    if (pos) {
      pendingFocusIdRef.current = null;
      requestAnimationFrame(() => {
        setCenter(pos.x + NODE_WIDTH / 2, pos.y + NODE_HEIGHT / 2, {
          zoom: 0.95,
          duration: 450,
        });
      });
    }
  }, [layout.positions, setCenter]);

  const handleExpandAll = () => {
    setCollapsedIds(new Set());
    requestAnimationFrame(() => {
      fitView({ padding: 0.16, duration: 400 });
    });
  };

  const handleCollapseAll = () => {
    if (!data?.root) return;
    const toCollapse = new Set<string>();
    indexedMap.forEach((entry, id) => {
      // Keep root expanded so top leadership stays visible, collapse level 2+
      if (id !== data.root.id && (entry.node.children?.length || 0) > 0) {
        toCollapse.add(id);
      }
    });
    setCollapsedIds(toCollapse);
    requestAnimationFrame(() => {
      fitView({ padding: 0.22, duration: 400 });
    });
  };

  const selectedEntry = selectedId ? indexedMap.get(selectedId) : null;
  const selectedEmployee: OrgChartNodeData | null =
    selectedEntry?.node?.type === "employee" ? selectedEntry.node : null;
  const selectedManager: OrgChartNodeData | null =
    selectedEntry?.parentId ? indexedMap.get(selectedEntry.parentId)?.node ?? null : null;

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F8FAFB] text-gray-500 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#00A896]" />
        <span className="text-xs font-medium">Loading organization chart...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F8FAFB] p-6 text-center">
        <p className="text-sm font-semibold text-gray-800">
          {error || "Unable to load organization chart."}
        </p>
        <button
          type="button"
          onClick={loadData}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008f7f] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex-1 w-full h-full bg-[#F9FAFB] overflow-hidden">
      {/* Floating Top Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        {/* Left: Title + Search + Division Filter */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-white/95 backdrop-blur-xs border border-gray-200/90 rounded-xl px-3 py-2 shadow-sm">
          <div className="flex items-center gap-2 pr-2 border-r border-gray-200">
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-xs font-bold text-gray-900 leading-tight">Organization Chart</h1>
              <p className="text-[10px] text-gray-500 leading-tight">
                {data.totalEmployees} active employees
              </p>
            </div>
          </div>

          {/* Search Combobox */}
          <div ref={searchRef} className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Find employee..."
              className="w-44 sm:w-56 rounded-lg border border-gray-200 bg-gray-50/70 pl-8 pr-7 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 focus:bg-white focus:border-[#00A896] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchFocused && (
              <div className="absolute left-0 mt-1.5 w-72 max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl py-1 z-40">
                {searchResults.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-gray-400">
                    No matching employee found
                  </div>
                ) : (
                  searchResults.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        setSearchQuery(emp.name);
                        focusNodeOnCanvas(emp.id);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-teal-50/70 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-gray-900 truncate">
                          {emp.name}
                        </div>
                        <div className="text-[10px] text-gray-500 truncate">{emp.jobTitle}</div>
                      </div>
                      <span className="text-[10px] font-medium text-[#007A74] bg-teal-50 rounded-full px-2 py-0.5 shrink-0">
                        {emp.division}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Custom Division Filter Dropdown */}
          <div ref={divisionRef} className="relative">
            <button
              type="button"
              onClick={() => setDivisionOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={divisionOpen}
              aria-label="Filter by division"
              className={`inline-flex items-center justify-between gap-2 min-w-[164px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                divisionOpen || divisionFilter !== "ALL"
                  ? "border-[#00A896] bg-teal-50/50 text-[#007A74]"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50/70"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    divisionFilter === "ALL" ? "bg-slate-400" : getDivisionDotColor(divisionFilter)
                  }`}
                />
                <span className="truncate">
                  {divisionFilter === "ALL" ? "All Divisions" : divisionFilter}
                </span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  divisionOpen ? "rotate-180 text-[#00A896]" : "text-gray-400"
                }`}
              />
            </button>

            {divisionOpen && (
              <div
                role="listbox"
                className="absolute left-0 mt-1.5 w-60 rounded-xl border border-gray-200/90 bg-white shadow-xl py-1.5 z-40 animate-in fade-in duration-100"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={divisionFilter === "ALL"}
                  onClick={() => {
                    setDivisionFilter("ALL");
                    setDivisionOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    divisionFilter === "ALL"
                      ? "bg-teal-50/80 text-[#007A74] font-semibold"
                      : "text-gray-700 hover:bg-gray-50 font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                    <span>All Divisions</span>
                  </span>
                  {divisionFilter === "ALL" && <Check className="w-3.5 h-3.5 text-[#00A896]" />}
                </button>

                <div className="my-1 border-t border-gray-100" />

                <div className="max-h-60 overflow-y-auto">
                  {data.divisions.map((div) => {
                    const active = divisionFilter === div;
                    return (
                      <button
                        key={div}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setDivisionFilter(div);
                          setDivisionOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? "bg-teal-50/80 text-[#007A74] font-semibold"
                            : "text-gray-700 hover:bg-gray-50 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${getDivisionDotColor(div)}`}
                          />
                          <span className="truncate">{div}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[#00A896] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Tree View Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/95 backdrop-blur-xs border border-gray-200/90 rounded-xl px-2 py-1.5 shadow-sm self-start lg:self-auto">
          <button
            type="button"
            onClick={handleExpandAll}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Expand all branches"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Expand All</span>
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Collapse branches"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Collapse</span>
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.16, duration: 400 })}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#007A74] hover:bg-teal-100 transition-colors cursor-pointer"
            title="Fit tree to screen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fit View</span>
          </button>
        </div>
      </div>

      {/* 60fps GPU-Accelerated React Flow Canvas */}
      <ReactFlow
        nodes={layout.nodes}
        edges={layout.edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={1.8}
        panOnDrag
        zoomOnScroll
        zoomOnPinch
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        onlyRenderVisibleElements
        proOptions={{ hideAttribution: true }}
        style={{ backgroundColor: "#F9FAFB" }}
        onPaneClick={() => setSelectedId(null)}
        className="w-full h-full !bg-[#F9FAFB]"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          bgColor="#F9FAFB"
          color="#D1D5DB"
        />
        <Controls
          showInteractive={false}
          position="bottom-left"
          className="!m-4 !bg-white !border !border-slate-200 !rounded-xl !shadow-md overflow-hidden [&>button]:!bg-white [&>button]:!text-slate-700 [&>button]:!border-b [&>button]:!border-slate-100 [&>button:hover]:!bg-teal-50 [&>button:hover]:!text-[#007A74]"
        />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          bgColor="#FFFFFF"
          nodeBorderRadius={8}
          nodeStrokeWidth={0}
          nodeColor={(n) => {
            const d = n.data as
              | { isSelected?: boolean; node?: { type?: string; role?: string } }
              | undefined;
            if (d?.isSelected) return "#00A896";
            if (d?.node?.role === "CEO") return "#0F172A";
            if (d?.node?.type === "division") return "#CBD5E1";
            return "#94A3B8";
          }}
          maskColor="rgba(241, 245, 249, 0.72)"
          maskStrokeColor="#00A896"
          maskStrokeWidth={1.5}
          style={{ width: 184, height: 112 }}
          className="!m-4 !bg-white/95 backdrop-blur-xs !border !border-slate-200/90 !rounded-xl !shadow-[0_4px_16px_rgba(15,23,42,0.08)] hidden sm:block overflow-hidden"
        />
      </ReactFlow>

      {/* Right-Side Employee Overview Drawer */}
      <OrgEmployeeDrawer
        employee={selectedEmployee}
        manager={selectedManager}
        onClose={() => setSelectedId(null)}
        onFocusNode={focusNodeOnCanvas}
      />
    </div>
  );
}

export const OrgChartCanvas: React.FC = () => {
  return (
    <ReactFlowProvider>
      <OrgChartInner />
    </ReactFlowProvider>
  );
};
