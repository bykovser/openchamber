import { hasDesktopInvoke, invokeDesktop } from '@/lib/desktop';

type Target = {
  close?: () => void;
  open?: () => void;
  area: { current: Element | null };
  usedAt: number;
  used: boolean;
  priority: number;
};

const targets: Target[] = [];
let clock = 0;
let listening = false;
let lastNode: Node | null = null;

const report = (): void => {
  if (!hasDesktopInvoke()) return;
  void invokeDesktop('desktop_set_close_tab_target', { active: targets.some((target) => Boolean(target.close)) });
};

const placeOf = (element: Element): Element => element.closest('[data-context-zone]') ?? element;

const handleUse = (event: Event): void => {
  const node = event.target;
  if (!(node instanceof Node)) return;
  const hits: Array<{ target: Target; place: Element }> = [];
  lastNode = node;
  for (const target of targets) {
    const area = target.area.current;
    const place = area ? placeOf(area) : null;
    if (place?.contains(node)) hits.push({ target, place });
  }
  for (const hit of hits) {
    const outer = hits.some((other) => other.place !== hit.place && hit.place.contains(other.place));
    if (!outer) {
      hit.target.usedAt = ++clock;
      hit.target.used = true;
    }
  }
};

const latestFor = (pick: (target: Target) => boolean, requireUsed = false): Target | undefined => {
  let latest: Target | undefined;
  for (const target of targets) {
    if (!pick(target) || (requireUsed && !target.used)) continue;
    if (!latest || target.priority > latest.priority) { latest = target; continue; }
    if (target.priority === latest.priority && target.usedAt > latest.usedAt) latest = target;
  }
  return latest;
};

const handleCloseTab = (): void => {
  latestFor((target) => Boolean(target.close))?.close?.();
};

const listen = (): void => {
  if (listening) return;
  window.addEventListener('openchamber:close-tab', handleCloseTab);
  window.addEventListener('pointerdown', handleUse, true);
  window.addEventListener('focus', handleUse, true);
  listening = true;
};

const register = (target: Omit<Target, 'usedAt' | 'used' | 'priority'>, priority: number): (() => void) => {
  listen();
  const entry: Target = { ...target, usedAt: ++clock, used: false, priority };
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

// The area the pointer last used decides where a keyboard action lands: the
// chat, a tiled chat pane or a context panel.
export const registerNewTabTarget = (
  open: () => void,
  area: { current: Element | null },
  priority = 0,
): (() => void) => register({ open, area }, priority);

/** Runs the new-tab action of the area the pointer last used, if it has one. */
export const openTabInActiveArea = (): boolean => {
  const target = latestFor((entry) => Boolean(entry.open), true);
  if (!target?.open) return false;
  const area = target.area.current;
  const place = area ? placeOf(area) : null;
  // The pointer must still be in that area; a later click in the chat wins.
  if (!place || !lastNode || !place.contains(lastNode)) return false;
  target.open();
  return true;
};
