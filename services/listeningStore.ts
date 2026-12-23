import { useSyncExternalStore } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch } from '../utils/authToken';

/**
 * Where each listener is in each message, what they have finished and how often.
 *
 * It is saved on this device first, so it works offline and signed out, and
 * then on the listener's Rooted account so it follows them to other devices.
 * Every signed-in person on a shared device has their own record.
 */

interface PendingPlay {
  key: string;
  finishedAt: string;
  listened: number;
}

export interface ListeningRecord {
  /** Seconds from the start where the listener stopped. */
  position: number;
  duration: number;
  /** Seconds really heard in this time through the message. */
  listened: number;
  /** This time through has already been counted as a play. */
  counted: boolean;
  played: boolean;
  /** Plays Rooted has counted. */
  serverPlays: number;
  /** Plays not yet accepted by Rooted. */
  pendingPlays: PendingPlay[];
  /** When the position last changed (ms). */
  updatedAt: number;
  /** This place hasn't reached Rooted yet, for example because it was heard offline. */
  placePending?: boolean;
  /** The listener's own mark hasn't reached Rooted yet. */
  markPending?: boolean;
}

type Records = Record<number, ListeningRecord>;

export interface ServerProgressItem {
  sermon_id: number;
  played_seconds?: number;
  total_seconds?: number;
  listened_seconds?: number;
  is_completed?: boolean;
  play_count?: number;
  last_played_at?: string;
}

const API = getApiBaseUrl();
const KEY_PREFIX = 'gethsemane_listening:';
const LEGACY_KEY = 'rooted_user_sermon_progress_map';
const LEGACY_DONE_KEY = 'gethsemane_listening_legacy_imported';

const EMPTY: ListeningRecord = {
  position: 0,
  duration: 0,
  listened: 0,
  counted: false,
  played: false,
  serverPlays: 0,
  pendingPlays: [],
  updatedAt: 0,
};

let owner: string | null = null;
let records: Records = {};
const listeners = new Set<() => void>();

const userId = (): number | undefined => {
  try {
    const profile = JSON.parse(localStorage.getItem('userProfile') || 'null');
    return profile?.id ?? profile?.userId ?? undefined;
  } catch {
    return undefined;
  }
};

export const currentOwner = (): string => String(userId() ?? 'guest');

const read = (name: string): Records => {
  try {
    return JSON.parse(localStorage.getItem(KEY_PREFIX + name) || '{}');
  } catch {
    return {};
  }
};

const write = (): void => {
  try {
    localStorage.setItem(KEY_PREFIX + owner, JSON.stringify(records));
  } catch {
    // Storage is full or blocked: the record lasts until the page closes.
  }
};

const emit = (): void => listeners.forEach((listener) => listener());

const newer = (a: ListeningRecord, b: ListeningRecord): ListeningRecord => {
  const latest = a.updatedAt >= b.updatedAt ? a : b;
  const keys = new Set<string>();
  return {
    ...latest,
    played: a.played || b.played,
    markPending: a.markPending || b.markPending || a.played !== b.played,
    serverPlays: Math.max(a.serverPlays, b.serverPlays),
    pendingPlays: [...a.pendingPlays, ...b.pendingPlays].filter((p) => !keys.has(p.key) && keys.add(p.key)),
  };
};

/** Loads the record of whoever is signed in now. */
const ensureOwner = (): void => {
  const now = currentOwner();
  if (now === owner) return;
  owner = now;
  records = read(owner);

  // What someone heard before signing in becomes theirs.
  if (owner !== 'guest') {
    const guest = read('guest');
    Object.entries(guest).forEach(([id, record]) => {
      records[Number(id)] = newer(records[Number(id)] ?? EMPTY, record);
    });
    localStorage.removeItem(KEY_PREFIX + 'guest');
  }

  // Marks made before this store existed.
  try {
    if (!localStorage.getItem(LEGACY_DONE_KEY)) {
      const legacy: Record<string, boolean> = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}');
      Object.entries(legacy).forEach(([id, done]) => {
        if (done) records[Number(id)] = { ...(records[Number(id)] ?? EMPTY), played: true, markPending: true };
      });
      localStorage.setItem(LEGACY_DONE_KEY, '1');
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch {
    // ignore
  }
  write();
};

const patch = (sermonId: number, change: Partial<ListeningRecord>): ListeningRecord => {
  ensureOwner();
  const next = { ...(records[sermonId] ?? EMPTY), ...change };
  records = { ...records, [sermonId]: next };
  write();
  emit();
  return next;
};

export const getRecords = (): Records => {
  ensureOwner();
  return records;
};

export const getRecord = (sermonId: number): ListeningRecord => getRecords()[sermonId] ?? EMPTY;

export const playCount = (record: ListeningRecord): number => record.serverPlays + record.pendingPlays.length;

/** "Played", "Played once", "Played 3 times", or nothing when it hasn't been played. */
export const playedLabel = (record: ListeningRecord): string | null => {
  const count = playCount(record);
  if (count === 1) return 'Played once';
  if (count > 1) return `Played ${count} times`;
  return record.played ? 'Played' : null;
};

/** The place to continue from, or 0 when there is nothing worth resuming. */
export const resumePoint = (record: ListeningRecord): number => {
  if (record.position < 10) return 0;
  if (record.duration && record.position > record.duration - 15) return 0;
  return record.position;
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useListeningRecords = (): Records => useSyncExternalStore(subscribe, getRecords);

export const useListeningRecord = (sermonId?: number): ListeningRecord =>
  useSyncExternalStore(subscribe, () => (sermonId === undefined ? EMPTY : getRecord(sermonId)));

export const savePlace = (
  sermonId: number,
  place: { position: number; duration: number; listened: number; counted: boolean }
): void => {
  patch(sermonId, { ...place, updatedAt: Date.now(), placePending: true });
};

const post = (path: string, body: object, keepalive = false): Promise<Response> =>
  authorizedFetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive,
  });

