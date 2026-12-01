import React from 'react';
import { useDroppable } from '@dnd-kit/core';

import { ChatView } from '@/components/views/ChatView';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { closeSessionTabAndActivateNeighbour } from '@/lib/sessionTabs';
import type { Session } from '@/lib/opencode/model';
import type { TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { SplitAnchors } from '@/lib/workspace/tiling/SplitAnchors';
import { useChatPaneTargets } from '@/lib/workspace/chatTiling/useChatPaneTargets';
import { useTileDragState } from '@/lib/workspace/tiling/tileDragContext';
import { useSessionDockStore } from '@/lib/chatDock/sessionDockDrag';
import { cn } from '@/lib/utils';
import { SessionTabsStrip, type SessionTabMenuArgs } from '../SessionTabsStrip';

type ChatPaneLeafProps = {
  group: TabGroupLeaf;
  sessionsById: ReadonlyMap<string, Session>;
  isFocused: boolean;
  activePanel: boolean;
  renderMenu: (args: SessionTabMenuArgs) => React.ReactNode;
  onSelect: (sessionId: string) => void;
  onFocus: () => void;
  onReorder: (tabId: string, overTabId: string) => void;
};

export const ChatPaneLeaf: React.FC<ChatPaneLeafProps> = ({
  group,
  sessionsById,
  isFocused,
  activePanel,
  renderMenu,
  onSelect,
  onFocus,
  onReorder,
}) => {
  const { activeTileId, dropTarget } = useTileDragState();
  const draftOpen = useSessionUIStore((state) => state.newSessionDraft.open);
  const showDraft = isFocused && draftOpen;
  const dropHere = dropTarget?.groupId === group.id ? dropTarget.target : null;
  const dockActive = useSessionDockStore((state) => state.session !== null);
  const dockAnchor = useSessionDockStore((state) => (state.target?.groupId === group.id ? state.target.anchor : null));
  const showAnchors = activeTileId !== null || dockActive;
  const { setNodeRef: setStripDropRef } = useDroppable({
    id: `strip:${group.id}`,
    data: { type: 'strip', groupId: group.id },
  });

  const tabs = React.useMemo(
    () => group.tileIds.flatMap((id) => {
      const session = sessionsById.get(id);
      return session ? [{ id, session }] : [];
    }),
    [group.tileIds, sessionsById],
  );

  const leafRef = useChatPaneTargets({
    activeTileId: group.activeTileId,
    tileIds: group.tileIds,
    sessionsById,
    showDraft,
    onFocus,
  });

  const tabIdList = React.useMemo(() => tabs.map((tab) => tab.id), [tabs]);

  return (
    <div
      ref={leafRef}
      data-context-tile-wrapper={group.id}
      data-context-group={group.id}
      data-chat-pane={group.id}
      data-region-focused={isFocused ? 'true' : undefined}
      role="group"
      className="relative h-full min-h-0 p-1"
      onPointerDownCapture={draftOpen ? undefined : onFocus}
    >
      <div
        data-pane-card=""
        data-focused={isFocused ? 'true' : undefined}
        className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg oc-panel-edge bg-background"
      >
        <header ref={setStripDropRef} className="flex h-10 shrink-0 items-stretch border-b border-border">
          <SessionTabsStrip
            tabIdsOverride={tabIdList}
            activeSessionIdOverride={showDraft ? '' : group.activeTileId}
            onSelectSession={onSelect}
            onCloseSession={(id) => closeSessionTabAndActivateNeighbour(id, group.tileIds)}
            onReorderTabs={onReorder}
            groupIdOverride={group.id}
            renderMenu={renderMenu}
            singleTabStretch
            controlsAtEnd
            showDraftTab={showDraft}
          >
            {null}
          </SessionTabsStrip>
          <div
            data-chat-turn-stats-slot=""
            className="me-1.5 flex shrink-0 items-center overflow-hidden whitespace-nowrap typography-micro text-muted-foreground empty:hidden"
          />
        </header>
        <div
          className="relative min-h-0 flex-1 overflow-hidden"
          data-context-group-body={group.id}
        >
          {showDraft ? (
            <div className="absolute inset-0">
              <ChatView active={activePanel} />
            </div>
          ) : tabs.map(({ id, session }) => {
            const directory = resolveGlobalSessionDirectory(session);
            const active = id === group.activeTileId;
            return (
              <div
                key={id}
                className={cn('absolute inset-0', !active && 'invisible pointer-events-none')}
              >
                <ChatView
                  pinnedSession={{ sessionId: id, directory }}
                  active={activePanel && active}
                />
              </div>
            );
          })}
          {showAnchors ? (
            <SplitAnchors active={dropHere ?? (dockAnchor === 'strip' ? null : dockAnchor)} />
          ) : null}
        </div>
      </div>
    </div>
  );
};
