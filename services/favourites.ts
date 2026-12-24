import { useSyncExternalStore } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch } from '../utils/authToken';
import { needsAccount } from './guest';
import { currentOwner } from './listeningStore';

/**
 * The messages each person marked with a heart.
 *
 * Like the listening record, a heart is saved on this device first, so it works
 * offline, and then on the person's Rooted account, so their other devices show
 * it too. Everyone who signs in on a shared device has their own hearts.
 */

interface Heart {
  on: boolean;
  /** When this last changed (ms). */
  at: number;
  /** Rooted doesn't have this change yet. */
  pending?: boolean;
}

type Hearts = Record<number, Heart>;

const API = getApiBaseUrl();
const KEY_PREFIX = 'gethsemane_favourites:';
const GUEST = 'guest';

let owner: string | null = null;
let hearts: Hearts = {};
const subscribers = new Set<() => void>();

const read = (name: string): Hearts => {
  try {
    return JSON.parse(localStorage.getItem(KEY_PREFIX + name) || '{}');
  } catch {
    return {};
  }
};

const update = (next: Hearts): void => {
  hearts = next;
  try {
    localStorage.setItem(KEY_PREFIX + owner, JSON.stringify(hearts));
  } catch {
    // Storage is full or blocked: the hearts last until the page closes.
  }
  subscribers.forEach((notify) => notify());
};

/** The hearts of whoever is signed in now. */
const current = (): Hearts => {
  const now = currentOwner();
  if (now !== owner) {
    owner = now;
    hearts = read(owner);
  }
  return hearts;
};

/** Sends one change. Returns false when Rooted couldn't take it now. */
const send = async (sermonId: number, heart: Heart): Promise<boolean> => {
  const sender = currentOwner();
  const response = await authorizedFetch(`${API}/sermons/${sermonId}/favorite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: Number(sender), is_favorite: heart.on, changed_at: new Date(heart.at).toISOString() }),
  });
  if (currentOwner() !== sender) return false;
  const now = current();
  // It changed again while this was on its way: the newer change goes next.
  if (now[sermonId]?.at !== heart.at) return true;
  if (response.status === 404 && /No query results/.test((await response.json().catch(() => ({}))).message)) {
    // The message has left the library.
    const rest = { ...current() };
    delete rest[sermonId];
    update(rest);
    return true;
  }
  if (!response.ok) return false;
  // Another device may have changed it later than this one did.
  const { is_favorite: on, changed_at: at } = await response.json();
  if (currentOwner() === sender && current()[sermonId]?.at === heart.at) update({ ...current(), [sermonId]: { on, at: Date.parse(at) || heart.at } });
  return true;
};

const nextPending = (): [number, Heart] | undefined => {
  const entry = Object.entries(current()).find(([, heart]) => heart.pending);
  return entry && [Number(entry[0]), entry[1]];
};

let sending = false;

/** Sends the changes Rooted doesn't have yet, one after the other. */
const flush = async (): Promise<void> => {
  if (sending || currentOwner() === GUEST) return;
  sending = true;
  try {
    for (let next = nextPending(); next; next = nextPending()) {
      if (!(await send(...next))) return;
    }
  } catch {
    // Offline: they go out once there is a connection.
  } finally {
    sending = false;
  }
};

export const setFavourite = (sermonId: number, on: boolean): void => {
  if (needsAccount('favourite')) return;
  const before = current()[sermonId];
  update({ ...current(), [sermonId]: { on, at: Math.max(Date.now(), (before?.at ?? 0) + 1), pending: true } });
  void flush();
};

/** Brings in the hearts from the person's other devices. */
export const pullFavourites = async (): Promise<void> => {
  const asker = currentOwner();
  if (asker === GUEST) return;
  await flush();
  const asked = current();
  try {
    const response = await authorizedFetch(`${API}/users/${asker}/favorites`);
    if (!response.ok) return;
    const list: { sermon_id: number; changed_at: string }[] = await response.json();
    if (currentOwner() !== asker) return;
    const next: Hearts = Object.fromEntries(list.map((item) => [item.sermon_id, { on: true, at: Date.parse(item.changed_at) || 0 }]));
    // A change made here that the list can't know about yet stays.
    Object.entries(current()).forEach(([id, heart]) => {
      if (heart.pending || asked[Number(id)]?.at !== heart.at) next[Number(id)] = heart;
    });
    if (JSON.stringify(next) !== JSON.stringify(current())) update(next);
  } catch {
    // Offline: the hearts on this device stay as they are.
  }
};

window.addEventListener('storage', (event) => {
  if (event.key !== KEY_PREFIX + owner) return;
  hearts = read(owner!);
  subscribers.forEach((notify) => notify());
});
window.addEventListener('online', () => void pullFavourites());
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void pullFavourites());

const subscribe = (notify: () => void): (() => void) => {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
};

export const useIsFavourite = (sermonId: number): boolean => useSyncExternalStore(subscribe, () => Boolean(current()[sermonId]?.on));

/** The ids of the favourite messages, the latest first, and whether some haven't reached the account yet. */
export const useFavourites = (): { ids: number[]; unsent: boolean } => {
  const all = useSyncExternalStore(subscribe, current);
  return {
    ids: Object.entries(all)
      .filter(([, heart]) => heart.on)
      .sort(([, a], [, b]) => b.at - a.at)
      .map(([id]) => Number(id)),
    unsent: currentOwner() !== GUEST && Object.values(all).some((heart) => heart.pending),
  };
};