/** Sends the saved place to the listener's account. `leaving` lets it finish while the page closes. */
export const syncPlace = async (sermonId: number, leaving = false): Promise<void> => {
  const id = userId();
  const record = getRecord(sermonId);
  if (!id || !record.duration) return;
  try {
    const response = await post(
      `/sermons/${sermonId}/progress`,
      {
        user_id: id,
        played_seconds: Math.floor(record.position),
        total_seconds: Math.floor(record.duration),
        listened_seconds: Math.floor(record.listened),
        is_completed: record.played,
        played_at: new Date(record.updatedAt).toISOString(),
      },
      leaving
    );
    if (response.ok && currentOwner() === String(id) && getRecord(sermonId).updatedAt === record.updatedAt) {
      patch(sermonId, { placePending: false });
    }
  } catch {
    // Offline: the place is on this device and goes out once there is a connection.
  }
};

/** Sends the places that were heard without a connection. */
export const flushPlaces = async (): Promise<void> => {
  for (const [sermonId, record] of Object.entries(getRecords())) {
    if (record.placePending) await syncPlace(Number(sermonId));
  }
};

let flushing = false;

/** Sends finished plays Rooted hasn't counted yet. Each has its own key, so none counts twice. */
export const flushPlays = async (): Promise<void> => {
  const id = userId();
  if (!id || flushing) return;
  flushing = true;
  const sender = currentOwner();
  try {
    for (const [sermonId, record] of Object.entries(getRecords())) {
      for (const play of record.pendingPlays) {
        const response = await post(`/sermons/${sermonId}/plays`, {
          user_id: id,
          play_key: play.key,
          listened_seconds: Math.floor(play.listened),
          finished_at: play.finishedAt,
        });
        if (!response.ok || currentOwner() !== sender) return;
        const result = await response.json();
        const now = getRecord(Number(sermonId));
        patch(Number(sermonId), {
          pendingPlays: now.pendingPlays.filter((p) => p.key !== play.key),
          serverPlays: result.play_count ?? now.serverPlays + 1,
        });
      }
    }
  } catch {
    // Offline: they go out next time.
  } finally {
    flushing = false;
  }
};

const newKey = (): string =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)
  );

/** Counts one finished play and marks the message as played. */
export const countPlay = (sermonId: number, listened: number): void => {
  const record = getRecord(sermonId);
  patch(sermonId, {
    played: true,
    counted: true,
    pendingPlays: [...record.pendingPlays, { key: newKey(), finishedAt: new Date().toISOString(), listened }].slice(-200),
  });
  void flushPlays();
};

const sendMark = async (sermonId: number): Promise<void> => {
  const id = userId();
  if (!id) return;
  const { played } = getRecord(sermonId);
  try {
    const response = await post(`/sermons/${sermonId}/mark-listened`, { user_id: id, is_listened: played });
    if (response.ok && getRecord(sermonId).played === played) patch(sermonId, { markPending: false });
  } catch {
    // Offline: kept on this device and sent later.
  }
};

/** The listener's own mark. It never changes how many times a message was played. */
export const setPlayed = async (sermonId: number, played: boolean): Promise<void> => {
  patch(sermonId, { played, markPending: true });
  await sendMark(sermonId);
};

/** Brings in what the listener's account knows from other devices. */
export const pullProgress = async (): Promise<ServerProgressItem[]> => {
  const id = userId();
  if (!id) return [];
  const asker = currentOwner();
  try {
    const response = await authorizedFetch(`${API}/users/${id}/sermon-progress`);
    if (!response.ok || currentOwner() !== asker) return [];
    const items: ServerProgressItem[] = await response.json();
    const next = { ...getRecords() };
    items.forEach((item) => {
      const local = next[item.sermon_id] ?? EMPTY;
      const at = item.last_played_at ? Date.parse(item.last_played_at) : 0;
      const hasPlace = Boolean(item.total_seconds && item.total_seconds > 0);
      const place =
        hasPlace && at > local.updatedAt + 1000
          ? {
              position: item.played_seconds ?? 0,
              duration: item.total_seconds ?? 0,
              listened: item.listened_seconds ?? item.played_seconds ?? 0,
              counted: false,
              updatedAt: at,
              placePending: false,
            }
          : {};
      next[item.sermon_id] = {
        ...local,
        ...place,
        played: local.markPending ? local.played : Boolean(item.is_completed) || local.pendingPlays.length > 0,
        serverPlays: item.play_count ?? local.serverPlays,
      };
    });
    records = next;
    write();
    emit();
    void flushPlays();
    void flushPlaces();
    Object.entries(next).forEach(([sermonId, record]) => record.markPending && void sendMark(Number(sermonId)));
    return items;
  } catch {
    return [];
  }
};

window.addEventListener('storage', (event) => {
  if (event.key === KEY_PREFIX + owner) {
    records = read(owner!);
    emit();
  }
});
window.addEventListener('online', () => {
  void flushPlays();
  void flushPlaces();
});
