import React from 'react';

import type { ContextZone } from '@/lib/workspace/zones';
import type { ContextPanelTab } from '@/stores/ui/types';
import type { PanelLayout, TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { useUIStore } from '@/stores/useUIStore';
import { TileDragProvider } from './TileDragProvider';
import { TiledPanes } from './TiledPanes';

type ZoneTiledProps = {
  directoryKey: string;
  zone: ContextZone;
  layout: PanelLayout;
  tabsById: ReadonlyMap<string, ContextPanelTab>;
  renderLeaf: (group: TabGroupLeaf) => React.ReactNode;
};

export const ZoneTiled: React.FC<ZoneTiledProps> = ({ directoryKey, zone, layout, tabsById, renderLeaf }) => {
  const setContextZoneLayoutSizes = useUIStore((state) => state.setContextZoneLayoutSizes);

  return (
    <TileDragProvider directoryKey={directoryKey} zone={zone} tabsById={tabsById}>
      <div className="relative h-full min-h-0 w-full" data-context-tiled-zone={zone}>
        <TiledPanes
          layout={layout}
          onResize={(path, sizes) => setContextZoneLayoutSizes(directoryKey, zone, path, sizes)}
          renderLeaf={renderLeaf}
        />
      </div>
    </TileDragProvider>
  );
};
