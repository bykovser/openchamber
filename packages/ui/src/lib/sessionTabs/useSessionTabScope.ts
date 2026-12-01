import React from 'react';

import { getRuntimeKey } from '@/lib/runtime-switch';
import { sessionTabChatsScope, sessionTabScopeFor, sessionTabSeedFor } from '@/lib/sessionTabScope';
import { useMultiRunMemberIds } from '@/lib/multirun/useMultiRuns';
import { useGlobalSessionsStore } from '@/stores/useGlobalSessionsStore';
import { useProjectsStore } from '@/stores/useProjectsStore';
import { GLOBAL_SESSION_TAB_SCOPE, useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useSessionUIStore } from '@/sync/session-ui-store';
import { useUIStore } from '@/stores/useUIStore';

// Keeps the session tab scope pointed at the workspace the user is in and makes
// sure the current session owns a tab. The unscoped strip used to do this on
// its own, but the tiled chat area hides that strip, so it has to run there too.
export const useSessionTabScope = (enabled: boolean): void => {
  const enterScope = useSessionTabsStore((state) => state.enterScope);
  const ensureTab = useSessionTabsStore((state) => state.ensureTab);
  const perWorkspace = useUIStore((state) => state.sessionTabsPerWorkspace);
  const sessionsLoaded = useGlobalSessionsStore((state) => state.hasLoaded);

  const currentSessionId = useSessionUIStore((state) => state.currentSessionId);
  const currentSessionDirectory = useSessionUIStore((state) => state.currentSessionDirectory);
  const draftOpen = useSessionUIStore((state) => state.newSessionDraft.open);
  const draftIsChat = useSessionUIStore((state) => state.newSessionDraft.target === 'chat');
  const draftDirectory = useSessionUIStore((state) => state.newSessionDraft.directoryOverride);
  const draftProjectId = useSessionUIStore((state) => state.newSessionDraft.selectedProjectId ?? null);
  const draftProjectPath = useProjectsStore((state) => {
    const projectId = draftProjectId ?? state.activeProjectId;
    return state.projects.find((project) => project.id === projectId)?.path ?? null;
  });
  const currentRunMemberIds = useMultiRunMemberIds(currentSessionId);

  React.useEffect(() => {
    if (!enabled) return;
    if (!perWorkspace) {
      enterScope(GLOBAL_SESSION_TAB_SCOPE, () => []);
    } else {
      if (!sessionsLoaded) return;
      const runtimeKey = getRuntimeKey();
      const chatDraft = !currentSessionId && draftOpen && draftIsChat;
      const directory = currentSessionId ? currentSessionDirectory : draftOpen && !draftIsChat ? draftDirectory ?? draftProjectPath : null;
      const scope = chatDraft ? sessionTabChatsScope(runtimeKey) : sessionTabScopeFor(runtimeKey, directory);
      if (!scope) return;
      enterScope(scope, () => sessionTabSeedFor(
        directory,
        useGlobalSessionsStore.getState().activeSessions,
        useProjectsStore.getState().projects.map((project) => project.path),
      ));
    }
    if (currentSessionId) ensureTab(currentSessionId, currentRunMemberIds);
  }, [currentRunMemberIds, currentSessionDirectory, currentSessionId, draftDirectory, draftIsChat, draftOpen, draftProjectPath, enabled, ensureTab, enterScope, perWorkspace, sessionsLoaded]);
};
