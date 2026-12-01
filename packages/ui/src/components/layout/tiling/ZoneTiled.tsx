import React from 'react';
import { Allotment } from 'allotment';

import type { ContextZone } from '@/lib/workspace/zones';
import type { ContextPanelTab } from '@/stores/ui/types';
import type { PanelLayout, TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { branchToDefaultSizes } from '@/lib/workspace/tiling/layoutToAllotment';
import { useUIStore } from '@/stores/useUIStore';
import { TileDragProvider } from './TileDragProvider';

const MIN_TILE_WIDTH = 80;
const MIN_TILE_HEIGHT = 80;

type ZoneTiledProps = {
  directoryKey: string;
  zone: ContextZone;
  layout: PanelLayout;
  tabsById: ReadonlyMap<string, ContextPanelTab>;
  renderLeaf: (group: TabGroupLeaf) => React.ReactNode;
};

export const ZoneTiled: React.FC<ZoneTiledProps> = ({ directoryKey, zone, layout, tabsById, renderLeaf }) => {
  const setContextZoneLayoutSizes = useUIStore((state) => state.setContextZoneLayoutSizes);

  const renderNode = React.useCallback((node: PanelLayout['root'], path: number[]): React.ReactNode => {
    if (node.kind === 'group') return renderLeaf(node);
    // Allotment reads `vertical` and `defaultSizes` only when it mounts, so a
    // pane that changes shape must remount. Keying by direction and child ids
    // does that for a split/collapse without remounting on every sash drag.
    const shape = node.children.map((child) => (child.kind === 'group' ? child.id : 'split')).join('.');
    return (
      <Allotment
        key={`split-${path.join('-') || 'root'}-${node.direction}-${shape}`}
        vertical={node.direction === 'vertical'}
        defaultSizes={branchToDefaultSizes(node.sizes)}
        onDragEnd={(sizes) => setContextZoneLayoutSizes(directoryKey, zone, path, sizes)}
      >
        {node.children.map((child, index) => (
          <Allotment.Pane
            key={child.kind === 'group' ? child.id : `split-${[...path, index].join('-')}`}
            minSize={node.direction === 'vertical' ? MIN_TILE_HEIGHT : MIN_TILE_WIDTH}
          >
            {renderNode(child, [...path, index])}
          </Allotment.Pane>
        ))}
      </Allotment>
    );
  }, [directoryKey, renderLeaf, setContextZoneLayoutSizes, zone]);

  return (
    <TileDragProvider directoryKey={directoryKey} zone={zone} tabsById={tabsById}>
      <div className="relative h-full min-h-0 w-full" data-context-tiled-zone={zone}>
        {renderNode(layout.root, [])}
      </div>
    </TileDragProvider>
  );
};
