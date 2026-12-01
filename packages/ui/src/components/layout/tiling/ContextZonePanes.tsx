import React from 'react';

import type { SortableTabsStripItem } from '@/components/ui/sortable-tabs-strip';
import type { PanelLayout, TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import type { ContextZone } from '@/lib/workspace/zones';
import type { ContextPanelTab } from '@/stores/ui/types';
import { useUIStore } from '@/stores/useUIStore';
import { ZoneLeaf } from './ZoneLeaf';
import { ZoneTiled } from './ZoneTiled';

type ContextZonePanesProps = {
  directoryKey: string;
  zone: ContextZone;
  layout: PanelLayout;
  tabsById: ReadonlyMap<string, ContextPanelTab>;
  buildTabItemsFor: (list: ContextPanelTab[], activeID: string | null, open: boolean) => SortableTabsStripItem[];
  isInlineTab: (tab: ContextPanelTab | null) => boolean;
  zoneActions: React.ReactNode;
  closePaneLabel: string;
  renderInline: (tab: ContextPanelTab, headerSlot: HTMLElement | null) => React.ReactNode;
  tabContextMenu?: (args: {
    id: string;
    index: number;
    isActive: boolean;
    allIds: string[];
    close: () => void;
  }) => React.ReactNode;
  onClosePane: (groupId: string) => void;
};

export const ContextZonePanes: React.FC<ContextZonePanesProps> = ({
  directoryKey,
  zone,
  layout,
  tabsById,
  buildTabItemsFor,
  isInlineTab,
  zoneActions,
  closePaneLabel,
  renderInline,
  tabContextMenu,
  onClosePane,
}) => {
  const setActiveContextPanelTab = useUIStore((state) => state.setActiveContextPanelTab);
  const closeContextPanelTab = useUIStore((state) => state.closeContextPanelTab);
  const reorderContextPanelTabs = useUIStore((state) => state.reorderContextPanelTabs);
  const pinContextPanelTab = useUIStore((state) => state.pinContextPanelTab);
  const openNewContextBrowserTab = useUIStore((state) => state.openNewContextBrowserTab);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <ZoneTiled
        directoryKey={directoryKey}
        zone={zone}
        layout={layout}
        tabsById={tabsById}
        renderLeaf={(group: TabGroupLeaf) => {
          const leafTabs = group.tileIds
            .map((id) => tabsById.get(id))
            .filter((tab): tab is ContextPanelTab => Boolean(tab));
          const leafActiveTab = leafTabs.find((tab) => tab.id === group.activeTileId) ?? leafTabs[leafTabs.length - 1] ?? null;
          const items = buildTabItemsFor(leafTabs, leafActiveTab?.id ?? null, true);
          const focused = layout.focusedGroupId === group.id;
          return (
            <ZoneLeaf
              key={group.id}
              zone={zone}
              group={group}
              activeTab={leafActiveTab}
              items={items}
              isFocused={focused}
              inline={isInlineTab(leafActiveTab)}
              zoneActions={focused ? zoneActions : undefined}
              onNewTab={leafActiveTab ? () => {
                setActiveContextPanelTab(directoryKey, leafActiveTab.id);
                openNewContextBrowserTab(directoryKey);
              } : undefined}
              onClosePane={() => onClosePane(group.id)}
              closePaneLabel={closePaneLabel}
              onSelect={(tabID) => {
                if (directoryKey) setActiveContextPanelTab(directoryKey, tabID);
              }}
              onClose={(tabID) => {
                if (directoryKey) closeContextPanelTab(directoryKey, tabID);
              }}
              onReorder={(activeTabID, overTabID) => {
                if (directoryKey) reorderContextPanelTabs(directoryKey, activeTabID, overTabID);
              }}
              onDoubleClickTab={(tabID) => {
                if (directoryKey) pinContextPanelTab(directoryKey, tabID);
              }}
              onFocus={() => {
                if (directoryKey && leafActiveTab) setActiveContextPanelTab(directoryKey, leafActiveTab.id);
              }}
              renderInline={renderInline}
              tabContextMenu={tabContextMenu}
            />
          );
        }}
      />
    </div>
  );
};
