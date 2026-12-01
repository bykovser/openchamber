import React from 'react';

import { registerNewTabTarget } from '@/lib/closeTabTarget';

export const useAreaNewTabTarget = (
  open: (() => void) | undefined,
  area: React.RefObject<HTMLElement | null>,
): void => {
  React.useEffect(() => {
    if (!open) return;
    return registerNewTabTarget(open, area);
  }, [area, open]);
};
