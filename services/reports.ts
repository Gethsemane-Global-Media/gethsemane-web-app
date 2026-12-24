import { useSyncExternalStore } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch, getAuthToken } from '../utils/authToken';
import { getPlayer, togglePlay } from './audioPlayer';
import { needsAccount } from './guest';
import { currentOwner } from './listeningStore';
import type { Sermon } from './sermonService';
import type { SubtitleLine } from './subtitleService';
import { isTestVersion } from '../utils/testVersion';

/**
 * Words that listeners say are wrong in Read along.
 *
 * A report is saved on this device first, so it works offline, and goes to the
 * team's list in Rooted as soon as there is a connection. It never changes the
 * words by itself.
 */

interface Report {
  report_key: string;
  sermon_id: number;
  line_start: number;
  line_text: string;
  word: string;
  note: string;
  reported_at: string;
}

/** The report being written: the message, its lines, and the line that was spoken last. */
interface Draft {
  sermon: Sermon;
  lines: SubtitleLine[];
  at: number;
  resume: boolean;
}

interface State {
  draft: Draft | null;
  /** Shown for a moment after a report. */
  thanks: string | null;
}

const API = getApiBaseUrl();
const KEY_PREFIX = 'gethsemane_reports:';
const THANKS_MS = 5000;
/** How long a listener waits to hear whether the report has arrived. */
const ANSWER_MS = 4000;

let state: State = { draft: null, thanks: null };
const subscribers = new Set<() => void>();
const set = (change: Partial<State>): void => {
  state = { ...state, ...change };
  subscribers.forEach((notify) => notify());
};
const subscribe = (notify: () => void): (() => void) => {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
};

export const useReportDraft = (): Draft | null => useSyncExternalStore(subscribe, () => state.draft);
export const useReportThanks = (): string | null => useSyncExternalStore(subscribe, () => state.thanks);

/** Opens the report over the player. The sound waits, so the listener misses nothing. */
export const startReport = (sermon: Sermon, lines: SubtitleLine[], at: number): void => {
  if (needsAccount('report')) return;
  const { status } = getPlayer();
  const resume = status === 'playing' || status === 'loading';
  if (resume) togglePlay();
  set({ draft: { sermon, lines, at: Math.max(0, at), resume }, thanks: null });
};

export const closeReport = (): void => {
  const { draft } = state;
  set({ draft: null });
  if (draft?.resume && getPlayer().status === 'paused' && getPlayer().sermon?.id === draft.sermon.id) togglePlay();
};

const read = (owner: string): Report[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY_PREFIX + owner) || '[]');
  } catch {
    return [];
  }
};

/** Reports that couldn't be kept on this device still go out while the page is open. */
let unkept: Report[] = [];

const write = (owner: string, reports: Report[]): boolean => {
  try {
    if (reports.length) localStorage.setItem(KEY_PREFIX + owner, JSON.stringify(reports));
    else localStorage.removeItem(KEY_PREFIX + owner);
    return true;
  } catch {
    return false;
  }
};

const drop = (owner: string, key: string): void => {
  unkept = unkept.filter((report) => report.report_key !== key);
  write(owner, read(owner).filter((report) => report.report_key !== key));
};

/** True once Rooted has the report, or can never take it (the message has left the library). */
const deliver = async ({ sermon_id, ...report }: Report): Promise<boolean> => {
  if (isTestVersion) {
    // The live Rooted doesn't take reports yet: they stay in this browser, for /test-list/.
    const { id, title, speaker, audio_url } = testSermon!;
    const kept = JSON.parse(localStorage.getItem('testReports') || '[]');
    localStorage.setItem('testReports', JSON.stringify([...kept, { ...report, id: kept.length + 1, by: 'You', status: 'open', sermon: { id, title, speaker, audio_url } }]));
    return true;
  }
  const response = await authorizedFetch(`${API}/sermons/${sermon_id}/subtitle-reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
    signal: AbortSignal.timeout(20000),
  });
  return response.ok || response.status === 404 || response.status === 422;
};

let testSermon: Sermon | null = null;
let sending: Promise<void> | null = null;

/** Sends the reports Rooted doesn't have yet, one after the other. */
export const sendReports = (): Promise<void> => {
  sending ??= (async () => {
    const owner = currentOwner();
    try {
      for (;;) {
        // Rooted takes reports from members only, so they wait for the next sign-in.
        if (currentOwner() !== owner || (!getAuthToken() && !isTestVersion)) return;
        const next = [...read(owner), ...unkept][0];
        if (!next || !(await deliver(next))) return;
        drop(owner, next.report_key);
      }
    } catch {
      // Offline: they go out once there is a connection.
    }
  })().finally(() => {
    sending = null;
  });
  return sending;
};

const isWaiting = (key: string): boolean => [...read(currentOwner()), ...unkept].some((report) => report.report_key === key);

let thanksTimer = 0;
const thank = (thanks: string): void => {
  window.clearTimeout(thanksTimer);
  set({ thanks });
  thanksTimer = window.setTimeout(() => set({ thanks: null }), THANKS_MS);
};

const newKey = (): string =>
  crypto.randomUUID?.() ??
  // Older phones don't have randomUUID.
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (digit) =>
    (Number(digit) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(digit) / 4)))).toString(16)
  );

export const sendReport = async (sermon: Sermon, line: SubtitleLine, word: string, note: string): Promise<void> => {
  testSermon = sermon;
  const owner = currentOwner();
  const report: Report = {
    report_key: newKey(),
    sermon_id: sermon.id,
    line_start: line.start,
    line_text: line.text,
    word: word.slice(0, 200),
    note: note.trim(),
    reported_at: new Date().toISOString(),
  };
  if (!write(owner, [...read(owner), report])) unkept.push(report);
  closeReport();
  // One that is on its way already may have looked before this one was added.
  const sent = Promise.resolve(sending).then(sendReports);
  await Promise.race([sent, new Promise((done) => window.setTimeout(done, ANSWER_MS))]);
  thank(isWaiting(report.report_key) ? 'Saved. It goes to the team once there’s a connection.' : 'Thank you. The team will check that word.');
};

window.addEventListener('online', () => void sendReports());
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void sendReports());
