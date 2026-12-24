import { useSyncExternalStore } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import { audioFileName } from '../utils/audioFileName';
import { isAppleTouch } from '../utils/device';
import { coverFor } from '../utils/messageCover';
import { isTestVersion } from '../utils/testVersion';
import { needsAccount } from './guest';
import { Sermon, hasStreamableAudio } from './sermonService';
import type { SubtitleLine } from './subtitleService';

/**
 * Messages kept on this device, so they play without internet.
 *
 * A file comes in small parts that are saved one by one. When the connection
 * drops or the app closes, the download goes on later from the last part.
 */

export type DownloadStatus = 'waiting' | 'downloading' | 'paused' | 'failed' | 'done';

export interface Download {
  id: number;
  sermon: Sermon;
  url: string;
  size: number;
  received: number;
  status: DownloadStatus;
  /** Why it isn't moving: no room on the device, no connection, or a file that can't be read. */
  problem?: 'space' | 'connection' | 'file';
  addedAt: number;
  subtitles?: SubtitleLine[];
}

type Downloads = Record<number, Download>;

const PART = 1024 * 1024;
const AT_ONCE = 3;
const STALLED_AFTER = 60000;

let downloads: Downloads = {};
let supported = typeof indexedDB !== 'undefined';
const players = new Map<number, string>();
const subscribers = new Set<() => void>();
const removedListeners = new Set<(sermonId: number) => void>();

const show = (id: number, item: Download | null): void => {
  const next = { ...downloads };
  if (item) next[id] = item;
  else delete next[id];
  downloads = next;
  subscribers.forEach((notify) => notify());
};

/* ---------- Storage on the device ---------- */

let opening: Promise<IDBDatabase> | null = null;
const database = (): Promise<IDBDatabase> => {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('gethsemane-downloads', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('messages', { keyPath: 'id' });
      request.result.createObjectStore('parts');
      request.result.createObjectStore('files');
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => (opening = null);
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
};

const inStore = async <T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (transaction: IDBTransaction) => IDBRequest<T> | void
): Promise<T> => {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, mode);
    const request = work(transaction);
    transaction.oncomplete = () => resolve(request ? request.result : (undefined as T));
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
};

const partsOf = (id: number): IDBKeyRange => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
const savedParts = async (id: number): Promise<number[]> =>
  (await inStore(['parts'], 'readonly', (t) => t.objectStore('parts').getAllKeys(partsOf(id)))).map((key) => (key as number[])[1]);
const partSize = (item: Download, index: number): number => Math.min(PART, item.size - index * PART);

/** Saves the record. "Downloading" is only true while this page works on it. */
const keep = (item: Download): Promise<unknown> =>
  inStore(['messages'], 'readwrite', (t) =>
    t.objectStore('messages').put({ ...item, status: item.status === 'downloading' ? 'waiting' : item.status })
  );

const change = async (id: number, values: Partial<Download>): Promise<void> => {
  if (!downloads[id]) return;
  const item = { ...downloads[id], ...values };
  show(id, item);
  await keep(item);
};

const openFile = async (id: number): Promise<boolean> => {
  const file = await inStore<Blob | undefined>(['files'], 'readonly', (t) => t.objectStore('files').get(id));
  if (!file) return false;
  players.set(id, URL.createObjectURL(file));
  return true;
};

const start = async (): Promise<void> => {
  try {
    const items: Download[] = await inStore(['messages'], 'readonly', (t) => t.objectStore('messages').getAll());
    for (const item of items) {
      if (item.status === 'done' && !(await openFile(item.id))) Object.assign(item, { status: 'paused', received: 0 });
    }
    downloads = Object.fromEntries(items.map((item) => [item.id, item]));
    subscribers.forEach((notify) => notify());
    void work();
  } catch {
    // Private browsing in some browsers: messages can be streamed and saved as files, not kept.
    supported = false;
    subscribers.forEach((notify) => notify());
  }
};

