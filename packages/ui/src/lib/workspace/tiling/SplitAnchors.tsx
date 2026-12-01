import React from 'react';

import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { SplitAnchor } from './splitTree';

type AnchorConfig = { anchor: SplitAnchor; zoneClassName: string; icon: IconName };

const ANCHOR_CONFIG: readonly AnchorConfig[] = [
  { anchor: 'left', zoneClassName: 'inset-y-0 start-0 w-[33.4%]', icon: 'arrow-left' },
  { anchor: 'right', zoneClassName: 'inset-y-0 end-0 w-[33.4%]', icon: 'arrow-right' },
  { anchor: 'top', zoneClassName: 'inset-x-0 top-0 h-[33.4%]', icon: 'arrow-up' },
  { anchor: 'bottom', zoneClassName: 'inset-x-0 bottom-0 h-[33.4%]', icon: 'arrow-down' },
];

const AnchorZone: React.FC<{
  anchor: SplitAnchor;
  label: string;
  zoneClassName: string;
  icon: IconName;
  active: boolean;
}> = ({ anchor, label, zoneClassName, icon, active }) => (
  <div
    role="presentation"
    aria-label={label}
    title={label}
    data-drop-anchor={anchor}
    data-drop-active={active ? 'true' : undefined}
    className={cn(
      'pointer-events-none absolute flex flex-col items-center justify-center gap-1 transition-colors duration-100',
      zoneClassName,
      active
        ? 'bg-[color-mix(in_srgb,var(--interactive-selection)_35%,transparent)] ring-2 ring-inset ring-[var(--primary-base)]'
        : 'bg-transparent',
    )}
  >
    <Icon
      name={icon}
      className={cn(
        'h-6 w-6 transition-opacity duration-100',
        active ? 'text-[var(--primary-base)] opacity-100' : 'opacity-0',
      )}
    />
    <span className={cn(
      'max-w-full truncate px-1 text-[11px] text-[var(--primary-base)] transition-opacity duration-100',
      active ? 'opacity-100' : 'opacity-0',
    )}>
      {label}
    </span>
  </div>
);

const CenterTarget: React.FC<{ active: boolean }> = ({ active }) => {
  const { t } = useI18n();
  const label = t('tiling.centerTarget');
  return (
    <div
      aria-label={label}
      data-drop-anchor="center"
      data-drop-active={active ? 'true' : undefined}
      className={cn(
        'pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-[33.4%] w-[33.4%] min-h-16 min-w-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed transition-colors duration-100',
        active
          ? 'border-[var(--primary-base)] bg-[color-mix(in_srgb,var(--interactive-selection)_35%,var(--background))] text-foreground ring-2 ring-[var(--primary-base)]/30'
          : 'border-[var(--border)] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] text-muted-foreground shadow-sm backdrop-blur-[2px]',
      )}
    >
      <Icon name="add" className="h-5 w-5" />
      <span className="text-[11px]">{label}</span>
    </div>
  );
};

// Edge targets peel the dragged tile into a new split beside the pane; the
// center target merges it in as another tab. Which one is live comes from the
// pointer, computed once in TileDragProvider, so nothing here competes for
// hover and the highlight cannot oscillate.
export const SplitAnchors: React.FC<{ active: SplitAnchor | 'center' | null }> = ({ active }) => {
  const { t, direction } = useI18n();
  const isRtl = direction === 'rtl';
  const labels: Record<SplitAnchor, string> = {
    left: t('tiling.splitAnchor.left'),
    right: t('tiling.splitAnchor.right'),
    top: t('tiling.splitAnchor.top'),
    bottom: t('tiling.splitAnchor.bottom'),
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30" aria-hidden={active === null}>
      {ANCHOR_CONFIG.map(({ anchor, zoneClassName }) => {
        // The zones sit on logical start/end edges, but the label and arrow must
        // name the side the user actually sees, which flips under RTL.
        const visual = isRtl && (anchor === 'left' || anchor === 'right')
          ? (anchor === 'left' ? 'right' : 'left')
          : anchor;
        const icon: IconName = visual === 'left' ? 'arrow-left'
          : visual === 'right' ? 'arrow-right'
            : visual === 'top' ? 'arrow-up' : 'arrow-down';
        return (
          <AnchorZone
            key={anchor}
            anchor={anchor}
            label={labels[visual]}
            zoneClassName={zoneClassName}
            icon={icon}
            active={active === anchor}
          />
        );
      })}
      <CenterTarget active={active === 'center'} />
    </div>
  );
};
