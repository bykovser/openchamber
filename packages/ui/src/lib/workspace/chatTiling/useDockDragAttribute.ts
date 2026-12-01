import React from 'react';

export const useDockDragAttribute = (dragging: boolean): void => {
  React.useEffect(() => {
    if (!dragging) return;
    const root = document.documentElement;
    root.dataset.tileDragging = 'true';
    return () => {
      delete root.dataset.tileDragging;
    };
  }, [dragging]);
};