/** Settles once the app knows which messages are on this device. */
export const downloadsReady: Promise<void> = supported ? start() : Promise.resolve();

/* ---------- Fetching ---------- */

class FileProblem extends Error {}
/** The file was replaced by another version since Rooted gave its size. */
class OtherSize extends Error {
  constructor(readonly size: number) {
    super('The file has another size');
  }
}

let active: { id: number; stop: AbortController } | null = null;
let working = false;
let retryTimer: number | undefined;
let failures = 0;

const fetchPart = async (item: Download, index: number, signal: AbortSignal): Promise<Blob> => {
  const from = index * PART;
  const length = partSize(item, index);
  // Its own address, because a copy that Cloudflare kept from streaming may lack
  // the headers that let the app read the file.
  const response = await fetch(`${isTestVersion ? item.url.replace('https://audio.gethsemaneglobal.org', '/test-audio') : item.url}?for=app`, {
    headers: { Range: `bytes=${from}-${from + length - 1}` },
    cache: 'no-store',
    signal,
  });
  const total = Number(response.headers.get('content-range')?.split('/')[1]);
  if (total && total !== item.size) throw new OtherSize(total);
  if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
    throw new FileProblem(String(response.status));
  }
  if (response.status !== 206) throw new Error(String(response.status));
  const part = await response.blob();
  if (part.size !== length) throw new Error('A part came in the wrong size');
  return part;
};

const fetchMessage = async (id: number): Promise<void> => {
  const stop = new AbortController();
  active = { id, stop };
  const item = downloads[id];
  let stalled: number | undefined;
  const moving = () => {
    window.clearTimeout(stalled);
    stalled = window.setTimeout(() => stop.abort(new Error('stalled')), STALLED_AFTER);
  };
  try {
    const have = new Set(await savedParts(id));
    let received = [...have].reduce((sum, index) => sum + partSize(item, index), 0);
    const count = Math.ceil(item.size / PART);
    const missing = Array.from({ length: count }, (_, index) => index).filter((index) => !have.has(index));
    show(id, { ...downloads[id], status: 'downloading', problem: undefined, received });

    const fetchMissing = async () => {
      while (missing.length && !stop.signal.aborted) {
        const index = missing.shift()!;
        moving();
        const part = await fetchPart(item, index, stop.signal);
        stop.signal.throwIfAborted?.();
        await inStore(['parts'], 'readwrite', (t) => t.objectStore('parts').put(part, [id, index]));
        failures = 0;
        received += part.size;
        if (downloads[id]) show(id, { ...downloads[id], received });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, fetchMissing));
    if (stop.signal.aborted || !downloads[id]) return;

    const parts: Blob[] = await inStore(['parts'], 'readonly', (t) => t.objectStore('parts').getAll(partsOf(id)));
    const file = new Blob(parts, { type: item.sermon.audio_mime_type || 'audio/mpeg' });
    if (file.size !== item.size) {
      await inStore(['parts'], 'readwrite', (t) => void t.objectStore('parts').delete(partsOf(id)));
      throw new FileProblem('size');
    }
    const done: Download = { ...downloads[id], status: 'done', received: item.size, problem: undefined };
    await inStore(['files', 'parts', 'messages'], 'readwrite', (t) => {
      t.objectStore('files').put(file, id);
      t.objectStore('parts').delete(partsOf(id));
      t.objectStore('messages').put(done);
    });
    await openFile(id);
    show(id, done);
  } catch (error) {
    // Pausing and removing set their own state first.
    const wasStopped = stop.signal.aborted && (stop.signal.reason as Error)?.message !== 'stalled';
    stop.abort();
    if (wasStopped || !downloads[id]) return;
    if (error instanceof OtherSize) {
      await inStore(['parts'], 'readwrite', (t) => void t.objectStore('parts').delete(partsOf(id)));
      await change(id, { size: error.size, received: 0, status: 'waiting' });
    } else if ((error as DOMException)?.name === 'QuotaExceededError') await change(id, { status: 'failed', problem: 'space' }).catch(() => undefined);
    else if (error instanceof FileProblem) await change(id, { status: 'failed', problem: 'file' });
    else {
      failures += 1;
      await change(id, { status: 'waiting', problem: 'connection' });
      throw error;
    }
  } finally {
    window.clearTimeout(stalled);
    active = null;
  }
};

