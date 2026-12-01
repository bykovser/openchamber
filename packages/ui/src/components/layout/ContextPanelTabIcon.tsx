import React from 'react';

import { FileTypeIcon } from '@/components/icons/FileTypeIcon';
import { DiffViewIcon } from '@/components/icons/DiffIcon';
import { Icon } from '@/components/icon/Icon';
import type { IconName } from '@/components/icon/icons';
import { REPOSITORY_KIND_ICONS, repositoryStateLook } from '@/components/references/referencePickerItems';
import { SessionActivityIndicator } from '@/components/session/SessionActivityIndicator';
import { trackerTargetOfUrl } from '@/components/sourceBoard/openTrackerItem';
import { useGuestSurfaces } from '@/hooks/useGuestSurfaces';
import { FALLBACK_GUEST_ICON } from '@/lib/guests/icon';
import { type RepositoryUrlMatcher, useRepositoryUrlMatcher } from '@/lib/source-control/repositoryUrlMatcher';
import { isPluginContextPanelMode } from '@/lib/surfaces/modes';
import { CONTEXT_SURFACES } from '@/lib/surfaces/registry';
import { repositoryThread, workItem } from '@/lib/trackedItems/fromLinks';
import { useTrackedItems } from '@/lib/trackedItems/interest';
import type { TrackedItem, TrackedItemState } from '@/lib/trackedItems/model';
import { type TrackerUrlMatcher, useTrackerUrlMatcher } from '@/lib/trackers/matchTrackerUrl';
import { trackerPresentation } from '@/lib/trackers/presentation';
import { trackerStateGlyph } from '@/lib/trackers/stateLook';
import type { ContextPanelMode } from '@/stores/useUIStore';
import { useTrackedRecords } from '@/stores/useTrackedItemsStore';
import { useSessionTurnActivity } from '@/sync/global-session-status';
import { GuestIcon } from './GuestRailIcon';
import { getSessionIDFromDedupeKey } from './contextPanelSessionTitles';

type TabIconProps = {
  tab: { mode: ContextPanelMode; targetPath: string | null; dedupeKey?: string };
  faviconByOrigin?: Record<string, string>;
  active?: boolean;
  visible?: boolean;
};

const ContextGuestIcon: React.FC<{ mode: ContextPanelMode }> = ({ mode }) => {
  const surfaces = useGuestSurfaces();
  const surface = surfaces.find((entry) => entry.mode === mode);
  return <GuestIcon icon={surface?.icon ?? FALLBACK_GUEST_ICON} iconSrc={surface?.iconSrc} className="h-3.5 w-3.5" />;
};

const ChatTabIcon: React.FC<{ sessionId: string }> = ({ sessionId }) => {
  const activity = useSessionTurnActivity(sessionId);
  return activity
    ? <SessionActivityIndicator state={activity} className="h-3.5 w-3.5" />
    : <Icon name="chat-4" className="h-3.5 w-3.5" />;
};

const NO_TRACKED: TrackedItem[] = [];

const trackedItemOfLink = (url: string, urls: RepositoryUrlMatcher, trackerUrls: TrackerUrlMatcher): TrackedItem | null => {
  const tracker = trackerUrls(url);
  if (tracker) return workItem(tracker.provider, tracker.identifier);
  const thread = urls.match(url);
  return thread ? repositoryThread(thread.kind, thread) : null;
};

const trackedStateLook = (record: TrackedItemState | null): { icon: IconName; color: string } | null => {
  switch (record?.type) {
    case 'pull':
      return record.state ? repositoryStateLook({ kind: 'pull', state: record.state.state, draft: record.state.draft }, record.state) : null;
    case 'issue':
      return record.state ? repositoryStateLook({ kind: 'issue', state: record.state.state }, null) : null;
    case 'discussion':
      return record.state ? repositoryStateLook({ kind: 'discussion', state: record.state.state, answered: record.state.answered }, null) : null;
    case 'work-item':
      return record.state ? trackerStateGlyph(record.state.state.category) : null;
    default:
      return null;
  }
};

const TrackerTabIcon: React.FC<{ url: string | null; active: boolean; visible: boolean }> = ({ url, active, visible }) => {
  const urls = useRepositoryUrlMatcher();
  const trackerUrls = useTrackerUrlMatcher();
  const tracked = React.useMemo(() => (url ? trackedItemOfLink(url, urls, trackerUrls) : null), [trackerUrls, url, urls]);
  const followed = React.useMemo(() => (tracked ? [tracked] : []), [tracked]);
  useTrackedItems(visible ? followed : NO_TRACKED);
  const look = trackedStateLook(useTrackedRecords(followed)[0] ?? null);
  const target = url ? trackerTargetOfUrl(url, urls, trackerUrls) : null;
  if (target && look) {
    return <Icon name={look.icon} className="h-3.5 w-3.5" style={active ? undefined : { color: look.color }} />;
  }
  const name: IconName = !target ? 'git-branch'
    : target.source === 'tracker' ? trackerPresentation(target.provider).icon
      : REPOSITORY_KIND_ICONS[target.kind];
  return <Icon name={name} className="h-3.5 w-3.5" />;
};

const browserFaviconFor = (url: string, faviconByOrigin: Record<string, string>): string => {
  try {
    return faviconByOrigin[new URL(url).origin] ?? '';
  } catch {
    return '';
  }
};

export const TabIcon = ({ tab, faviconByOrigin = {}, active = true, visible = true }: TabIconProps): React.ReactNode => {
  if (tab.mode === 'file') {
    return tab.targetPath
      ? <FileTypeIcon filePath={tab.targetPath} className="h-3.5 w-3.5" />
      : undefined;
  }

  if (tab.mode === 'diff') {
    return <DiffViewIcon className="h-3.5 w-3.5" />;
  }

  if (tab.mode === 'pr') {
    return <TrackerTabIcon url={tab.targetPath} active={active} visible={visible} />;
  }

  if (tab.mode === 'notes') {
    return <Icon name="sticky-note" className="h-3.5 w-3.5" />;
  }

  if (tab.mode === 'chat') {
    const sessionId = getSessionIDFromDedupeKey(tab.dedupeKey);
    return sessionId
      ? <ChatTabIcon sessionId={sessionId} />
      : <Icon name="chat-4" className="h-3.5 w-3.5" />;
  }

  if (isPluginContextPanelMode(tab.mode)) {
    return <ContextGuestIcon mode={tab.mode} />;
  }

  if (tab.mode === 'browser') {
    const icon = browserFaviconFor(tab.targetPath ?? '', faviconByOrigin);
    return icon
      ? <img src={icon} alt="" aria-hidden="true" className="h-3.5 w-3.5 rounded-[3px] object-contain" />
      : <Icon name="global" className="h-3.5 w-3.5" />;
  }

  const surface = CONTEXT_SURFACES.find((entry) => entry.mode === tab.mode);
  return surface ? <Icon name={surface.icon} className="h-3.5 w-3.5" /> : undefined;
};
