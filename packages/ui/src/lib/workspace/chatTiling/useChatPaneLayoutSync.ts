import React from 'react';

import type { PanelLayout } from '../tiling/splitTree';

export const useChatPaneLayoutSync = (
  layout: PanelLayout | null,
  stored: PanelLayout | null,
  commit: (layout: PanelLayout | null) => void,
): void => {
  React.useEffect(() => {
    if (layout === stored) return;
    commit(layout);
  }, [commit, layout, stored]);
};