const nextWaiting = (): Download | undefined =>
  Object.values(downloads)
    .filter((item) => item.status === 'waiting')
    .sort((a, b) => a.addedAt - b.addedAt)[0];

const oneAtATime = async (task: () => Promise<void>): Promise<void> => {
  // Two open tabs must not fetch the same message twice.
  if (navigator.locks) await navigator.locks.request('gethsemane-downloads', { ifAvailable: true }, (lock) => (lock ? task() : undefined));
  else await task();
};

/** Works through the waiting messages, one after the other. */
async function work(): Promise<void> {
  window.clearTimeout(retryTimer);
  if (working || !navigator.onLine || !nextWaiting()) return;
  working = true;
  try {
    await oneAtATime(async () => {
      for (let next = nextWaiting(); next; next = nextWaiting()) await fetchMessage(next.id);
    });
  } catch {
    retryTimer = window.setTimeout(() => void work(), Math.min(5000 * 2 ** (failures - 1), 120000));
  } finally {
    working = false;
  }
}

window.addEventListener('online', () => void work());
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void work());

/* ---------- What people do with them ---------- */

export const canDownload = (sermon: Sermon): boolean => supported && hasStreamableAudio(sermon) && Boolean(sermon.audio_size_bytes);

/** Where a message's published subtitles are, or null when it has none. */
export const subtitlesAddress = (sermon: Sermon): string | null =>
  sermon.has_subtitles ? `${getApiBaseUrl()}/sermons/${sermon.id}/subtitles` : null;

const fetchSubtitles = async (sermon: Sermon): Promise<void> => {
  const address = subtitlesAddress(sermon);
  if (!address) return;
  try {
    const response = await fetch(address);
    if (response.ok) keepSubtitles(sermon.id, (await response.json()).segments ?? []);
  } catch {
    // They come with the next look at the library.
  }
};

const hasRoomFor = async (size: number, received: number): Promise<boolean> => {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    // The parts and the finished file are both there for a moment.
    return quota === undefined || quota - (usage ?? 0) > size - received + size;
  } catch {
    return true;
  }
};

/** Bytes this device lacks to keep all these messages beside what is already on its way, or 0 when they fit. */
export const roomMissingFor = async (sermons: Sermon[]): Promise<number> => {
  const toCome = sermons.map((sermon) => (sermon.audio_size_bytes ?? 0) - (downloads[sermon.id]?.received ?? 0));
  Object.values(downloads).forEach((item) => {
    if (item.status === 'waiting' || item.status === 'downloading') toCome.push(item.size - item.received);
  });
  const largest = Math.max(0, ...sermons.map((sermon) => sermon.audio_size_bytes ?? 0));
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (quota === undefined) return 0;
    return Math.max(0, toCome.reduce((sum, size) => sum + size, largest) - (quota - (usage ?? 0)));
  } catch {
    return 0;
  }
};

