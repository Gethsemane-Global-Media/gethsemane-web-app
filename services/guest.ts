import { useSyncExternalStore } from 'react';

/**
 * Someone without an account who opened a member's share link.
 *
 * They can play that one sermon. Anything more asks them to register, and once
 * they have, they come back to the sermon and to what they were about to do.
 */

/** What a guest pressed: keep it in the app, save the file, mark it as a favourite, report a wrong word, or go to other sermons. */
export type Wish = 'download' | 'file' | 'favourite' | 'report' | 'more';

const WISH_KEY = 'gethsemane_guest_wish';

/** The code in this page's address when it is a share link: /sermon/145-3f9a0c1be27d */
export const sharedCode = (): string | null => window.location.pathname.match(/^\/sermon\/(\d+-[0-9a-f]+)/)?.[1] ?? null;

/** The sermon a guest may play, or null when nobody is here as a guest. */
let allowed: number | null = null;
let asking: Wish | null = null;
const subscribers = new Set<() => void>();

const ask = (wish: Wish | null): void => {
  asking = wish;
  subscribers.forEach((notify) => notify());
};

export const isGuest = (): boolean => allowed !== null;

export const setGuest = (sermonId: number | null): void => {
  allowed = sermonId;
  if (sermonId === null) ask(null);
};

/** True for a guest, who is then asked to register. Members carry on. */
export const needsAccount = (wish: Wish): boolean => {
  if (allowed === null) return false;
  ask(wish);
  return true;
};

/** True when a guest tries to play anything but the sermon that was shared. */
export const isOutsideShare = (sermonId: number): boolean => allowed !== null && sermonId !== allowed && needsAccount('more');

export const stopAsking = (): void => ask(null);

export const useAsking = (): Wish | null =>
  useSyncExternalStore(
    (notify) => {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    () => asking
  );

/** Keeps the wish while they register, also when that reloads the page. */
export const keepWish = (code: string, wish: Wish | null): void => {
  try {
    if (wish) sessionStorage.setItem(WISH_KEY, JSON.stringify({ code, wish }));
    else sessionStorage.removeItem(WISH_KEY);
  } catch {
    // They still come back to the sermon.
  }
};

export const takeWish = (code: string): Wish | null => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(WISH_KEY) || 'null');
    sessionStorage.removeItem(WISH_KEY);
    return kept?.code === code ? kept.wish : null;
  } catch {
    return null;
  }
};
