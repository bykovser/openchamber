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
  onFocus: () => void;
};

export const useChatPaneTargets = ({
  activeTileId,
  tileIds,
  sessionsById,
  showDraft,
  onFocus,
}: ChatPaneTargetsOptions): React.RefObject<HTMLDivElement | null> => {
  const leafRef = React.useRef<HTMLDivElement | null>(null);
  const focusRef = React.useRef(onFocus);
  focusRef.current = onFocus;
  const closeNewSessionDraft = useSessionUIStore((state) => state.closeNewSessionDraft);
  const openNewSessionDraft = useSessionUIStore((state) => state.openNewSessionDraft);

  const closeActiveTab = React.useCallback(() => {
    if (showDraft) {
      closeNewSessionDraft();
      return;
    }
    if (activeTileId) closeSessionTabAndActivateNeighbour(activeTileId, tileIds);
  }, [activeTileId, closeNewSessionDraft, showDraft, tileIds]);

  React.useEffect(() => registerCloseTabTarget(closeActiveTab, leafRef), [closeActiveTab]);

  React.useEffect(() => registerNewTabTarget(() => {
    focusRef.current();
    const current = activeTileId ? sessionsById.get(activeTileId) : undefined;
    openNewSessionDraft(current ? { directoryOverride: resolveGlobalSessionDirectory(current) } : undefined);
  }, leafRef), [activeTileId, openNewSessionDraft, sessionsById]);

  return leafRef;
};
