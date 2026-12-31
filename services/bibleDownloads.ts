import { BIBLE_BOOKS_LIST } from '../data/bibleBooks';

/**
 * Whole Bible versions kept on the device. The service worker (public/sw.js)
 * keeps caches with this prefix across app updates and reads from them offline.
 */
const cacheName = (version: string) => `gethsemane-bible-${version.toLowerCase()}`;
const bookAddress = (version: string, book: string) =>
  `/bible/${version.toLowerCase()}/${book.toLowerCase().replace(/\s+/g, '-')}.json`;

const AT_ONCE = 6;

export const canDownloadBibles = (): boolean => typeof window !== 'undefined' && 'caches' in window;

/** The space a downloaded version takes, or null when it is not (fully) on the device. */
export async function downloadedSize(version: string): Promise<number | null> {
  if (!canDownloadBibles() || !(await caches.has(cacheName(version)))) return null;
  const cache = await caches.open(cacheName(version));
  const saved = await cache.matchAll();
  if (saved.length < BIBLE_BOOKS_LIST.length) return null;
  const sizes = await Promise.all(saved.map(async (response) => (await response.blob()).size));
  return sizes.reduce((sum, size) => sum + size, 0);
}

/** Save every book. A download that stopped halfway goes on with the books still missing. */
export async function downloadBible(version: string, onProgress: (share: number) => void): Promise<void> {
  const cache = await caches.open(cacheName(version));
  const waiting = [...BIBLE_BOOKS_LIST];
  let done = 0;

  let failure: Error | null = null;

  const work = async () => {
    for (let book = waiting.shift(); book && !failure; book = waiting.shift()) {
      const address = bookAddress(version, book);
      try {
        if (!(await cache.match(address))) {
          const response = await fetch(address);
          // A missing file can come back as the app's own page.
          if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) {
            throw new Error(`Could not download ${book}`);
          }
          await cache.put(address, response);
        }
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error));
        return;
      }
      done += 1;
      onProgress(done / BIBLE_BOOKS_LIST.length);
    }
  };
  // Every worker has stopped before this returns, so no progress arrives after a failure.
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  if (failure) throw failure;
}

export async function removeDownloadedBible(version: string): Promise<void> {
  await caches.delete(cacheName(version));
}
