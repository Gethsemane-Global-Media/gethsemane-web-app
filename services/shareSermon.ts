import { useSyncExternalStore } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch } from '../utils/authToken';
import { hasStreamableAudio, type Sermon } from './sermonService';

/**
 * Sharing a sermon with people outside the app.
 *
 * Rooted makes a code for each sermon, and the link with that code plays that
 * one sermon for anyone. A code can't be worked out or changed to open another.
 */

const API = getApiBaseUrl();

const codes = new Map<number, string>();

/** A guest already has the code, in the link they opened. */
export const rememberCode = (sermonId: number, code: string): void => void codes.set(sermonId, code);

const fetchCode = async (sermonId: number): Promise<string> => {
  const known = codes.get(sermonId);
  if (known) return known;
  const response = await authorizedFetch(`${API}/sermons/${sermonId}/share`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Rooted answered ${response.status}`);
  const { code } = await response.json();
  codes.set(sermonId, code);
  return code;
};

/** Gets the link ready ahead of the press, because phones open their share sheet only right after one. */
export const prepareShare = (sermon: Sermon): void => {
  if (hasStreamableAudio(sermon) && navigator.onLine) void fetchCode(sermon.id).catch(() => undefined);
};

/** Someone with an open share link, by its code. Null when the link opens nothing. */
export const fetchShared = async (code: string): Promise<Sermon | null> => {
  const response = await fetch(`${API}/shared-sermons/${code}`, { headers: { Accept: 'application/json' } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Rooted answered ${response.status}`);
  return response.json();
};

export const shareText = (sermon: Pick<Sermon, 'title' | 'speaker'>): string =>
  sermon.speaker ? `${sermon.title}, by ${sermon.speaker}` : sermon.title;

/** What the share card shows: a sermon with its link, or with none when the link couldn't be made. */
export interface OnCard {
  sermon: Sermon;
  link: string | null;
}

let onCard: OnCard | null = null;
const subscribers = new Set<() => void>();

const showCard = (next: OnCard | null): void => {
  onCard = next;
  subscribers.forEach((notify) => notify());
};

export const closeShareCard = (): void => showCard(null);

export const useShareCard = (): OnCard | null =>
  useSyncExternalStore(
    (notify) => {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    () => onCard
  );

/** Phones and tablets have a share sheet of their own; everything else gets the card with the link. */
const hasShareSheet = (): boolean =>
  typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

export const shareSermon = async (sermon: Sermon): Promise<void> => {
  let link: string;
  try {
    link = `${window.location.origin}/sermon/${await fetchCode(sermon.id)}`;
  } catch {
    showCard({ sermon, link: null });
    return;
  }
  if (!hasShareSheet()) {
    showCard({ sermon, link });
    return;
  }
  try {
    await navigator.share({ title: sermon.title, text: shareText(sermon), url: link });
  } catch (err) {
    // Closing the sheet without choosing anything is not a failure.
    if ((err as DOMException)?.name !== 'AbortError') showCard({ sermon, link });
  }
};
