import React from 'react';
import { useDroppable } from '@dnd-kit/core';

import { SortableTabsStrip, type SortableTabsStripItem } from '@/components/ui/sortable-tabs-strip';
import { Icon } from '@/components/icon/Icon';
import type { ContextPanelTab } from '@/stores/ui/types';
import type { ContextZone } from '@/lib/workspace/zones';
import { isSoleTileSourceRegion } from '@/lib/workspace/tiling/tileGroupIds';
import type { TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { SplitAnchors } from '@/lib/workspace/tiling/SplitAnchors';
import { setZoneBodyByKey, setZoneHeaderSlotByKey, zoneHostKey } from '../zoneHosts';
import { useTileDragState } from '@/lib/workspace/tiling/tileDragContext';
import { useAreaNewTabTarget } from '@/hooks/useAreaNewTabTarget';

type ZoneLeafProps = {
  zone: ContextZone;
  group: TabGroupLeaf;
  activeTab: ContextPanelTab | null;
  items: SortableTabsStripItem[];
  isFocused: boolean;
  inline: boolean;
  zoneActions?: React.ReactNode;
  onNewTab?: () => void;
  onClosePane?: () => void;
  closePaneLabel?: string;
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
  onNewTab,
  onClosePane,
  closePaneLabel,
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
  const leafRef = React.useRef<HTMLDivElement | null>(null);
  useAreaNewTabTarget(onNewTab, leafRef);
  const { activeTileId, canSplitActive, dropTarget } = useTileDragState();
  const dropHere = dropTarget?.groupId === group.id ? dropTarget.target : null;
  const showSplitAnchors = activeTileId !== null
    && canSplitActive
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
      ref={leafRef}
      data-context-tile-wrapper={group.id}
      data-context-group={group.id}
      data-region-focused={isFocused ? 'true' : undefined}
      role="group"
      className="relative h-full min-h-0 p-1"
    >
      <div
        data-pane-card=""
        className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg oc-panel-edge bg-background"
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
                scrollWithWheel={activeTab?.mode === 'file'}
                variant="default"
                tabContextMenu={tabContextMenu}
              />
            </div>
            {zoneActions ? <div className="flex h-10 shrink-0 items-center gap-1 self-start px-1.5">{zoneActions}</div> : null}
            {onClosePane ? (
              <div className="flex h-10 shrink-0 items-center self-start px-1">
                <button
                  type="button"
                  aria-label={closePaneLabel}
                  onClick={onClosePane}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-interactive-hover hover:text-foreground"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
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
          {showSplitAnchors ? <SplitAnchors active={dropHere} /> : null}
        </div>
      </div>
    </div>
  );
};
