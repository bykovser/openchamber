import { create } from 'zustand';

import { targetInBody, type Pointer } from '@/lib/workspace/tiling/paneDrop';
import type { SplitAnchor } from '@/lib/workspace/tiling/splitTree';
import { useSessionTabsStore } from '@/stores/useSessionTabsStore';
import { useUIStore } from '@/stores/useUIStore';
import { useSessionUIStore } from '@/sync/session-ui-store';

export type SessionDockSession = { id: string; directory: string | null; title: string };
export type SessionDockTarget = { groupId: string; anchor: SplitAnchor | 'center' | 'strip' };

type SessionDockState = {
  session: SessionDockSession | null;
  target: SessionDockTarget | null;
  begin: (session: SessionDockSession) => void;
  track: (point: Pointer) => void;
  cancel: () => void;
};

// A session tab or sidebar row dragged out of its strip: the destination is the
// chat pane host, not a sortable list, so dnd-kit cannot see it. This layer only
// answers "where would it land" and applies the pane action on release.
export const useSessionDockStore = create<SessionDockState>((set, get) => ({
  session: null,
  target: null,
  begin: (session) => set({ session, target: null }),
  track: (point) => {
    const next = dockTargetAt(point);
    const current = get().target;
    if (current?.groupId === next?.groupId && current?.anchor === next?.anchor) return;
    set({ target: next });
  },
  cancel: () => set({ session: null, target: null }),
}));

const paneBodyTarget = (body: HTMLElement, point: Pointer): SessionDockTarget | null => {
  const rect = body.getBoundingClientRect();
  if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) return null;
  const groupId = body.dataset.contextGroupBody;
  return groupId ? { groupId, anchor: targetInBody(rect, point) } : null;
};

const stripTarget = (pane: HTMLElement, point: Pointer): SessionDockTarget | null => {
  const rect = pane.getBoundingClientRect();
  if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) return null;
  const groupId = pane.dataset.chatPane;
  return groupId ? { groupId, anchor: 'strip' } : null;
};

export const dockTargetAt = (point: Pointer): SessionDockTarget | null => {
  const host = document.querySelector<HTMLElement>('[data-chat-panes]');
  if (!host) return null;

  const panes = host.querySelectorAll<HTMLElement>('[data-chat-pane]');
  if (panes.length === 0) {
    const body = host.querySelector<HTMLElement>('[data-context-group-body]');
    return body ? paneBodyTarget(body, point) : null;
  }
  for (const pane of panes) {
    const body = pane.querySelector<HTMLElement>('[data-context-group-body]');
    const inBody = body ? paneBodyTarget(body, point) : null;
    if (inBody) return inBody;
    const onStrip = stripTarget(pane, point);
    if (onStrip) return onStrip;
  }
  return null;
};

// Applies a dropped row/tab: make sure the session is a chat tab, then open it
// in the target pane or split that pane.
export const applySessionDockDrop = (session: SessionDockSession, target: SessionDockTarget): void => {
  const tabs = useSessionTabsStore.getState();
  if (!tabs.tabIds.includes(session.id)) {
    // Pin first: a plain ensureTab would replace the current preview tab and
    // could empty the very pane the session is being dropped into.
    tabs.pinTab(session.id);
    useSessionTabsStore.getState().ensureTab(session.id);
  }
  useSessionUIStore.getState().setCurrentSession(session.id, session.directory);

  const ui = useUIStore.getState();
  if (target.anchor === 'strip' || target.anchor === 'center') {
    ui.moveChatTabToPane(session.id, target.groupId);
    return;
  }
  ui.splitChatPane(target.groupId, session.id, target.anchor);
};
