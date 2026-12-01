import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { applyBranchSizes } from '@/lib/workspace/tiling/layoutToAllotment';
import {
  moveChatPaneTile,
  normalizeChatPaneLayout,
  reorderChatPaneTiles,
  splitChatPaneLayout,
} from '@/lib/workspace/chatTiling/chatPaneLayout';
import type { PanelLayout, SplitAnchor } from '@/lib/workspace/tiling/splitTree';
import type { UIStoreSlice } from './types';

const chatTabIds = (): string[] => useSessionTabsStore.getState().tabIds;

// Chat panes reuse the workspace tiling model. The tree lives here, next to the
// other panel layouts; `null` is the ordinary single-chat layout.
export const createChatPaneActions: UIStoreSlice<
  | 'setChatPaneLayout'
  | 'splitChatPane'
  | 'moveChatTabToPane'
  | 'reorderChatTabsInPane'
  | 'setChatPaneSizes'
> = (set) => ({
  setChatPaneLayout: (layout: PanelLayout | null) => {
    set({ chatPaneLayout: normalizeChatPaneLayout(layout) });
  },

  splitChatPane: (groupID: string, tabID: string, anchor: SplitAnchor) => {
    if (!groupID || !tabID) return;
    set((state) => {
      const layout = splitChatPaneLayout(state.chatPaneLayout, chatTabIds(), null, groupID, tabID, anchor);
      return { chatPaneLayout: layout };
    });
  },

  moveChatTabToPane: (tabID: string, targetGroupID: string, index?: number) => {
    if (!tabID || !targetGroupID) return;
    set((state) => {
      const layout = moveChatPaneTile(state.chatPaneLayout, chatTabIds(), null, tabID, targetGroupID, index);
      return { chatPaneLayout: layout };
    });
  },

  reorderChatTabsInPane: (tabID: string, overTabID: string) => {
    if (!tabID || !overTabID) return;
    set((state) => {
      const layout = state.chatPaneLayout;
      if (!layout) return state;
      return { chatPaneLayout: reorderChatPaneTiles(layout, chatTabIds(), null, tabID, overTabID) };
    });
  },

  setChatPaneSizes: (path: number[], sizes: number[]) => {
    set((state) => {
      const layout = state.chatPaneLayout;
      if (!layout) return state;
      return { chatPaneLayout: { ...layout, root: applyBranchSizes(layout.root, path, sizes) } };
    });
  },
});
