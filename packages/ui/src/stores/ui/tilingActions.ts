import { zoneOfMode } from '@/lib/workspace/zones';
import { applyBranchSizes } from '@/lib/workspace/tiling/layoutToAllotment';
import { closeZoneGroup, moveZoneLayout, resolveZoneLayout, splitZoneLayout, withZoneLayout } from '@/lib/workspace/tiling/zoneLayouts';
import type { SplitAnchor } from '@/lib/workspace/tiling/splitTree';
import {
  clampContextPanelRoots,
  touchContextPanelState,
} from './contextPanelState';
import { normalizeDirectoryPath } from './contextTabs';
import type { UIStoreSlice } from './types';

const normalizeTabID = (value: string): string => (value || '').trim();

export const createTilingActions: UIStoreSlice<
  | 'splitContextZoneTab'
  | 'moveContextZoneTab'
  | 'setContextZoneLayoutSizes'
  | 'closeContextZonePane'
> = (set) => ({
  closeContextZonePane: (directory, zone, groupID) => {
    const normalizedDirectory = normalizeDirectoryPath((directory || '').trim());
    const normalizedGroupID = (groupID || '').trim();
    if (!normalizedDirectory || !normalizedGroupID) return;

    set((state) => {
      const placement = state.contextSurfaceZones;
      const current = touchContextPanelState(state.contextPanelByDirectory[normalizedDirectory], placement);
      if (!resolveZoneLayout(current, placement, zone)) return state;
      const next = closeZoneGroup(current, placement, zone, normalizedGroupID);
      const byDirectory = {
        ...state.contextPanelByDirectory,
        [normalizedDirectory]: {
          ...withZoneLayout(current, zone, next),
          touchedAt: Date.now(),
        },
      };
      return { contextPanelByDirectory: clampContextPanelRoots(byDirectory, 20) };
    });
  },
  splitContextZoneTab: (directory, zone, groupID, tabID, anchor: SplitAnchor) => {
    const normalizedDirectory = normalizeDirectoryPath((directory || '').trim());
    const normalizedGroupID = (groupID || '').trim();
    const normalizedTabID = normalizeTabID(tabID);
    if (!normalizedDirectory || !normalizedGroupID || !normalizedTabID) return;

    set((state) => {
      const placement = state.contextSurfaceZones;
      const current = touchContextPanelState(state.contextPanelByDirectory[normalizedDirectory], placement);
      const tab = current.tabs.find((entry) => entry.id === normalizedTabID);
      if (!tab || zoneOfMode(placement, tab.mode) !== zone) return state;

      const layout = splitZoneLayout(current, placement, zone, normalizedGroupID, normalizedTabID, anchor);
      if (!layout) return state;

      const byDirectory = {
        ...state.contextPanelByDirectory,
        [normalizedDirectory]: {
          ...withZoneLayout(current, zone, layout, { open: true }),
          touchedAt: Date.now(),
        },
      };
      return { contextPanelByDirectory: clampContextPanelRoots(byDirectory, 20) };
    });
  },

  moveContextZoneTab: (directory, zone, tabID, targetGroupID, index) => {
    const normalizedDirectory = normalizeDirectoryPath((directory || '').trim());
    const normalizedTabID = normalizeTabID(tabID);
    const normalizedTargetGroupID = (targetGroupID || '').trim();
    if (!normalizedDirectory || !normalizedTabID || !normalizedTargetGroupID) return;

    set((state) => {
      const placement = state.contextSurfaceZones;
      const current = touchContextPanelState(state.contextPanelByDirectory[normalizedDirectory], placement);
      const tab = current.tabs.find((entry) => entry.id === normalizedTabID);
      if (!tab || zoneOfMode(placement, tab.mode) !== zone) return state;

      const layout = moveZoneLayout(current, placement, zone, normalizedTabID, normalizedTargetGroupID, index);
      if (!layout) return state;

      const byDirectory = {
        ...state.contextPanelByDirectory,
        [normalizedDirectory]: {
          ...withZoneLayout(current, zone, layout, { open: true }),
          touchedAt: Date.now(),
        },
      };
      return { contextPanelByDirectory: clampContextPanelRoots(byDirectory, 20) };
    });
  },

  setContextZoneLayoutSizes: (directory, zone, path, sizes) => {
    const normalizedDirectory = normalizeDirectoryPath((directory || '').trim());
    if (!normalizedDirectory || !Array.isArray(path) || !Array.isArray(sizes)) return;

    set((state) => {
      const placement = state.contextSurfaceZones;
      const current = touchContextPanelState(state.contextPanelByDirectory[normalizedDirectory], placement);
      const layout = resolveZoneLayout(current, placement, zone);
      if (!layout) return state;
      const root = applyBranchSizes(layout.root, path, sizes);
      if (root === layout.root) return state;

      const byDirectory = {
        ...state.contextPanelByDirectory,
        [normalizedDirectory]: withZoneLayout(current, zone, { ...layout, root }),
      };
      return { contextPanelByDirectory: clampContextPanelRoots(byDirectory, 20) };
    });
  },
});
