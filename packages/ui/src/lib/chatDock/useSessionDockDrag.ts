import React from 'react';

import { applySessionDockDrop, useSessionDockStore, type SessionDockSession } from './sessionDockDrag';

const DRAG_THRESHOLD_PX = 8;
const TOUCH_HOLD_MS = 280;

type PendingDrag = {
  startX: number;
  startY: number;
  pointerId: number;
  pointerType: string;
  started: boolean;
  timer: number | null;
};

type PointerHandlers = { move: (event: PointerEvent) => void; up: () => void; cancel: () => void };

// Passive pointer tracking on top of the existing dnd-kit strips: a drag that
// stays inside the strip keeps reordering, one that leaves it docks into a chat
// pane. Nothing is preventDefault'ed, so clicks and native scrolling stay as is.
export const useSessionDockDrag = (
  session: SessionDockSession,
  options?: { enabled?: boolean },
): {
  onPointerDown: (event: React.PointerEvent) => void;
} => {
  const enabledRef = React.useRef(options?.enabled ?? true);
  enabledRef.current = options?.enabled ?? true;
  const sessionRef = React.useRef(session);
  sessionRef.current = session;
  const pending = React.useRef<PendingDrag | null>(null);
  const handlers = React.useRef<PointerHandlers | null>(null);

  const detach = React.useCallback(() => {
    const current = handlers.current;
    if (current) {
      window.removeEventListener('pointermove', current.move);
      window.removeEventListener('pointerup', current.up);
      window.removeEventListener('pointercancel', current.cancel);
      handlers.current = null;
    }
    const state = pending.current;
    if (state?.timer) window.clearTimeout(state.timer);
    pending.current = null;
    if (useSessionDockStore.getState().session) useSessionDockStore.getState().cancel();
  }, []);

  const attach = React.useCallback(() => {
    const move = (event: PointerEvent) => {
      const state = pending.current;
      if (!state || event.pointerId !== state.pointerId) return;
      const distance = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
      if (!state.started) {
        if (distance < DRAG_THRESHOLD_PX) return;
        state.started = true;
        useSessionDockStore.getState().begin(sessionRef.current);
      }
      useSessionDockStore.getState().track({ x: event.clientX, y: event.clientY });
    };

    const up = () => {
      const state = pending.current;
      const wasDragging = state?.started === true;
      const store = useSessionDockStore.getState();
      const session = store.session;
      const target = store.target;
      detach();
      if (!wasDragging || !session || !target) return;
      applySessionDockDrop(session, target);
    };

    const cancel = () => detach();

    handlers.current = { move, up, cancel };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  }, [detach]);

  const onPointerDown = React.useCallback((event: React.PointerEvent) => {
    if (!enabledRef.current) return;
    if (event.button !== 0) return;
    // Row action buttons and links keep their own gestures.
    if ((event.target as HTMLElement | null)?.closest('button, a, input, textarea, select')) return;
    if (pending.current) detach();
    pending.current = {
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      started: false,
      timer: null,
    };
    attach();
    // Touch: do not turn a vertical swipe into a dock drag.
    if (event.pointerType === 'touch') {
      const state = pending.current;
      state.timer = window.setTimeout(() => {
        if (pending.current === state) useSessionDockStore.getState().begin(sessionRef.current);
      }, TOUCH_HOLD_MS);
    }
  }, [attach, detach]);

  React.useEffect(() => detach, [detach]);

  return { onPointerDown };
};
