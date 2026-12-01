import { describe, expect, test } from 'bun:test';

import {
  moveChatPaneTile,
  normalizeChatPaneLayout,
  reorderChatPaneTiles,
  resolveChatPaneLayout,
  splitChatPaneLayout,
} from './chatPaneLayout';
import { createSingleGroup, leaves } from '../tiling/splitTree';

const split = () => {
  const layout = splitChatPaneLayout(null, ['a', 'b'], 'a', 'group-1', 'b', 'right');
  if (!layout) throw new TypeError('expected a split layout');
  return layout;
};

describe('chat pane layout', () => {
  test('a single chat pane stays the ordinary layout', () => {
    expect(resolveChatPaneLayout(null, ['a', 'b'], 'a')).toBe(null);
  });

  test('splitting peels the tab into a second group', () => {
    const layout = split();
    expect(layout.root.kind).toBe('split');
    expect(leaves(layout.root).map((leaf) => leaf.tileIds)).toEqual([['a'], ['b']]);
    expect(layout.focusedGroupId).toBe('group-2');
  });

  test('moving the last tab of a group collapses back to one pane', () => {
    const layout = split();
    const merged = moveChatPaneTile(layout, ['a', 'b'], 'a', 'b', 'group-1');
    expect(merged).toBe(null);
  });

  test('resolving focuses the group that holds the current session', () => {
    const layout = split();
    const resolved = resolveChatPaneLayout(layout, ['a', 'b'], 'a');
    expect(resolved?.focusedGroupId).toBe('group-1');
    expect(resolved && leaves(resolved.root).find((leaf) => leaf.id === 'group-1')?.activeTileId).toBe('a');
  });

  test('a new chat tab lands in the focused pane', () => {
    const layout = split();
    const resolved = resolveChatPaneLayout(layout, ['a', 'b', 'c'], 'b');
    expect(resolved && leaves(resolved.root).find((leaf) => leaf.id === 'group-2')?.tileIds).toEqual(['b', 'c']);
  });

  test('a closed chat tab is pruned from its pane', () => {
    const layout = split();
    const resolved = resolveChatPaneLayout(layout, ['a'], null);
    expect(resolved).toBe(null);
  });

  test('reordering inside a pane keeps the tree shape', () => {
    const base = createSingleGroup(['a', 'b'], 'a');
    const layout = splitChatPaneLayout(base, ['a', 'b', 'c'], 'a', 'group-1', 'c', 'right');
    if (!layout) throw new TypeError('expected a split layout');
    const leftLeaf = leaves(layout.root).find((leaf) => leaf.id === 'group-1');
    expect(leftLeaf?.tileIds).toEqual(['a', 'b']);
    const reordered = reorderChatPaneTiles(layout, ['a', 'b', 'c'], 'a', 'a', 'b');
    expect(reordered && leaves(reordered.root).find((leaf) => leaf.id === 'group-1')?.tileIds).toEqual(['b', 'a']);
  });

  test('normalize drops a single-group tree', () => {
    expect(normalizeChatPaneLayout(createSingleGroup(['a'], 'a'))).toBe(null);
  });
});
