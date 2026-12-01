import type { ContextPanelMode } from '@/lib/surfaces/modes';

const SINGLE_VIEW_MODES = new Set<ContextPanelMode>(['file', 'terminal', 'git']);

export const canSplitTile = (mode: ContextPanelMode): boolean => !SINGLE_VIEW_MODES.has(mode);
