import {
  createSingleGroup,
  focusedGroupLeaf,
  moveTileToGroup,
  reorderWithinGroup,
  setActiveTile,
  setFocusedGroup,
  splitLeaf,
  syncLayoutWithTabs,
  type PanelLayout,
  type SplitAnchor,
} from '../tiling/splitTree';

const findTileGroup = (layout: PanelLayout, tileId: string): string | null => {
  const visit = (node: PanelLayout['root']): string | null => {
    if (node.kind === 'group') return node.tileIds.includes(tileId) ? node.id : null;
    for (const child of node.children) {
      const found = visit(child);
      if (found) return found;
    }
    return null;
  };
  return visit(layout.root);
};

const focusTile = (layout: PanelLayout, tileId: string): PanelLayout => {
  const groupId = findTileGroup(layout, tileId);
  const activated = setActiveTile(layout, tileId);
  return groupId ? setFocusedGroup(activated, groupId) : activated;
};

// `null` means "one chat pane": the current single ChatView + header strip.
// Anything that collapses back to a single group also normalizes to null, so
// the untouched layout really is the ordinary app.
export const normalizeChatPaneLayout = (layout: PanelLayout | null): PanelLayout | null =>
  layout && layout.root.kind === 'split' ? layout : null;

const baseLayout = (stored: PanelLayout | null, tabIds: string[], activeSessionId: string | null): PanelLayout | null => {
  if (tabIds.length === 0) return null;
  const active = activeSessionId && tabIds.includes(activeSessionId) ? activeSessionId : null;
  if (!stored) {
    const initial = active ?? tabIds[0];
    if (tabIds.length < 2 || !initial) return null;
    return createSingleGroup(tabIds, initial);
  }
  const synced = syncLayoutWithTabs(stored, tabIds, stored.focusedGroupId);
  const focus = active ?? focusedGroupLeaf(synced)?.activeTileId ?? tabIds[0];
  return focus ? focusTile(synced, focus) : synced;
};

export const resolveChatPaneLayout = (
  stored: PanelLayout | null,
  tabIds: string[],
  activeSessionId: string | null,
): PanelLayout | null => normalizeChatPaneLayout(baseLayout(stored, tabIds, activeSessionId));

export const splitChatPaneLayout = (
  stored: PanelLayout | null,
  tabIds: string[],
  activeSessionId: string | null,
  groupId: string,
  tileId: string,
  anchor: SplitAnchor,
): PanelLayout | null => {
  const layout = baseLayout(stored, tabIds, activeSessionId);
  if (!layout) return null;
  return normalizeChatPaneLayout(splitLeaf(layout, groupId, tileId, anchor));
};

export const moveChatPaneTile = (
  stored: PanelLayout | null,
  tabIds: string[],
  activeSessionId: string | null,
  tileId: string,
  groupId: string,
  index?: number,
): PanelLayout | null => {
  const layout = baseLayout(stored, tabIds, activeSessionId);
  if (!layout) return null;
  return normalizeChatPaneLayout(moveTileToGroup(layout, tileId, groupId, index));
};

export const reorderChatPaneTiles = (
  stored: PanelLayout | null,
  tabIds: string[],
  activeSessionId: string | null,
  tileId: string,
  overTileId: string,
): PanelLayout | null => {
  const layout = baseLayout(stored, tabIds, activeSessionId);
  if (!layout) return null;
  const groupId = findTileGroup(layout, tileId);
  if (!groupId || groupId !== findTileGroup(layout, overTileId)) return layout;
  return reorderWithinGroup(layout, groupId, tileId, overTileId);
};
