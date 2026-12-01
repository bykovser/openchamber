import type { SplitAnchor } from './splitTree';
import type { TileDropTarget } from './tileDragContext';

export type Pointer = { x: number; y: number };

export const EDGE_FRACTION = 1 / 3;

export const targetInBody = (rect: DOMRect, point: Pointer): SplitAnchor | 'center' => {
  const x = (point.x - rect.left) / Math.max(1, rect.width);
  const y = (point.y - rect.top) / Math.max(1, rect.height);
  const edges: ReadonlyArray<{ anchor: SplitAnchor; distance: number }> = [
    { anchor: 'left', distance: x },
    { anchor: 'right', distance: 1 - x },
    { anchor: 'top', distance: y },
    { anchor: 'bottom', distance: 1 - y },
  ];
  const nearest = edges.reduce((best, edge) => (edge.distance < best.distance ? edge : best));
  return nearest.distance <= EDGE_FRACTION ? nearest.anchor : 'center';
};

export const dropTargetAt = (hostSelector: string, point: Pointer): TileDropTarget | null => {
  const host = document.querySelector<HTMLElement>(hostSelector);
  if (!host) return null;
  const bodies = host.querySelectorAll<HTMLElement>('[data-context-group-body]');
  for (const body of bodies) {
    const rect = body.getBoundingClientRect();
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    const groupId = body.dataset.contextGroupBody;
    if (!groupId) continue;
    return { groupId, target: targetInBody(rect, point) };
  }
  return null;
};

export const sameDropTarget = (a: TileDropTarget | null, b: TileDropTarget | null): boolean => (
  a === b || Boolean(a && b && a.groupId === b.groupId && a.target === b.target)
);