export const startDownload = async (sermon: Sermon): Promise<void> => {
  if (needsAccount('download')) return;
  if (!canDownload(sermon)) return;
  const before = downloads[sermon.id];
  if (before && ['done', 'waiting', 'downloading'].includes(before.status)) return;

  const url = sermon.audio_url!;
  const size = sermon.audio_size_bytes!;
  const sameFile = before?.url === url && before.size === size;
  const item: Download = {
    id: sermon.id,
    sermon,
    url,
    size,
    received: sameFile ? before.received : 0,
    status: 'waiting',
    addedAt: before?.addedAt ?? Date.now(),
    subtitles: before?.subtitles,
  };
  show(sermon.id, item);
  try {
    if (before && !sameFile) await inStore(['parts'], 'readwrite', (t) => void t.objectStore('parts').delete(partsOf(sermon.id)));
    if (!(await hasRoomFor(size, item.received))) {
      await change(sermon.id, { status: 'failed', problem: 'space' });
      return;
    }
    await keep(item);
  } catch {
    show(sermon.id, { ...item, status: 'failed', problem: 'space' });
    return;
  }
  // Ask the browser not to clear this app's storage when the device runs low.
  void navigator.storage?.persist?.().catch(() => undefined);
  const cover = coverFor(sermon);
  if (cover?.startsWith('/')) void fetch(cover).catch(() => undefined);
  void fetchSubtitles(sermon);
  failures = 0;
  void work();
};

export const pauseDownload = async (id: number): Promise<void> => {
  if (!downloads[id] || downloads[id].status === 'done') return;
  if (active?.id === id) active.stop.abort();
  await change(id, { status: 'paused', problem: undefined });
};

export const removeDownload = async (id: number): Promise<void> => {
  if (active?.id === id) active.stop.abort();
  const player = players.get(id);
  players.delete(id);
  show(id, null);
  removedListeners.forEach((listener) => listener(id));
  if (player) URL.revokeObjectURL(player);
  await inStore(['messages', 'files', 'parts'], 'readwrite', (t) => {
    t.objectStore('messages').delete(id);
    t.objectStore('files').delete(id);
    t.objectStore('parts').delete(partsOf(id));
  });
};

/** Lets the player move to the streamed audio when its file goes. */
export const onDownloadRemoved = (listener: (sermonId: number) => void): void => void removedListeners.add(listener);

/** The address of the file on this device, or undefined when the message isn't here. */
export const localAudio = (id: number): string | undefined => players.get(id);
export const anyDownloaded = (): boolean => players.size > 0;
export const isDownloaded = (id: number): boolean => players.has(id);

export const localSubtitles = (id: number): SubtitleLine[] | undefined => downloads[id]?.subtitles;
export const keepSubtitles = (id: number, subtitles: SubtitleLine[]): void => {
  if (downloads[id] && subtitles.length) void change(id, { subtitles });
};

/** Takes over corrected titles and newly published subtitles for the messages on this device. */
export const refreshDownloaded = async (library: Sermon[]): Promise<void> => {
  await downloadsReady;
  for (const sermon of library) {
    const item = downloads[sermon.id];
    if (!item) continue;
    if (JSON.stringify(item.sermon) !== JSON.stringify(sermon)) await change(sermon.id, { sermon });
    if (!item.subtitles) await fetchSubtitles(sermon);
  }
};

/* ---------- Save as file ---------- */

const pressLink = (href: string, name?: string): void => {
  const link = document.createElement('a');
  link.href = href;
  if (name) link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
};

/** Puts the audio in the device's own files, apart from the copy the app keeps. */
export const saveAsFile = async (sermon: Sermon): Promise<void> => {
  if (needsAccount('file')) return;
  const here = localAudio(sermon.id);
  if (!here) {
    if (sermon.audio_download_url) pressLink(sermon.audio_download_url);
    return;
  }
  const name = audioFileName(sermon);
  if (isAppleTouch() && navigator.canShare) {
    // On iPhone and iPad the share sheet has "Save to Files".
    const kept = await inStore<Blob | undefined>(['files'], 'readonly', (t) => t.objectStore('files').get(sermon.id));
    const file = kept && new File([kept], name, { type: kept.type || 'audio/mpeg' });
    if (file && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return;
      }
    }
  }
  pressLink(here, name);
};

/* ---------- For the screens ---------- */

const subscribe = (notify: () => void): (() => void) => {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
};
export const useDownloads = (): Downloads => useSyncExternalStore(subscribe, () => downloads);
export const useDownload = (id: number): Download | undefined => useSyncExternalStore(subscribe, () => downloads[id]);
