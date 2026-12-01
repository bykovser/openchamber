import React from 'react';
import {
  DndContext,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';

import type { ContextZone } from '@/lib/workspace/zones';
import type { ContextPanelTab } from '@/stores/ui/types';
import { useUIStore } from '@/stores/useUIStore';
import type { SplitAnchor } from '@/lib/workspace/tiling/splitTree';
import { canSplitTile } from '@/lib/workspace/tiling/splittable';
import { TileDragContext, type TileDragState, type TileDropTarget } from '@/lib/workspace/tiling/tileDragContext';
import { resolveTileDrop, type TileDropTarget as DndDropTarget } from '@/lib/workspace/tiling/resolveTileDrop';

const SPLIT_ANCHORS: readonly SplitAnchor[] = ['left', 'right', 'top', 'bottom'];

// A pane body acts as five drop targets at most: four edges and the middle.
// The pointer picks exactly one, so no two targets can fight over a hover.
const EDGE_FRACTION = 0.25;

const isSplitAnchor = (value: unknown): value is SplitAnchor =>
  typeof value === 'string' && (SPLIT_ANCHORS as readonly string[]).includes(value);

const toDropTarget = (data: Record<string, unknown> | undefined): DndDropTarget | null => {
  if (!data || typeof data.groupId !== 'string') return null;
  const groupId = data.groupId;
  switch (data.type) {
    case 'anchor':
      return isSplitAnchor(data.anchor) ? { kind: 'anchor', groupId, anchor: data.anchor } : null;
    case 'strip':
      return { kind: 'strip', groupId };
    case 'tab':
      return typeof data.tileId === 'string' && typeof data.index === 'number'
        ? { kind: 'tab', groupId, tileId: data.tileId, index: data.index }
        : null;
    default:
      return null;
  }
};

type Pointer = { x: number; y: number };

const targetInBody = (body: HTMLElement, point: Pointer): SplitAnchor | 'center' => {
  const rect = body.getBoundingClientRect();
  const x = (point.x - rect.left) / Math.max(1, rect.width);
  const y = (point.y - rect.top) / Math.max(1, rect.height);
  const edges: ReadonlyArray<{ anchor: SplitAnchor; distance: number }> = [
    { anchor: 'left', distance: x },
    { anchor: 'right', distance: 1 - x },
    { anchor: 'top', distance: y },
    { anchor: 'bottom', distance: 1 - y },
  ];
  const nearest = edges.reduce((best, edge) => (edge.distance < best.distance ? edge : best));
  return nearest.distance <= EDGE_FRACTION ? nearest.anchor : 'center';
};

// Hit-testing is pointer-based on purpose. dnd-kit's closestCenter compares the
// dragged tab's rect, not the pointer, so dropping a narrow tab into the right
// half of a wide pane missed; overlapping droppables also made the highlight
// flicker. Leaves expose their body, one lookup here answers both questions.
const dropTargetAt = (zone: ContextZone, point: Pointer): TileDropTarget | null => {
  const zoneElement = document.querySelector<HTMLElement>(`[data-context-zone="${zone}"]`);
  if (!zoneElement) return null;
  const bodies = zoneElement.querySelectorAll<HTMLElement>('[data-context-group-body]');
  for (const body of bodies) {
    const rect = body.getBoundingClientRect();
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    const groupId = body.dataset.contextGroupBody;
    if (!groupId) continue;
    return { groupId, target: targetInBody(body, point) };
  }
  return null;
};

const sameDropTarget = (a: TileDropTarget | null, b: TileDropTarget | null): boolean => (
  a === b || Boolean(a && b && a.groupId === b.groupId && a.target === b.target)
);

type TileDragProviderProps = {
  directoryKey: string;
  zone: ContextZone;
  tabsById: ReadonlyMap<string, ContextPanelTab>;
  children: React.ReactNode;
};

export const TileDragProvider: React.FC<TileDragProviderProps> = ({ directoryKey, zone, tabsById, children }) => {
  const [activeTileId, setActiveTileId] = React.useState<string | null>(null);
  const [activeTileMode, setActiveTileMode] = React.useState<ContextPanelTab['mode'] | null>(null);
  const [dropTarget, setDropTargetState] = React.useState<TileDropTarget | null>(null);
  const dropTargetRef = React.useRef<TileDropTarget | null>(null);
  const pointerRef = React.useRef<Pointer | null>(null);
  const splitContextZoneTab = useUIStore((state) => state.splitContextZoneTab);
  const moveContextZoneTab = useUIStore((state) => state.moveContextZoneTab);
  const reorderContextPanelTabs = useUIStore((state) => state.reorderContextPanelTabs);

  const setDropTarget = React.useCallback((next: TileDropTarget | null) => {
    if (sameDropTarget(dropTargetRef.current, next)) return;
    dropTargetRef.current = next;
    setDropTargetState(next);
  }, []);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );

  const reset = React.useCallback(() => {
    setActiveTileId(null);
    setActiveTileMode(null);
    setDropTarget(null);
  }, [setDropTarget]);

  // Track the real pointer while a tile is being dragged. dnd-kit's `delta`
  // also carries scroll adjustments from scrollable ancestors, so deriving the
  // pointer from it lands thousands of pixels away once the chat scrolls.
  React.useEffect(() => {
    if (activeTileId === null) return;
    const track = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
      setDropTarget(dropTargetAt(zone, pointerRef.current));
    };
    window.addEventListener('pointermove', track, { passive: true });
    return () => window.removeEventListener('pointermove', track);
  }, [activeTileId, setDropTarget, zone]);

  const handleDragStart = React.useCallback((event: DragStartEvent) => {
    const tileId = String(event.active.id);
    pointerRef.current = null;
    setActiveTileId(tileId);
    setActiveTileMode(tabsById.get(tileId)?.mode ?? null);
    setDropTarget(null);
  }, [setDropTarget, tabsById]);

  const handleDragCancel = reset;

  const handleDragEnd = React.useCallback((event: DragEndEvent) => {
    const target = (pointerRef.current ? dropTargetAt(zone, pointerRef.current) : null)
      ?? dropTargetRef.current;
    reset();
    if (!directoryKey) return;

    const tileId = String(event.active.id);
    const activeData = event.active.data.current as Record<string, unknown> | undefined;
    const activeGroupId = typeof activeData?.groupId === 'string' ? activeData.groupId : null;
    if (!activeGroupId) return;

    const mode = tabsById.get(tileId)?.mode;
    if (target && mode && canSplitTile(mode)) {
      if (target.target === 'center') {
        if (target.groupId !== activeGroupId) {
          moveContextZoneTab(directoryKey, zone, tileId, target.groupId);
        }
        return;
      }
      splitContextZoneTab(directoryKey, zone, target.groupId, tileId, target.target);
      return;
    }

    const over = toDropTarget(event.over?.data.current as Record<string, unknown> | undefined);
    const result = resolveTileDrop({ activeTileId: tileId, activeGroupId, over });
    if (!result) return;

    switch (result.kind) {
      case 'split':
        splitContextZoneTab(directoryKey, zone, result.groupId, tileId, result.anchor);
        return;
      case 'move':
        moveContextZoneTab(directoryKey, zone, tileId, result.groupId, result.index);
        return;
      case 'reorder':
        reorderContextPanelTabs(directoryKey, tileId, result.overTileId);
        return;
    }
  }, [directoryKey, moveContextZoneTab, reorderContextPanelTabs, reset, splitContextZoneTab, tabsById, zone]);

  const contextValue = React.useMemo<TileDragState>(
    () => ({ activeTileId, activeTileMode, dropTarget }),
    [activeTileId, activeTileMode, dropTarget],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
      onDragStart={handleDragStart}
      onDragCancel={handleDragCancel}
      onDragEnd={handleDragEnd}
    >
      <TileDragContext.Provider value={contextValue}>{children}</TileDragContext.Provider>
    </DndContext>
  );
};
