import React from 'react';

import { ChatView } from '@/components/views/ChatView';
import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useGlobalSessionsStore, resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useUIStore } from '@/stores/useUIStore';
import { resolveChatPaneLayout } from '@/lib/workspace/chatTiling/chatPaneLayout';
import { useSessionTabScope } from '@/lib/sessionTabs/useSessionTabScope';
import type { PanelLayout } from '@/lib/workspace/tiling/splitTree';
import { PaneDragProvider } from '@/lib/workspace/tiling/PaneDragProvider';
import { SplitAnchors } from '@/lib/workspace/tiling/SplitAnchors';
import { useSessionDockStore } from '@/lib/chatDock/sessionDockDrag';
import { TiledPanes } from '../tiling/TiledPanes';
import { ChatPaneLeaf } from './ChatPaneLeaf';

const noMenu = () => null;


const SingleChatPane: React.FC<{ active: boolean }> = ({ active }) => {
  const dockActive = useSessionDockStore((state) => state.session !== null);
  const dockAnchor = useSessionDockStore((state) => (state.target?.groupId === 'group-1' ? state.target.anchor : null));
  return (
    <div className="relative h-full min-h-0" data-chat-panes="true" data-chat-pane="group-1">
      <div className="absolute inset-0" data-context-group-body="group-1">
        <ChatView active={active} />
        {dockActive ? <SplitAnchors active={dockAnchor === 'strip' ? null : dockAnchor} /> : null}
      </div>
    </div>
  );
};

const ChatPanes: React.FC<{ layout: PanelLayout; active: boolean }> = ({ layout, active }) => {
  const splitChatPane = useUIStore((state) => state.splitChatPane);
  const moveChatTabToPane = useUIStore((state) => state.moveChatTabToPane);
  const reorderChatTabsInPane = useUIStore((state) => state.reorderChatTabsInPane);
  const setChatPaneSizes = useUIStore((state) => state.setChatPaneSizes);
  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const setCurrentSession = useSessionUIStore((state) => state.setCurrentSession);
  const sessions = useGlobalSessionsStore((state) => state.activeSessions);

  const sessionsById = React.useMemo(() => {
    const map = new Map<string, (typeof sessions)[number]>();
    for (const session of sessions) map.set(session.id, session);
    return map;
  }, [sessions]);

  const selectSession = React.useCallback((sessionId: string) => {
    const session = sessionsById.get(sessionId);
    if (!session) return;
    setCurrentSession(sessionId, resolveGlobalSessionDirectory(session));
  }, [sessionsById, setCurrentSession]);

  const focusPane = React.useCallback((activeTileId: string | undefined) => {
    if (!activeTileId || activeTileId === currentSessionId) return;
    selectSession(activeTileId);
  }, [currentSessionId, selectSession]);

  return (
    <PaneDragProvider
      hostSelector="[data-chat-panes]"
      modeOfTile={() => 'chat'}
      canSplit={() => true}
      onSplit={(groupId, tileId, anchor) => splitChatPane(groupId, tileId, anchor)}
      onMove={(tileId, groupId, index) => moveChatTabToPane(tileId, groupId, index)}
      onReorder={(tileId, overTileId) => reorderChatTabsInPane(tileId, overTileId)}
    >
      <div className="relative h-full min-h-0 w-full" data-chat-panes="true">
        <TiledPanes
          layout={layout}
          onResize={(path, sizes) => setChatPaneSizes(path, sizes)}
          renderLeaf={(group) => (
            <ChatPaneLeaf
              key={group.id}
              group={group}
              sessionsById={sessionsById}
              isFocused={layout.focusedGroupId === group.id}
              activePanel={active}
              renderMenu={noMenu}
              onSelect={selectSession}
              onFocus={() => focusPane(group.activeTileId)}
              onReorder={(tabId, overTabId) => reorderChatTabsInPane(tabId, overTabId)}
            />
          )}
        />
      </div>
    </PaneDragProvider>
  );
};

// Chooses between the ordinary single chat and the tiled host. `null` layout is
// the untouched app: one ChatView, the header strip, no extra strips.
export const ChatArea: React.FC<{ active: boolean }> = ({ active }) => {
  const stored = useUIStore((state) => state.chatPaneLayout);
  const setChatPaneLayout = useUIStore((state) => state.setChatPaneLayout);
  const sessionTabsEnabled = useUIStore((state) => state.sessionTabsEnabled);
  const tabIds = useSessionTabsStore((state) => state.tabIds);
  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const dockDragging = useSessionDockStore((state) => state.session !== null);

  // Panes are made of tabs; without tabs a saved split has no strip to work with.
  const layout = React.useMemo(
    () => (sessionTabsEnabled ? resolveChatPaneLayout(stored, tabIds, currentSessionId) : null),
    [currentSessionId, sessionTabsEnabled, stored, tabIds],
  );

  // Split hides the header strip that normally owns scope and tab bookkeeping.
  useSessionTabScope(layout !== null);

  React.useEffect(() => {
    if (!dockDragging) return;
    const root = document.documentElement;
    root.dataset.tileDragging = 'true';
    return () => {
      delete root.dataset.tileDragging;
    };
  }, [dockDragging]);

  React.useEffect(() => {
    if (layout === stored) return;
    setChatPaneLayout(layout);
  }, [layout, setChatPaneLayout, stored]);

  if (!layout) return <SingleChatPane active={active} />;
  return <ChatPanes layout={layout} active={active} />;
};
