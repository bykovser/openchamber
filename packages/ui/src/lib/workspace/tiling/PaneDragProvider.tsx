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

import type { ContextPanelMode } from '@/lib/surfaces/modes';
import type { SplitAnchor } from './splitTree';
import { TileDragContext, type TileDragState, type TileDropTarget } from './tileDragContext';
import { dropTargetAt, sameDropTarget, type Pointer } from './paneDrop';
import { resolveTileDrop } from './resolveTileDrop';

type DropData = {
  type?: string;
  groupId?: string;
  anchor?: string;
  tileId?: string;
  index?: number;
};

const SPLIT_ANCHORS: readonly SplitAnchor[] = ['left', 'right', 'top', 'bottom'];

const isSplitAnchor = (value: string | undefined): value is SplitAnchor =>
  SPLIT_ANCHORS.some((anchor) => anchor === value);

const toDropTarget = (data: DropData) => {
  const groupId = data?.groupId;
  if (!groupId) return null;
  switch (data.type) {
    case 'anchor':
      return isSplitAnchor(data.anchor) ? { kind: 'anchor' as const, groupId, anchor: data.anchor } : null;
    case 'strip':
      return { kind: 'strip' as const, groupId };
    case 'tab':
      return data.tileId !== undefined && data.index !== undefined
        ? { kind: 'tab' as const, groupId, tileId: data.tileId, index: data.index }
        : null;
    default:
      return null;
  }
};

export type PaneDragProviderProps = {
  hostSelector: string;
  modeOfTile: (tileId: string) => ContextPanelMode | null;
  canSplit: (tileId: string) => boolean;
  onSplit: (groupId: string, tileId: string, anchor: SplitAnchor) => void;
  onMove: (tileId: string, groupId: string, index?: number) => void;
  onReorder: (tileId: string, overTileId: string) => void;
  children: React.ReactNode;
};

export const PaneDragProvider: React.FC<PaneDragProviderProps> = ({
  hostSelector,
  modeOfTile,
  canSplit,
  onSplit,
  onMove,
  onReorder,
  children,
}) => {
  const [activeTileId, setActiveTileId] = React.useState<string | null>(null);
  const [activeTileMode, setActiveTileMode] = React.useState<ContextPanelMode | null>(null);
  const [canSplitActive, setCanSplitActive] = React.useState(false);
  const [dropTarget, setDropTargetState] = React.useState<TileDropTarget | null>(null);
  const dropTargetRef = React.useRef<TileDropTarget | null>(null);
  const pointerRef = React.useRef<Pointer | null>(null);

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
    setCanSplitActive(false);
    setDropTarget(null);
  }, [setDropTarget]);

  React.useEffect(() => {
    if (activeTileId === null) return;
    const track = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
      setDropTarget(dropTargetAt(hostSelector, pointerRef.current));
    };
    window.addEventListener('pointermove', track, { passive: true });
    return () => window.removeEventListener('pointermove', track);
  }, [activeTileId, hostSelector, setDropTarget]);

  React.useEffect(() => {
    if (activeTileId === null) return;
    const root = document.documentElement;
    root.dataset.tileDragging = 'true';
    return () => {
      delete root.dataset.tileDragging;
    };
  }, [activeTileId]);

  const handleDragStart = React.useCallback((event: DragStartEvent) => {
    const tileId = String(event.active.id);
    pointerRef.current = null;
    setActiveTileId(tileId);
    setActiveTileMode(modeOfTile(tileId));
    setCanSplitActive(canSplit(tileId));
    setDropTarget(null);
  }, [canSplit, modeOfTile, setDropTarget]);

  const handleDragEnd = React.useCallback((event: DragEndEvent) => {
    const target = (pointerRef.current ? dropTargetAt(hostSelector, pointerRef.current) : null)
      ?? dropTargetRef.current;
    reset();

    const tileId = String(event.active.id);
    // SAFETY: tab drag data is registered by the sortable strip in this module.
    const activeData = event.active.data.current as DropData | undefined;
    const activeGroupId = activeData?.groupId ?? null;
    if (!activeGroupId) return;

    if (target && canSplit(tileId)) {
      if (target.target === 'center') {
        if (target.groupId !== activeGroupId) onMove(tileId, target.groupId);
        return;
      }
      onSplit(target.groupId, tileId, target.target);
      return;
    }

    // SAFETY: droppable data is registered by this module's strip and anchors.
    const over = toDropTarget(event.over?.data.current as DropData);
    const result = resolveTileDrop({ activeTileId: tileId, activeGroupId, over });
    if (!result) return;

    switch (result.kind) {
      case 'split':
        onSplit(result.groupId, tileId, result.anchor);
        return;
      case 'move':
        onMove(tileId, result.groupId, result.index);
        return;
      case 'reorder':
        onReorder(tileId, result.overTileId);
        return;
    }
  }, [canSplit, hostSelector, onMove, onReorder, onSplit, reset]);

  const contextValue = React.useMemo<TileDragState>(
    () => ({ activeTileId, activeTileMode, canSplitActive, dropTarget }),
    [activeTileId, activeTileMode, canSplitActive, dropTarget],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
      onDragStart={handleDragStart}
      onDragCancel={reset}
      onDragEnd={handleDragEnd}
    >
      <TileDragContext.Provider value={contextValue}>{children}</TileDragContext.Provider>
    </DndContext>
  );
};
