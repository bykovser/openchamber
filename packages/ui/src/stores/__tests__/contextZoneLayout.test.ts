import { beforeEach, describe, expect, test } from 'bun:test';

import { useUIStore } from '../useUIStore';
import { resolveZoneLayout } from '@/lib/workspace/tiling/zoneLayouts';
import { resolveZoneActiveTab } from '@/lib/workspace/zones';
import { sanitizeContextPanelByDirectory } from '../ui/contextPanelState';

const DIR = '/zone-layout/project';

const panel = () => {
  const state = useUIStore.getState().contextPanelByDirectory[DIR];
  if (!state) throw new Error('missing panel state');
  return state;
};

const groupIds = (): string[] => {
  const root = panel().layouts?.right?.root;
  if (!root) return [];
  if (root.kind === 'group') return [root.id];
  return root.children.flatMap((child) => (child.kind === 'group' ? [child.id] : []));
};

beforeEach(() => {
  useUIStore.setState({ contextPanelByDirectory: {}, contextSurfaceZones: {} });
});

describe('zone layout store actions', () => {
  test('split stores a layout and focuses the moved tab', () => {
    const store = useUIStore.getState();
    store.openContextPanelTab(DIR, { mode: 'notes' });
    store.openContextPanelTab(DIR, { mode: 'browser' });

    const layout = resolveZoneLayout(panel(), {}, 'right');
    expect(layout?.root.kind).toBe('group');
    const groupId = layout?.root.kind === 'group' ? layout.root.id : '';
    store.splitContextZoneTab(DIR, 'right', groupId, 'browser', 'bottom');

    expect(panel().layouts?.right?.root.kind).toBe('split');
    expect(panel().activeTabId).toBe('browser');
    expect(groupIds().length).toBe(2);
  });

  test('selecting a tab focuses its group', () => {
    const store = useUIStore.getState();
    store.openContextPanelTab(DIR, { mode: 'notes' });
    store.openContextPanelTab(DIR, { mode: 'browser' });
    const layout = resolveZoneLayout(panel(), {}, 'right');
    const groupId = layout?.root.kind === 'group' ? layout.root.id : '';
    store.splitContextZoneTab(DIR, 'right', groupId, 'browser', 'bottom');

    store.setActiveContextPanelTab(DIR, 'notes');

    expect(panel().layouts?.right?.focusedGroupId).toBe('group-1');
    expect(panel().activeTabId).toBe('notes');
  });

  test('closing the only tab in a group collapses the split', () => {
    const store = useUIStore.getState();
    store.openContextPanelTab(DIR, { mode: 'notes' });
    store.openContextPanelTab(DIR, { mode: 'browser' });
    const layout = resolveZoneLayout(panel(), {}, 'right');
    const groupId = layout?.root.kind === 'group' ? layout.root.id : '';
    store.splitContextZoneTab(DIR, 'right', groupId, 'browser', 'bottom');

    store.closeContextPanelTab(DIR, 'browser');

    expect(panel().layouts?.right?.root.kind).toBe('group');
    expect(panel().tabs.map((tab) => tab.id)).toEqual(['notes']);
  });

  test('moving a surface to another zone keeps its tabs in the destination layout', () => {
    const store = useUIStore.getState();
    store.openContextPanelTab(DIR, { mode: 'notes' });
    store.openContextPanelTab(DIR, { mode: 'browser' });
    const layout = resolveZoneLayout(panel(), {}, 'right');
    const groupId = layout?.root.kind === 'group' ? layout.root.id : '';
    store.splitContextZoneTab(DIR, 'right', groupId, 'browser', 'bottom');

    store.moveContextSurfaceToZone('browser', 'bottom');

    const zones = useUIStore.getState().contextSurfaceZones;
    const rightRoot = panel().layouts?.right?.root;
    const rightTabs = rightRoot?.kind === 'group' ? rightRoot.tileIds : [];
    expect(zones.browser).toBe('bottom');
    expect(rightTabs).not.toContain('browser');
    expect(panel().layouts?.bottom).toBeUndefined();
    expect(resolveZoneActiveTab(panel(), zones, 'bottom')?.id).toBe('browser');
  });

  test('hydration keeps a valid split and repairs an invalid one', () => {
    const valid = sanitizeContextPanelByDirectory({
      [DIR]: {
        isOpen: true,
        expanded: false,
        tabs: [{ mode: 'notes' }, { mode: 'browser' }],
        activeTabId: 'browser',
        touchedAt: 1,
        layouts: {
          right: {
            version: 1,
            root: {
              kind: 'split',
              direction: 'vertical',
              sizes: [0.5, 0.5],
              children: [
                { kind: 'group', id: 'group-1', tileIds: ['notes'], activeTileId: 'notes' },
                { kind: 'group', id: 'group-2', tileIds: ['browser'], activeTileId: 'browser' },
              ],
            },
            focusedGroupId: 'group-2',
          },
        },
      },
    });
    expect(valid[DIR]?.layouts?.right?.root.kind).toBe('split');

    const invalid = sanitizeContextPanelByDirectory({
      [DIR]: {
        isOpen: true,
        expanded: false,
        tabs: [{ mode: 'notes' }, { mode: 'browser' }],
        activeTabId: 'notes',
        touchedAt: 1,
        layouts: { right: { version: 999, root: null, focusedGroupId: 'missing' } },
      },
    });
    // An unreadable layout is dropped; the zone rebuilds one group from its tabs.
    expect(invalid[DIR]?.layouts?.right).toBeUndefined();
  });
});
