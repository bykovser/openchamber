import React from 'react';
import { Allotment } from 'allotment';

import type { PanelLayout, SplitNode, TabGroupLeaf } from '@/lib/workspace/tiling/splitTree';
import { branchToDefaultSizes } from '@/lib/workspace/tiling/layoutToAllotment';

const MIN_TILE_WIDTH = 80;
const MIN_TILE_HEIGHT = 80;

type TiledPanesProps = {
  layout: PanelLayout;
  onResize: (path: number[], sizes: number[]) => void;
  renderLeaf: (group: TabGroupLeaf) => React.ReactNode;
};

// Shared allotment renderer for every pane host (workspace zones, chat area).
// Allotment reads `vertical` and `defaultSizes` only when it mounts, so a pane
// that changes shape must remount. Keying by direction and child ids does that
// for a split/collapse without remounting on every sash drag.
export const TiledPanes: React.FC<TiledPanesProps> = ({ layout, onResize, renderLeaf }) => {
  const renderNode = React.useCallback((node: SplitNode, path: number[]): React.ReactNode => {
    if (node.kind === 'group') return renderLeaf(node);
    const shape = node.children.map((child) => (child.kind === 'group' ? child.id : 'split')).join('.');
    return (
      <Allotment
        key={`split-${path.join('-') || 'root'}-${node.direction}-${shape}`}
        vertical={node.direction === 'vertical'}
        defaultSizes={branchToDefaultSizes(node.sizes)}
        onDragEnd={(sizes) => onResize(path, sizes)}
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
  }, [onResize, renderLeaf]);

  const cssVars = {
    '--separator-border': 'transparent',
    '--focus-border': 'var(--primary-base)',
    '--sash-hover-size': '2px',
  } as React.CSSProperties;

  return (
    <div className="relative h-full min-h-0 w-full" style={cssVars}>{renderNode(layout.root, [])}</div>
  );
};
