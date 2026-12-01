import React from 'react';

import type { ContextZone } from '@/lib/workspace/zones';
import type { ContextPanelTab } from '@/stores/ui/types';
import { useUIStore } from '@/stores/useUIStore';
import { canSplitTile } from '@/lib/workspace/tiling/splittable';
import { PaneDragProvider } from '@/lib/workspace/tiling/PaneDragProvider';

type TileDragProviderProps = {
  directoryKey: string;
  zone: ContextZone;
  tabsById: ReadonlyMap<string, ContextPanelTab>;
  children: React.ReactNode;
};

// Workspace-zone binding of the shared pane drag layer.
export const TileDragProvider: React.FC<TileDragProviderProps> = ({ directoryKey, zone, tabsById, children }) => {
  const splitContextZoneTab = useUIStore((state) => state.splitContextZoneTab);
  const moveContextZoneTab = useUIStore((state) => state.moveContextZoneTab);
  const reorderContextPanelTabs = useUIStore((state) => state.reorderContextPanelTabs);

  const modeOfTile = React.useCallback(
    (tileId: string) => tabsById.get(tileId)?.mode ?? null,
    [tabsById],
  );
  const canSplit = React.useCallback(
    (tileId: string) => {
      const mode = tabsById.get(tileId)?.mode;
      return mode ? canSplitTile(mode) : false;
    },
    [tabsById],
  );

  return (
    <PaneDragProvider
      hostSelector={`[data-context-zone="${zone}"]`}
      modeOfTile={modeOfTile}
      canSplit={canSplit}
      onSplit={(groupId, tileId, anchor) => splitContextZoneTab(directoryKey, zone, groupId, tileId, anchor)}
      onMove={(tileId, groupId, index) => moveContextZoneTab(directoryKey, zone, tileId, groupId, index)}
      onReorder={(tileId, overTileId) => reorderContextPanelTabs(directoryKey, tileId, overTileId)}
    >
      {children}
    </PaneDragProvider>
  );
};
