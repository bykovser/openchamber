import React from 'react';

import { registerCloseTabTarget, registerNewTabTarget } from '@/lib/closeTabTarget';

export const useContextZoneShortcuts = (
  directoryKey: string,
  isOpen: boolean,
  closableTabId: string | null,
  closeTab: (directory: string, tabID: string) => void,
  openNewTab: (directory: string) => void,
  area: React.RefObject<HTMLElement | null>,
): void => {
  React.useEffect(() => {
    if (!directoryKey || !closableTabId) return;
    return registerCloseTabTarget(() => closeTab(directoryKey, closableTabId), area);
  }, [area, closeTab, closableTabId, directoryKey]);

  React.useEffect(() => {
    if (!directoryKey || !isOpen) return;
    return registerNewTabTarget(() => openNewTab(directoryKey), area);
  }, [area, directoryKey, isOpen, openNewTab]);
};
