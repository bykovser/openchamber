import { hasDesktopInvoke, invokeDesktop } from '@/lib/desktop';

type Target = {
  close?: () => void;
  open?: () => void;
  area: { current: Element | null };
  usedAt: number;
  priority: number;
};

const targets: Target[] = [];
let clock = 0;
let listening = false;
let lastPoint: { x: number; y: number } | null = null;

const report = (): void => {
  if (!hasDesktopInvoke()) return;
  void invokeDesktop('desktop_set_close_tab_target', { active: targets.some((target) => Boolean(target.close)) });
};

const placeOf = (element: Element): Element => element.closest('[data-context-zone]') ?? element;

const handleUse = (event: Event): void => {
  const node = event.target;
  if (!(node instanceof Node)) return;
  const hits: Array<{ target: Target; place: Element }> = [];
  for (const target of targets) {
    const area = target.area.current;
    const place = area ? placeOf(area) : null;
    if (place?.contains(node)) hits.push({ target, place });
  }
  for (const hit of hits) {
    const outer = hits.some((other) => other.place !== hit.place && hit.place.contains(other.place));
    if (!outer) {
      hit.target.usedAt = ++clock;
    }
  }
};

const handleMove = (event: PointerEvent): void => {
  lastPoint = { x: event.clientX, y: event.clientY };
};

const nodeAtCursor = (): Node | null => {
  if (!lastPoint || typeof document.elementFromPoint !== 'function') return null;
  const x = Math.min(Math.max(lastPoint.x, 0), Math.max(window.innerWidth - 1, 0));
  const y = Math.min(Math.max(lastPoint.y, 0), Math.max(window.innerHeight - 1, 0));
  return document.elementFromPoint(x, y);
};

const depthOf = (element: Element): number => {
  let depth = 0;
  let node: Element | null = element;
  while (node) {
    depth += 1;
    node = node.parentElement;
  }
  return depth;
};

// The area under the pointer wins over the one clicked last: the shortcut belongs
// to what the user is looking at, not to the last thing they clicked.
const targetUnderCursor = (pick: (target: Target) => boolean): Target | undefined => {
  const node = nodeAtCursor();
  if (!node) return undefined;
  let best: Target | undefined;
  let bestDepth = -1;
  for (const target of targets) {
    if (!pick(target)) continue;
    const area = target.area.current;
    const place = area ? placeOf(area) : null;
    // A whole-page target is a fallback, not an area the pointer can be in.
    if (!place || place === document.body || !place.contains(node)) continue;
    const depth = depthOf(place);
    if (depth > bestDepth) {
      best = target;
      bestDepth = depth;
    }
  }
  return best;
};

const latestFor = (pick: (target: Target) => boolean): Target | undefined => {
  let latest: Target | undefined;
  for (const target of targets) {
    if (!pick(target)) continue;
    if (!latest || target.priority > latest.priority) { latest = target; continue; }
    if (target.priority === latest.priority && target.usedAt > latest.usedAt) latest = target;
  }
  return latest;
};

const handleCloseTab = (): void => {
  const underCursor = targetUnderCursor((entry) => Boolean(entry.close));
  if (underCursor) {
    underCursor.close?.();
    return;
  }
  // The pointer is over an area that owns no tab to close (for example a file
  // panel with its editor open): do not reach for a tab in another area.
  if (targetUnderCursor(() => true)) return;
  latestFor((entry) => Boolean(entry.close))?.close?.();
};

const listen = (): void => {
  if (listening) return;
  window.addEventListener('openchamber:close-tab', handleCloseTab);
  window.addEventListener('pointerdown', handleUse, true);
  window.addEventListener('focus', handleUse, true);
  window.addEventListener('pointermove', handleMove, { capture: true, passive: true });
  listening = true;
};

const register = (target: Omit<Target, 'usedAt' | 'priority'>, priority: number): (() => void) => {
  listen();
  const entry: Target = { ...target, usedAt: ++clock, priority };
  targets.push(entry);
  report();
  return () => {
    const index = targets.indexOf(entry);
    if (index >= 0) targets.splice(index, 1);
    report();
  };
};

export const registerCloseTabTarget = (
  close: () => void,
  area: { current: Element | null },
  priority = 0,
): (() => void) => register({ close, area }, priority);

// An area can also own the new-tab shortcut: a context panel opens a browser
// tab, a chat pane opens a session draft inside itself.
export const registerNewTabTarget = (
  open: () => void,
  area: { current: Element | null },
  priority = 0,
): (() => void) => register({ open, area }, priority);

/** True when the pointer currently sits inside an area that owns the shortcut. */
export const openTabInActiveArea = (): boolean => {
  const target = targetUnderCursor((entry) => Boolean(entry.open));
  if (!target?.open) return false;
  target.open();
  return true;
};
