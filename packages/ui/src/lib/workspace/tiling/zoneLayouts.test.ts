import { describe, expect, test } from 'bun:test';

import { CLOSED_ZONE_VIEW } from '../zones';
import { focusedGroupLeaf, splitLeaf } from './splitTree';
import { resolveZoneLayout, splitZoneLayout, syncZoneLayouts, withZoneLayout, type PanelWithLayouts } from './zoneLayouts';
import type { ContextPanelMode } from '@/lib/surfaces/modes';

const tab = (id: string, mode: ContextPanelMode) => ({ id, mode, touchedAt: 0 });

const panel = (): PanelWithLayouts => ({
  isOpen: true,
  expanded: false,
  activeTabId: 'notes',
  tabs: [tab('notes', 'notes'), tab('browser', 'browser')],
  zones: { left: CLOSED_ZONE_VIEW, bottom: CLOSED_ZONE_VIEW },
});

describe('zone layouts', () => {
  test('a zone with no stored layout resolves to one group', () => {
    const layout = resolveZoneLayout(panel(), {}, 'right');
    expect(layout?.root.kind).toBe('group');
    expect(layout ? focusedGroupLeaf(layout)?.tileIds : null).toEqual(['notes', 'browser']);
  });

  test('splitting a tab stores two groups and focuses the new group', () => {
    const current = panel();
    const layout = splitZoneLayout(current, {}, 'right', 'group-1', 'browser', 'bottom');
    expect(layout).not.toBeNull();
    const next = withZoneLayout(current, 'right', layout, { open: true });
    expect(next.layouts?.right?.root.kind).toBe('split');
    expect(next.zones.left).toEqual(CLOSED_ZONE_VIEW);
    expect(next.activeTabId).toBe('browser');
  });

  test('sync drops tabs that left the zone and keeps the split', () => {
    const base = panel();
    const layout = splitLeaf(
      { version: 1, root: { kind: 'group', id: 'group-1', tileIds: ['notes', 'browser'], activeTileId: 'notes' }, focusedGroupId: 'group-1' },
      'group-1',
      'browser',
      'right',
    );
    const withLayout = withZoneLayout(base, 'right', layout, { open: true });
    const withoutBrowser: PanelWithLayouts = {
      ...withLayout,
      tabs: withLayout.tabs.filter((entry) => entry.id !== 'browser'),
      activeTabId: 'notes',
    };
    const synced = syncZoneLayouts(withoutBrowser, {});
    expect(synced.layouts?.right?.root).toEqual({ kind: 'group', id: 'group-1', tileIds: ['notes'], activeTileId: 'notes' });
  });

  test('sync adds a new tab to the focused group', () => {
    const base = panel();
    const layout = splitLeaf(
      { version: 1, root: { kind: 'group', id: 'group-1', tileIds: ['notes', 'browser'], activeTileId: 'notes' }, focusedGroupId: 'group-1' },
      'group-1',
      'browser',
      'right',
    );
    const withLayout = withZoneLayout(base, 'right', layout, { open: true });
    const added: PanelWithLayouts = {
      ...withLayout,
      tabs: [...withLayout.tabs, tab('context', 'context')],
    };
    const synced = syncZoneLayouts(added, {});
    const groups = synced.layouts?.right?.root.kind === 'split'
      ? synced.layouts.right.root.children.map((child) => (child.kind === 'group' ? child.tileIds : []))
      : [];
    expect(groups.flat()).toContain('context');
  });
});
