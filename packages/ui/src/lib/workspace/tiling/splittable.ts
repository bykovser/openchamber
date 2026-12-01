import type { ContextPanelMode } from '@/lib/surfaces/modes';

// These surfaces keep one live view per zone: files share one editor selection,
// the terminal owns its tab strip and Git one view. Until each has per-pane state,
// a split that peels one of their tabs into a second pane would leave the new
// pane empty. Chat renders one pinned ChatView per tab, so it can tile.
const SINGLE_VIEW_MODES = new Set<ContextPanelMode>(['file', 'terminal', 'git']);

export const canSplitTile = (mode: ContextPanelMode): boolean => !SINGLE_VIEW_MODES.has(mode);
