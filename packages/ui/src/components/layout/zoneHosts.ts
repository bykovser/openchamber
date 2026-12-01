import { create } from 'zustand';
import type { ContextZone } from '@/lib/workspace/zones';

type ZoneElements = { left: HTMLElement | null; right: HTMLElement | null; bottom: HTMLElement | null };
type HostElements = Record<string, HTMLElement | null>;

type ZoneHostsState = {
  body: ZoneElements;
  headerSlot: ZoneElements;
  bodyByKey: HostElements;
  headerSlotByKey: HostElements;
};

const EMPTY = { left: null, right: null, bottom: null } satisfies ZoneElements;

export const zoneHostKey = (zone: ContextZone, groupID: string): string => `${zone}:${groupID}`;

export const useZoneHostsStore = create<ZoneHostsState>(() => ({
  body: EMPTY,
  headerSlot: EMPTY,
  bodyByKey: {},
  headerSlotByKey: {},
}));

const setElement = (key: 'body' | 'headerSlot', zone: ContextZone, element: HTMLElement | null): void => {
  const current = useZoneHostsStore.getState()[key];
  if (current[zone] === element) return;
  useZoneHostsStore.setState({ [key]: { ...current, [zone]: element } });
};

const setElementByKey = (key: 'bodyByKey' | 'headerSlotByKey', hostKey: string, element: HTMLElement | null): void => {
  const current = useZoneHostsStore.getState()[key];
  if (current[hostKey] === element) return;
  const next = { ...current };
  if (element) next[hostKey] = element;
  else delete next[hostKey];
  useZoneHostsStore.setState({ [key]: next });
};

export const setZoneBody = (zone: ContextZone, element: HTMLElement | null): void => setElement('body', zone, element);
export const setZoneHeaderSlot = (zone: ContextZone, element: HTMLElement | null): void => setElement('headerSlot', zone, element);
export const setZoneBodyByKey = (hostKey: string, element: HTMLElement | null): void => setElementByKey('bodyByKey', hostKey, element);
export const setZoneHeaderSlotByKey = (hostKey: string, element: HTMLElement | null): void => setElementByKey('headerSlotByKey', hostKey, element);
