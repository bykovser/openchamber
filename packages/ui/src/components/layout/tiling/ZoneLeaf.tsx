import React from 'react';
import { useDroppable } from '@dnd-kit/core';

import { SortableTabsStrip, type SortableTabsStripItem } from '@/components/ui/sortable-tabs-strip';
import type { ContextPanelTab } from '@/stores/ui/types';
import type { ContextZone } from '@/lib/workspace/zones';
import { cn } from '@/lib/utils';
import { isSoleTileSourceRegion } from '@/lib/workspace/tiling/tileGroupIds';
import { canSplitTile } from '@/lib/workspace/tiling/splittable';
import type { TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { SplitAnchors } from '@/lib/workspace/tiling/SplitAnchors';
import { setZoneBodyByKey, setZoneHeaderSlotByKey, zoneHostKey } from '../zoneHosts';
import { useTileDragState } from '@/lib/workspace/tiling/tileDragContext';

type ZoneLeafProps = {
  zone: ContextZone;
  group: TabGroupLeaf;
  activeTab: ContextPanelTab | null;
  items: SortableTabsStripItem[];
  isFocused: boolean;
  inline: boolean;
  zoneActions?: React.ReactNode;
  onSelect: (tabID: string) => void;
  onClose: (tabID: string) => void;
  onReorder: (activeTabID: string, overTabID: string) => void;
  onDoubleClickTab: (tabID: string) => void;
  onFocus: () => void;
  renderInline: (tab: ContextPanelTab, headerSlot: HTMLElement | null) => React.ReactNode;
  tabContextMenu?: (args: {
    id: string;
    index: number;
    isActive: boolean;
    allIds: string[];
    close: () => void;
  }) => React.ReactNode;
};

export const ZoneLeaf: React.FC<ZoneLeafProps> = ({
  zone,
  group,
  activeTab,
  items,
  isFocused,
  inline,
  zoneActions,
  onSelect,
  onClose,
  onReorder,
  onDoubleClickTab,
  onFocus,
  renderInline,
  tabContextMenu,
}) => {
  const hostKey = zoneHostKey(zone, group.id);
  const [headerSlot, setHeaderSlot] = React.useState<HTMLElement | null>(null);
  const { activeTileId, activeTileMode, dropTarget } = useTileDragState();
  const dropHere = dropTarget?.groupId === group.id ? dropTarget.target : null;
  const showSplitAnchors = activeTileId !== null
    && activeTileMode !== null
    && canSplitTile(activeTileMode)
    && !isSoleTileSourceRegion(group.tileIds, activeTileId);
  const { setNodeRef: setStripDropRef } = useDroppable({
    id: `strip:${group.id}`,
    data: { type: 'strip', groupId: group.id },
  });


  const registerBody = React.useCallback((element: HTMLDivElement | null) => {
    setZoneBodyByKey(hostKey, element);
  }, [hostKey]);

  const registerHeaderSlot = React.useCallback((element: HTMLDivElement | null) => {
    setHeaderSlot(element);
    setZoneHeaderSlotByKey(hostKey, element);
  }, [hostKey]);

  return (
    <div
      data-context-tile-wrapper={group.id}
      data-context-group={group.id}
      data-region-focused={isFocused ? 'true' : undefined}
      role="group"
      className={cn(
        'relative flex h-full min-h-0 flex-col bg-background',
        isFocused && 'ring-1 ring-inset ring-[var(--primary-base)]/40',
      )}
    >
      <header className="flex shrink-0 flex-col border-b border-border">
        <div ref={setStripDropRef} className="flex h-10 min-w-0 items-stretch">
          <div className="flex min-w-0 flex-1 items-stretch">
            <SortableTabsStrip
              items={items}
              activeId={activeTab?.id ?? null}
              onSelect={onSelect}
              onClose={onClose}
              onReorder={onReorder}
              dndMode="shared"
              groupId={group.id}
              onDoubleClickTab={onDoubleClickTab}
              layoutMode={items.length === 1 ? 'fit' : 'scrollable'}
              variant="default"
              tabContextMenu={tabContextMenu}
            />
          </div>
          {zoneActions ? <div className="flex h-10 shrink-0 items-center gap-1 self-start px-1.5">{zoneActions}</div> : null}
        </div>
        <div ref={registerHeaderSlot} className="flex min-w-0 items-stretch empty:hidden" />
      </header>
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        data-context-group-body={group.id}
        onPointerDownCapture={onFocus}
      >
        {inline && activeTab
          ? renderInline(activeTab, headerSlot)
          : <div ref={registerBody} className="absolute inset-0" />}
        {/* Anchors live inside the body: over the header they fought the tab
            strip for hover and the drop highlight flickered. */}
        {showSplitAnchors ? <SplitAnchors active={dropHere} /> : null}
      </div>
    </div>
  );
};
