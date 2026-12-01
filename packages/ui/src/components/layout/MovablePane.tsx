import React from 'react';
import { createPortal } from 'react-dom';
import type { ContextZone } from '@/lib/workspace/zones';
import { useZoneHostsStore } from './zoneHosts';

type HostParent = HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void };

export const MovablePane: React.FC<{ zone: ContextZone; hostKey?: string; children: React.ReactNode }> = ({ zone, hostKey, children }) => {
  const [node] = React.useState(() => {
    const element = document.createElement('div');
    element.style.display = 'contents';
    return element;
  });
  const host = useZoneHostsStore((state) => (hostKey ? state.bodyByKey[hostKey] ?? state.body[zone] : state.body[zone]));

  React.useLayoutEffect(() => {
    const parent: HostParent | null = host ?? (hostKey
      ? useZoneHostsStore.getState().bodyByKey[hostKey] ?? useZoneHostsStore.getState().body[zone]
      : useZoneHostsStore.getState().body[zone]);
    if (!parent) {
      node.remove();
      return;
    }
    if (node.parentElement === parent) return;
    const focused = document.activeElement;
    if (parent.moveBefore && node.isConnected) {
      parent.moveBefore(node, null);
    } else {
      parent.append(node);
    }
    if (focused instanceof HTMLElement && node.contains(focused) && document.activeElement !== focused) {
      focused.focus({ preventScroll: true });
    }
  }, [host, hostKey, node, zone]);

  React.useLayoutEffect(() => () => node.remove(), [node]);

  return createPortal(children, node);
};
