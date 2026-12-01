import React from 'react';

import { registerCloseTabTarget, registerNewTabTarget } from '@/lib/closeTabTarget';
import type { Session } from '@/lib/opencode/model';
import { closeSessionTabAndActivateNeighbour } from '@/lib/sessionTabs';
import { resolveGlobalSessionDirectory } from '@/stores/useGlobalSessionsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

type ChatPaneTargetsOptions = {
  activeTileId: string;
  tileIds: readonly string[];
  sessionsById: ReadonlyMap<string, Session>;
  showDraft: boolean;
};

export const useChatPaneTargets = ({
  activeTileId,
  tileIds,
  sessionsById,
  showDraft,
}: ChatPaneTargetsOptions): React.RefObject<HTMLDivElement | null> => {
  const leafRef = React.useRef<HTMLDivElement | null>(null);
  const closeNewSessionDraft = useSessionUIStore((state) => state.closeNewSessionDraft);
  const openNewSessionDraft = useSessionUIStore((state) => state.openNewSessionDraft);
  const setCurrentSession = useSessionUIStore((state) => state.setCurrentSession);

  const closeActiveTab = React.useCallback(() => {
    if (showDraft) {
      closeNewSessionDraft();
      return;
    }
    if (activeTileId) closeSessionTabAndActivateNeighbour(activeTileId, tileIds);
  }, [activeTileId, closeNewSessionDraft, showDraft, tileIds]);

  React.useEffect(() => registerCloseTabTarget(closeActiveTab, leafRef), [closeActiveTab]);

  React.useEffect(() => registerNewTabTarget(() => {
    const current = activeTileId ? sessionsById.get(activeTileId) : undefined;
    const directory = current ? resolveGlobalSessionDirectory(current) : null;
    void (async () => {
      if (current) await setCurrentSession(current.id, directory);
      openNewSessionDraft(directory ? { directoryOverride: directory } : undefined);
    })();
  }, leafRef), [activeTileId, openNewSessionDraft, sessionsById, setCurrentSession]);

  return leafRef;
};
