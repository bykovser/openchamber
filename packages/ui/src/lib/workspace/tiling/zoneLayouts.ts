import type { ContextPanelMode } from '@/lib/surfaces/modes';
import { CONTEXT_ZONES, getZoneView, resolveZoneActiveTabId, withZoneView, zoneOfMode, type ContextZone, type ContextZonePlacement } from '../zones';
import {
  closeTile,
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
  type SplitNode,
  leaves,
} from './splitTree';

export type ZoneLayouts = Partial<Record<ContextZone, PanelLayout>>;

type ZoneTab = { id: string; mode: ContextPanelMode; touchedAt: number };

type ZoneViewShape = {
  isOpen: boolean;
  expanded: boolean;
  activeTabId: string | null;
};

export type ZonedPanelShape = {
  isOpen: boolean;
  expanded: boolean;
  activeTabId: string | null;
  tabs: readonly ZoneTab[];
  zones: { left: ZoneViewShape; bottom: ZoneViewShape };
  layouts?: ZoneLayouts;
};

const tabIds = (tabs: readonly ZoneTab[]): string[] => tabs.map((tab) => tab.id);

export const tabsInZone = <T extends ZoneTab>(
  tabs: readonly T[],
  placement: ContextZonePlacement,
  zone: ContextZone,
): T[] => tabs.filter((tab) => zoneOfMode(placement, tab.mode) === zone);

const findTileGroup = (layout: PanelLayout, tabId: string): string | null => {
  const visit = (node: PanelLayout['root']): string | null => {
    if (node.kind === 'group') return node.tileIds.includes(tabId) ? node.id : null;
    for (const child of node.children) {
      const found = visit(child);
      if (found) return found;
    }
    return null;
  };
  return visit(layout.root);
};

const focusTile = (layout: PanelLayout, tabId: string): PanelLayout => {
  const groupId = findTileGroup(layout, tabId);
  const activated = setActiveTile(layout, tabId);
  return groupId ? setFocusedGroup(activated, groupId) : activated;
};

const activeTabIdInLayout = (layout: PanelLayout | null, fallback: string | null): string | null =>
  layout ? focusedGroupLeaf(layout)?.activeTileId ?? fallback : fallback;

export const focusTileInLayout = focusTile;

export const resolveZoneLayout = (
  panel: ZonedPanelShape | undefined,
  placement: ContextZonePlacement,
  zone: ContextZone,
): PanelLayout | null => {
  if (!panel) return null;
  const tabs = tabsInZone(panel.tabs, placement, zone);
  if (tabs.length === 0) return null;
  const current = panel.layouts?.[zone];
  const viewActive = resolveZoneActiveTabId(tabs, placement, zone, getZoneView(panel, zone).activeTabId);
  const active = viewActive ?? tabs[0]?.id ?? null;
  if (!active) return null;
  const layout = current
    ? syncLayoutWithTabs(current, tabIds(tabs), current.focusedGroupId)
    : createSingleGroup(tabIds(tabs), active);
  return focusTile(layout, active);
};

export const withZoneLayout = <P extends ZonedPanelShape>(
  panel: P,
  zone: ContextZone,
  layout: PanelLayout | null,
  options?: { open?: boolean },
): P => {
  const layouts: ZoneLayouts = { ...panel.layouts };
  if (layout) layouts[zone] = layout;
  else delete layouts[zone];
  const view = getZoneView(panel, zone);
  const activeTabId = activeTabIdInLayout(layout, view.activeTabId);
  return withZoneView({ ...panel, layouts }, zone, {
    isOpen: options?.open ?? view.isOpen,
    activeTabId,
  });
};

export const syncZoneLayouts = <P extends ZonedPanelShape>(
  panel: P,
  placement: ContextZonePlacement,
): P => {
  if (!panel.layouts) return panel;
  let next = panel;
  for (const zone of CONTEXT_ZONES) {
    const stored = panel.layouts[zone];
    if (!stored) continue;
    const tabs = tabsInZone(panel.tabs, placement, zone);
    if (tabs.length === 0) {
      next = withZoneLayout(next, zone, null);
      continue;
    }
    const view = getZoneView(panel, zone);
    const active = resolveZoneActiveTabId(tabs, placement, zone, view.activeTabId)
      ?? focusedGroupLeaf(stored)?.activeTileId
      ?? tabs[0]?.id
      ?? null;
    const synced = syncLayoutWithTabs(stored, tabIds(tabs), active ?? stored.focusedGroupId);
    next = withZoneLayout(next, zone, active ? focusTile(synced, active) : synced);
  }
  return next;
};

