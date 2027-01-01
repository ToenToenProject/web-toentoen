import type { Edge, Node } from "@xyflow/react";
import type { OrgChartNodeData } from "@/services/orgChartService";

export const NODE_WIDTH = 276;
export const NODE_HEIGHT = 130;
export const DIVISION_NODE_HEIGHT = 86;
const H_GAP = 40;
const V_GAP = 76;
const COMPACT_LEAF_THRESHOLD = 4;
const COMPACT_LEAF_GAP_X = 28;
const COMPACT_LEAF_GAP_Y = 24;

export interface FlowOrgNodeData extends Record<string, unknown> {
  node: OrgChartNodeData;
  isCollapsed: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  hasChildren: boolean;
  onToggleCollapse: (id: string) => void;
  onSelectNode: (id: string) => void;
}

export interface IndexedOrgNode {
  node: OrgChartNodeData;
  parentId: string | null;
  ancestors: string[];
}

export function indexOrgTree(root: OrgChartNodeData): Map<string, IndexedOrgNode> {
  const map = new Map<string, IndexedOrgNode>();
  const walk = (n: OrgChartNodeData, parentId: string | null, ancestors: string[]) => {
    map.set(n.id, { node: n, parentId, ancestors });
    for (const child of n.children || []) {
      walk(child, n.id, [...ancestors, n.id]);
    }
  };
  walk(root, null, []);
  return map;
}

function getNodeHeight(node: OrgChartNodeData): number {
  return node.type === "division" ? DIVISION_NODE_HEIGHT : NODE_HEIGHT;
}

function isCompactLeafGroup(node: OrgChartNodeData, collapsedIds: Set<string>): boolean {
  if (collapsedIds.has(node.id)) return false;
  const children = node.children || [];
  if (children.length <= COMPACT_LEAF_THRESHOLD) return false;
  return children.every((c) => !c.children || c.children.length === 0);
}

/**
 * Pure, deterministic Hybrid Tree Layout Engine:
 * - Standard top-down centered tree for leadership & mid-level branches
 * - Automatically switches to a 2-column compact vertical hanging stack
 *   whenever a manager/division has > 4 leaf-only reports, preventing
 *   uncontrollable horizontal width growth.
 */
export function buildOrgFlowElements(params: {
  root: OrgChartNodeData;
  collapsedIds: Set<string>;
  selectedId: string | null;
  highlightedIds: Set<string> | null;
  onToggleCollapse: (id: string) => void;
  onSelectNode: (id: string) => void;
}): {
  nodes: Node<FlowOrgNodeData>[];
  edges: Edge[];
  positions: Map<string, { x: number; y: number; width: number; height: number }>;
} {
  const { root, collapsedIds, selectedId, highlightedIds, onToggleCollapse, onSelectNode } = params;

  const subtreeWidths = new Map<string, number>();

  const measureWidth = (node: OrgChartNodeData): number => {
    const children = collapsedIds.has(node.id) ? [] : node.children || [];
    if (children.length === 0) {
      subtreeWidths.set(node.id, NODE_WIDTH);
      return NODE_WIDTH;
    }

    if (isCompactLeafGroup(node, collapsedIds)) {
      const cols = 2;
      const gridWidth = cols * NODE_WIDTH + (cols - 1) * COMPACT_LEAF_GAP_X;
      const width = Math.max(NODE_WIDTH, gridWidth);
      subtreeWidths.set(node.id, width);
      return width;
    }

    let totalChildrenWidth = 0;
    children.forEach((child, idx) => {
      totalChildrenWidth += measureWidth(child);
      if (idx < children.length - 1) totalChildrenWidth += H_GAP;
    });

    const width = Math.max(NODE_WIDTH, totalChildrenWidth);
    subtreeWidths.set(node.id, width);
    return width;
  };

  measureWidth(root);

  const nodes: Node<FlowOrgNodeData>[] = [];
  const edges: Edge[] = [];
  const positions = new Map<string, { x: number; y: number; width: number; height: number }>();

  const placeNode = (node: OrgChartNodeData, centerX: number, topY: number) => {
    const height = getNodeHeight(node);
    const x = Math.round(centerX - NODE_WIDTH / 2);
    const y = Math.round(topY);

    positions.set(node.id, { x, y, width: NODE_WIDTH, height });

    const isDimmed = highlightedIds !== null && !highlightedIds.has(node.id);
    const hasChildren = (node.children || []).length > 0;

    nodes.push({
      id: node.id,
      type: "orgEmployee",
      position: { x, y },
      draggable: false,
      selectable: true,
      data: {
        node,
        isCollapsed: collapsedIds.has(node.id),
        isSelected: selectedId === node.id,
        isDimmed,
        hasChildren,
        onToggleCollapse,
        onSelectNode,
      },
    });

    const children = collapsedIds.has(node.id) ? [] : node.children || [];
    if (children.length === 0) return;

    const nextTopY = topY + height + V_GAP;

    if (isCompactLeafGroup(node, collapsedIds)) {
      const cols = 2;
      const gridWidth = cols * NODE_WIDTH + (cols - 1) * COMPACT_LEAF_GAP_X;
      const startX = centerX - gridWidth / 2;

      children.forEach((child, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const childCenterX = startX + col * (NODE_WIDTH + COMPACT_LEAF_GAP_X) + NODE_WIDTH / 2;
        const childTopY = nextTopY + row * (NODE_HEIGHT + COMPACT_LEAF_GAP_Y);

        placeNode(child, childCenterX, childTopY);

        const edgeHighlighted =
          selectedId === node.id ||
          selectedId === child.id ||
          (highlightedIds !== null && highlightedIds.has(child.id));

        edges.push({
          id: `e-${node.id}-${child.id}`,
          source: node.id,
          target: child.id,
          type: "smoothstep",
          animated: selectedId === child.id,
          style: {
            stroke: edgeHighlighted ? "#00A896" : "#94A3B8",
            strokeWidth: edgeHighlighted ? 2.4 : 1.6,
            opacity: highlightedIds !== null && !highlightedIds.has(child.id) ? 0.25 : 1,
          },
        });
      });
      return;
    }

    let totalChildrenWidth = 0;
    children.forEach((child, idx) => {
      totalChildrenWidth += subtreeWidths.get(child.id) || NODE_WIDTH;
      if (idx < children.length - 1) totalChildrenWidth += H_GAP;
    });

    let cursorX = centerX - totalChildrenWidth / 2;
    children.forEach((child) => {
      const w = subtreeWidths.get(child.id) || NODE_WIDTH;
      const childCenterX = cursorX + w / 2;
      placeNode(child, childCenterX, nextTopY);

      const edgeHighlighted =
        selectedId === node.id ||
        selectedId === child.id ||
        (highlightedIds !== null && highlightedIds.has(child.id));

      edges.push({
        id: `e-${node.id}-${child.id}`,
        source: node.id,
        target: child.id,
        type: "smoothstep",
        animated: selectedId === child.id,
        style: {
          stroke: edgeHighlighted ? "#00A896" : "#CBD5E1",
          strokeWidth: edgeHighlighted ? 2.2 : 1.5,
          opacity: highlightedIds !== null && !highlightedIds.has(child.id) ? 0.25 : 1,
        },
      });

      cursorX += w + H_GAP;
    });
  };

  placeNode(root, 0, 0);

  return { nodes, edges, positions };
}
