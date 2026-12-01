import React from 'react';
import type { ContextPanelMode } from '@/lib/surfaces/modes';
import type { SplitAnchor } from './splitTree';

// A live prediction of where a dragged tile lands, computed from the pointer
// rather than dnd-kit collision. Two overlapping droppables per pane made the
// highlight flip several times a second, so the pointer decides once per move.
export type TileDropTarget = { groupId: string; target: SplitAnchor | 'center' };

export type TileDragState = {
  activeTileId: string | null;
  activeTileMode: ContextPanelMode | null;
  canSplitActive: boolean;
  dropTarget: TileDropTarget | null;
};

export const TileDragContext = React.createContext<TileDragState>({
  activeTileId: null,
  activeTileMode: null,
  canSplitActive: false,
  dropTarget: null,
});

export const useTileDragState = (): TileDragState => React.useContext(TileDragContext);