export const splitZoneLayout = (
  panel: ZonedPanelShape,
  placement: ContextZonePlacement,
  zone: ContextZone,
  groupId: string,
  tabId: string,
  anchor: SplitAnchor,
): PanelLayout | null => {
  const layout = resolveZoneLayout(panel, placement, zone);
  if (!layout) return null;
  return splitLeaf(layout, groupId, tabId, anchor);
};

export const moveZoneLayout = (
  panel: ZonedPanelShape,
  placement: ContextZonePlacement,
  zone: ContextZone,
  tabId: string,
  targetGroupId: string,
  index?: number,
): PanelLayout | null => {
  const layout = resolveZoneLayout(panel, placement, zone);
  if (!layout) return null;
  return moveTileToGroup(layout, tabId, targetGroupId, index);
};

export const reorderZoneLayout = (
  panel: ZonedPanelShape,
  placement: ContextZonePlacement,
  zone: ContextZone,
  activeTabId: string,
  overTabId: string,
): PanelLayout | null => {
  const layout = resolveZoneLayout(panel, placement, zone);
  if (!layout) return null;
  const activeGroup = findTileGroup(layout, activeTabId);
  const overGroup = findTileGroup(layout, overTabId);
  if (!activeGroup || activeGroup !== overGroup) return null;
  return reorderWithinGroup(layout, activeGroup, activeTabId, overTabId);
};

const siblingOf = (node: SplitNode, groupId: string): SplitNode | null => {
  if (node.kind === 'group') return null;
  const direct = node.children.findIndex((child) => child.kind === 'group' && child.id === groupId);
  if (direct >= 0) return node.children[direct === 0 ? 1 : 0] ?? null;
  for (const child of node.children) {
    const found = siblingOf(child, groupId);
    if (found) return found;
  }
  return null;
};

// Closing one pane of a tiled zone hands its tabs to the nearest sibling and
// drops the empty group: the X on a pane must not close the whole side panel.
export const closeZoneGroup = (
  panel: ZonedPanelShape,
  placement: ContextZonePlacement,
  zone: ContextZone,
  groupId: string,
): PanelLayout | null => {
  const layout = resolveZoneLayout(panel, placement, zone);
  if (!layout) return null;
  const groups = leaves(layout.root);
  const target = groups.find((group) => group.id === groupId);
  if (!target || groups.length <= 1) return layout;
  const sibling = siblingOf(layout.root, groupId);
  const receiver = sibling ? leaves(sibling)[0] : undefined;
  if (!receiver) return layout;

  let next = layout;
  for (const tileId of target.tileIds) {
    next = moveTileToGroup(next, tileId, receiver.id);
  }
  return next.root.kind === 'group' ? null : next;
};

export const removeTabFromZoneLayout = (
  panel: ZonedPanelShape,
  placement: ContextZonePlacement,
  zone: ContextZone,
  tabId: string,
): PanelLayout | null => {
  const layout = resolveZoneLayout(panel, placement, zone);
  if (!layout) return null;
  return closeTile(layout, tabId);
};

export const renameZoneLayoutTabs = (
  layout: PanelLayout,
  renamed: ReadonlyMap<string, string>,
): PanelLayout => {
  if (renamed.size === 0) return layout;
  const rewrite = (value: string): string => renamed.get(value) ?? value;
  const visit = (node: PanelLayout['root']): PanelLayout['root'] => {
    if (node.kind === 'group') {
      const tileIds = node.tileIds.map(rewrite);
      return { ...node, tileIds, activeTileId: rewrite(node.activeTileId) };
    }
    return { ...node, children: node.children.map(visit) };
  };
  return { ...layout, root: visit(layout.root) };
};
