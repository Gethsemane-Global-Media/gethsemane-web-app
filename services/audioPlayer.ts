import { useSyncExternalStore } from 'react';
import { Sermon, LIBRARY_CACHE_KEY, fetchSermons, hasStreamableAudio } from './sermonService';
import { downloadsReady, localAudio, onDownloadRemoved } from './downloads';
import { isGuest, isOutsideShare } from './guest';
import { SeriesPart, canPlayNow, inOrder, withGaps } from './series';
import {
  countPlay,
  currentOwner,
  flushPlays,
  getRecord,
  resumePoint,
  savePlace,
  syncPlace,
} from './listeningStore';
import { coverFor } from '../utils/messageCover';

/**
 * The app's one audio player. It lives outside React, so a message keeps
 * playing while people move between pages.
 */

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
export const BACK_SECONDS = 15;
export const FORWARD_SECONDS = 30;

/** A play counts once this much of the message has been reached... */
const FINISHED_AT = 0.95;
/** ...and at least this much of it was really heard, not skipped. */
const HEARD_AT_LEAST = 0.5;

const LAST_KEY = 'gethsemane_player_last:';
const SETTINGS_KEY = 'gethsemane_player_settings';
const SERIES_KEY = 'gethsemane_player_series:';

export type SleepTimer = { kind: 'time'; endsAt: number } | { kind: 'end' } | null;
export type PlayerStatus = 'loading' | 'playing' | 'paused' | 'error';

export interface PlayerState {
  sermon: Sermon | null;
  status: PlayerStatus;
  position: number;
  duration: number;
  buffered: number;
  speed: number;
  volume: number;
  subtitlesOn: boolean;
  autoNext: boolean;
  sleep: SleepTimer;
  expanded: boolean;
  /** Set for a few seconds after a message continues from where it stopped. */
  resumedFrom: number | null;
  series: Sermon[];
  /** Playing a series from part to part. `fromStart` begins every part at 0:00. */
  seriesPlay: { fromStart: boolean } | null;
  /** Parts the player went past because they can't be played here. Shown until someone has seen it. */
  passed: { parts: SeriesPart[]; atEnd: boolean } | null;
}

interface Settings {
  speed: number;
  volume: number;
  subtitlesOn: boolean;
  autoNext: boolean;
}

const loadSettings = (): Settings => {
  const defaults: Settings = { speed: 1, volume: 1, subtitlesOn: true, autoNext: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return defaults;
  }
};

let state: PlayerState = {
  sermon: null,
  status: 'paused',
  position: 0,
  duration: 0,
  buffered: 0,
  sleep: null,
  expanded: false,
  resumedFrom: null,
  series: [],
  seriesPlay: null,
  passed: null,
  ...loadSettings(),
};

const subscribers = new Set<() => void>();
const set = (change: Partial<PlayerState>): void => {
  state = { ...state, ...change };
  subscribers.forEach((notify) => notify());
};

export const getPlayer = (): PlayerState => state;

export const usePlayer = <T>(select: (player: PlayerState) => T): T =>
  useSyncExternalStore(
    (notify) => {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
    () => select(state)
  );

const saveSettings = (): void => {
  const { speed, volume, subtitlesOn, autoNext } = state;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ speed, volume, subtitlesOn, autoNext }));
  } catch {
    // ignore
  }
};

let audio: HTMLAudioElement | null = null;
let startAt = 0;
let wantsToPlay = false;
let listened = 0;
let counted = false;
let lastTime: number | null = null;
let savedAt = 0;
let sentAt = 0;
let sleepTicker: number | undefined;
let resumeTimer: number | undefined;

const save = (send = false, leaving = false): void => {
  const { sermon, position, duration } = state;
  if (!sermon || !duration) return;
  savedAt = Date.now();
  savePlace(sermon.id, { position, duration, listened, counted });
  if (send) {
    sentAt = savedAt;
    void syncPlace(sermon.id, leaving);
  }
};

const element = (): HTMLAudioElement => {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = 'metadata';

  audio.addEventListener('loadedmetadata', () => {
    if (!audio) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : state.duration;
    if (startAt > 0) audio.currentTime = Math.min(startAt, Math.max(0, duration - 1));
    startAt = 0;
    audio.playbackRate = state.speed;
    set({ duration });
    updateMediaPosition();
  });

  audio.addEventListener('timeupdate', () => {
    if (!audio || !state.sermon || audio.seeking || startAt > 0) return;
    const now = audio.currentTime;
    if (lastTime !== null && !audio.paused && now > lastTime) listened += now - lastTime;
    lastTime = now;

    // Starting over after a counted play begins a new one.
    if (counted && state.duration && now < state.duration * 0.1) {
      counted = false;
      listened = 0;
    }
    set({ position: now });
    checkFinished();
    checkSleep();

    if (!audio.paused) {
      const time = Date.now();
      if (time - sentAt > 15000) save(true);
      else if (time - savedAt > 3000) save();
    }
  });

  audio.addEventListener('seeking', () => {
    lastTime = null;
  });
  audio.addEventListener('seeked', () => {
    if (!audio) return;
    lastTime = audio.currentTime;
    set({ position: audio.currentTime });
    updateMediaPosition();
  });
  audio.addEventListener('progress', () => {
    if (!audio || !audio.buffered.length) return;
    let end = 0;
    for (let i = 0; i < audio.buffered.length; i += 1) {
      if (audio.buffered.start(i) <= audio.currentTime + 1) end = Math.max(end, audio.buffered.end(i));
    }
    set({ buffered: end });
  });
  audio.addEventListener('playing', () => {
    set({ status: 'playing' });
    updateMediaPosition();
  });
  audio.addEventListener('waiting', () => {
    if (wantsToPlay) set({ status: 'loading' });
  });
  audio.addEventListener('pause', () => {
    if (!audio || audio.ended || state.status === 'error') return;
    wantsToPlay = false;
    set({ status: 'paused' });
    save(true);
    updateMediaPosition();
  });
  audio.addEventListener('ended', handleEnded);
  audio.addEventListener('error', () => {
    if (!state.sermon || !audio?.getAttribute('src')) return;
    startAt = state.position;
    // The copy on this device can't be read: stream it instead.
    if (audio.src.startsWith('blob:') && navigator.onLine) {
      audio.src = state.sermon.audio_url!;
      if (wantsToPlay) void start();
      return;
    }
    set({ status: 'error' });
  });

  setUpMediaKeys();
  return audio;
};

const checkFinished = (): void => {
  const { sermon, position, duration } = state;
  if (!sermon || !duration || counted) return;
  if (position >= duration * FINISHED_AT && listened >= duration * HEARD_AT_LEAST) {
    counted = true;
    countPlay(sermon.id, listened);
  }
};

function handleEnded(): void {
  const { sermon, duration, sleep, autoNext } = state;
  if (!sermon) return;
  set({ position: duration });
  checkFinished();

  // The next time through starts from the beginning.
  listened = 0;
  counted = false;
  lastTime = null;
  wantsToPlay = false;
  set({ position: 0, status: 'paused' });
  save(true);

  if (sleep?.kind === 'end') {
    set({ sleep: null });
    return;
  }
  if (state.seriesPlay) goOn();
  else if (autoNext && nextUp(1)) void playMessage(nextUp(1)!);
}

/* ---------- Series ---------- */

const seriesOf = (sermon: Sermon, library: Sermon[]): Sermon[] =>
  sermon.series ? inOrder(library.filter((other) => other.series?.id === sermon.series!.id)) : [];

const findSeries = async (sermon: Sermon): Promise<void> => {
  // A guest has one message, not the series around it.
  if (!sermon.series || isGuest()) return;
  let library: Sermon[] = [];
  try {
    library = JSON.parse(localStorage.getItem(LIBRARY_CACHE_KEY) || '[]');
  } catch {
    // ignore
  }
  if (!library.some((other) => other.id === sermon.id)) {
    library = (await fetchSermons({ series_id: sermon.series.id })).data;
  }
  if (state.sermon?.id === sermon.id) {
    set({ series: seriesOf(sermon, library) });
    updateMediaKeys();
  }
};

/** The message before (-1) or after (1) this one in its series. */
export const neighbour = (step: 1 | -1, player: PlayerState = state): Sermon | null => {
  const index = player.series.findIndex((other) => other.id === player.sermon?.id);
  return index === -1 ? null : player.series[index + step] ?? null;
};

/** The nearest part that can play in that direction, and the parts on the way that can't. */
const nearest = (step: 1 | -1, player: PlayerState): { sermon: Sermon | null; passed: SeriesPart[] } => {
  const parts = withGaps(player.series);
  const passed: SeriesPart[] = [];
  const at = parts.findIndex((part) => part.sermon?.id === player.sermon?.id);
  for (let i = at + step; at !== -1 && i >= 0 && i < parts.length; i += step) {
    const { sermon } = parts[i];
    if (sermon && canPlayNow(sermon)) return { sermon, passed: step === 1 ? passed : passed.reverse() };
    passed.push(parts[i]);
  }
  return { sermon: null, passed };
};

/**
 * What the previous and next buttons lead to. While a series plays that is the
 * nearest part that can play; for a message on its own it is only the part right beside it.
 */
export const nextUp = (step: 1 | -1, player: PlayerState = state): Sermon | null => {
  if (player.seriesPlay) return nearest(step, player).sermon;
  const other = neighbour(step, player);
  return other && canPlayNow(other) ? other : null;
};

const goTo = (step: 1 | -1): void => {
  const { sermon, passed } = nearest(step, state);
  if (!sermon) return;
  void playMessage(sermon, state.seriesPlay?.fromStart ? 0 : undefined);
  if (passed.length) set({ passed: { parts: passed, atEnd: false } });
};

/** A part has ended while a series plays: on to the next one, saying which parts it goes past. */
function goOn(): void {
  const { sermon, passed } = nearest(1, state);
  if (sermon) {
    goTo(1);
    return;
  }
  keepSeriesPlay(null);
  set({ seriesPlay: null, passed: passed.length ? { parts: passed, atEnd: true } : null });
}

const keepSeriesPlay = (play: PlayerState['seriesPlay']): void => {
  const key = SERIES_KEY + currentOwner();
  try {
    if (play && state.sermon?.series) localStorage.setItem(key, JSON.stringify({ ...play, id: state.sermon.series.id }));
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

/** Plays a series part by part, starting with `first`. */
export const playSeries = (sermons: Sermon[], first: Sermon, options: { fromStart: boolean }): void => {
  if (!canPlayNow(first)) return;
  const parts = withGaps(sermons);
  const before = options.fromStart ? parts.slice(0, parts.findIndex((part) => part.sermon?.id === first.id)) : [];
  void playMessage(first, options.fromStart ? 0 : undefined);
  const seriesPlay = { fromStart: options.fromStart };
  set({ series: sermons, seriesPlay, passed: before.length ? { parts: before, atEnd: false } : null });
  keepSeriesPlay(seriesPlay);
  updateMediaKeys();
};

export const dismissPassed = (): void => set({ passed: null });

/* ---------- Controls ---------- */

/** The copy on this device when there is one, otherwise the stream. */
const sourceOf = (sermon: Sermon): string => localAudio(sermon.id) ?? sermon.audio_url!;

const load = (sermon: Sermon, from?: number): void => {
  const player = element();
  if (state.sermon) save(true);
  // Choosing another part of the same series carries on from there; anything else ends the series.
  const sameSeries = Boolean(sermon.series && state.sermon?.series?.id === sermon.series.id);

  const record = getRecord(sermon.id);
  const resume = from ?? resumePoint(record);
  listened = resume > 0 ? record.listened : 0;
  counted = resume > 0 ? record.counted : false;
  lastTime = null;
  startAt = resume;

  set({
    sermon,
    status: 'paused',
    position: resume,
    duration: sermon.audio_duration_seconds || record.duration || 0,
    buffered: 0,
    series: sameSeries ? state.series : [],
    seriesPlay: sameSeries ? state.seriesPlay : null,
    passed: null,
    resumedFrom: null,
  });
  if (!sameSeries) keepSeriesPlay(null);
  player.src = sourceOf(sermon);
  player.playbackRate = state.speed;
  player.volume = state.volume;
  try {
    localStorage.setItem(LAST_KEY + currentOwner(), JSON.stringify(sermon));
  } catch {
    // ignore
  }
  updateMediaInfo();
  void findSeries(sermon);
};

const start = async (): Promise<void> => {
  const player = element();
  wantsToPlay = true;
  set({ status: 'loading' });
  try {
    await player.play();
    player.playbackRate = state.speed;
  } catch (error) {
    if ((error as DOMException).name === 'AbortError') return;
    wantsToPlay = false;
    if ((error as DOMException).name === 'NotAllowedError') set({ status: 'paused' });
    else {
      startAt = startAt || state.position;
      set({ status: 'error' });
    }
  }
};

/** Plays a message: from where the listener stopped, or from `from` seconds. */
export const playMessage = async (sermon: Sermon, from?: number): Promise<void> => {
  if (!hasStreamableAudio(sermon) || isOutsideShare(sermon.id)) return;
  if (state.sermon?.id === sermon.id && state.status !== 'error') {
    if (from !== undefined) seek(from);
    await start();
    return;
  }
  const resume = from ?? resumePoint(getRecord(sermon.id));
  load(sermon, resume);
  if (from === undefined && resume > 0) {
    window.clearTimeout(resumeTimer);
    set({ resumedFrom: resume });
    resumeTimer = window.setTimeout(() => set({ resumedFrom: null }), 8000);
  }
  await start();
};

export const pause = (): void => {
  wantsToPlay = false;
  audio?.pause();
  if (state.status === 'loading') set({ status: 'paused' });
};

export const togglePlay = (): void => {
  if (!state.sermon) return;
  if (state.status === 'error') void retry();
  else if (state.status === 'playing' || state.status === 'loading') pause();
  else void start();
};

export const retry = async (): Promise<void> => {
  if (!state.sermon) return;
  const from = state.position;
  const player = element();
  startAt = from;
  player.src = sourceOf(state.sermon);
  await start();
};

// Someone removed the file that is open: go on with the stream from the same place.
onDownloadRemoved((sermonId) => {
  if (state.sermon?.id !== sermonId || !audio?.src.startsWith('blob:')) return;
  const resume = state.status === 'playing' || state.status === 'loading';
  startAt = state.position;
  lastTime = null;
  audio.src = state.sermon.audio_url!;
  if (resume) void start();
});

export const seek = (seconds: number): void => {
  const player = element();
  const target = Math.max(0, Math.min(seconds, (state.duration || seconds + 1) - 0.5));
  if (player.readyState === 0) startAt = target;
  else player.currentTime = target;
  lastTime = null;
  set({ position: target, resumedFrom: null });
  save(state.status !== 'playing');
};

export const skip = (seconds: number): void => seek(state.position + seconds);

export const startOver = (): void => {
  listened = 0;
  counted = false;
  seek(0);
};

export const playNeighbour = (step: 1 | -1): void => {
  // Like most players, "previous" goes back to the start first.
  if (step === -1 && state.position > 5) {
    seek(0);
    return;
  }
  if (state.seriesPlay) {
    goTo(step);
    return;
  }
  const other = nextUp(step);
  if (other) void playMessage(other);
};

export const setSpeed = (speed: number): void => {
  if (audio) audio.playbackRate = speed;
  set({ speed });
  saveSettings();
  updateMediaPosition();
};

export const setVolume = (volume: number): void => {
  if (audio) audio.volume = volume;
  set({ volume });
  saveSettings();
};

export const setSubtitlesOn = (subtitlesOn: boolean): void => {
  set({ subtitlesOn });
  saveSettings();
};

export const setAutoNext = (autoNext: boolean): void => {
  set({ autoNext, ...(autoNext ? {} : { seriesPlay: null }) });
  if (!autoNext) keepSeriesPlay(null);
  saveSettings();
};

export const setExpanded = (expanded: boolean): void => set({ expanded });

/** Stops and puts the player away. The place is kept. */
export const closePlayer = (forget = true): void => {
  if (!state.sermon) return;
  save(true);
  window.clearInterval(sleepTicker);
  if (forget) {
    localStorage.removeItem(LAST_KEY + currentOwner());
    keepSeriesPlay(null);
  }
  set({ sermon: null, status: 'paused', position: 0, duration: 0, expanded: false, sleep: null, series: [], seriesPlay: null, passed: null, resumedFrom: null });
  wantsToPlay = false;
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
};

/** Brings back the last message, paused where it stopped, when the app opens again. */
export const restoreLast = async (): Promise<void> => {
  await downloadsReady;
  if (state.sermon) return;
  try {
    const sermon: Sermon | null = JSON.parse(localStorage.getItem(LAST_KEY + currentOwner()) || 'null');
    const playing: { id: number; fromStart: boolean } | null = JSON.parse(localStorage.getItem(SERIES_KEY + currentOwner()) || 'null');
    if (sermon && hasStreamableAudio(sermon) && resumePoint(getRecord(sermon.id)) > 0) {
      load(sermon);
      if (playing && playing.id === sermon.series?.id) {
        set({ seriesPlay: { fromStart: playing.fromStart } });
        keepSeriesPlay(state.seriesPlay);
      }
    }
  } catch {
    // ignore
  }
};

/** Another device may have gone further in the message that is waiting here. */
export const adoptNewerPlace = (): void => {
  const { sermon, status, position } = state;
  if (!sermon || status !== 'paused') return;
  const record = getRecord(sermon.id);
  if (Math.abs(record.position - position) > 5 && record.updatedAt > savedAt) {
    listened = record.listened;
    counted = record.counted;
    if (element().readyState === 0) startAt = record.position;
    else element().currentTime = record.position;
    set({ position: record.position });
  }
};

/* ---------- Sleep timer ---------- */

const FADE_SECONDS = 8;

function checkSleep(): void {
  const { sleep, volume } = state;
  if (sleep?.kind !== 'time' || !audio) return;
  const left = (sleep.endsAt - Date.now()) / 1000;
  if (left <= 0) {
    pause();
    audio.volume = volume;
    window.clearInterval(sleepTicker);
    set({ sleep: null });
  } else if (left < FADE_SECONDS) {
    audio.volume = Math.max(0, volume * (left / FADE_SECONDS));
  }
}

export const setSleep = (minutes: number | 'end' | null): void => {
  window.clearInterval(sleepTicker);
  if (audio) audio.volume = state.volume;
  if (minutes === null) set({ sleep: null });
  else if (minutes === 'end') set({ sleep: { kind: 'end' } });
  else {
    set({ sleep: { kind: 'time', endsAt: Date.now() + minutes * 60000 } });
    sleepTicker = window.setInterval(checkSleep, 1000);
  }
};

/* ---------- Lock screen, headphones and media keys ---------- */

const mediaSession = (): MediaSession | null => ('mediaSession' in navigator ? navigator.mediaSession : null);

const handle = (action: MediaSessionAction, handler: MediaSessionActionHandler | null): void => {
  try {
    mediaSession()?.setActionHandler(action, handler);
  } catch {
    // This browser doesn't know the action.
  }
};

function setUpMediaKeys(): void {
  handle('play', () => void start());
  handle('pause', pause);
  handle('stop', pause);
  handle('seekbackward', (details) => skip(-(details.seekOffset || BACK_SECONDS)));
  handle('seekforward', (details) => skip(details.seekOffset || FORWARD_SECONDS));
  handle('seekto', (details) => details.seekTime !== undefined && details.seekTime !== null && seek(details.seekTime));
}

function updateMediaKeys(): void {
  handle('nexttrack', nextUp(1) ? () => playNeighbour(1) : null);
  handle('previoustrack', nextUp(-1) ? () => playNeighbour(-1) : null);
}

function updateMediaInfo(): void {
  const session = mediaSession();
  const { sermon } = state;
  if (!session || !sermon || typeof MediaMetadata === 'undefined') return;
  const cover = coverFor(sermon) ?? '/images/logos/gkni-logo.png';
  session.metadata = new MediaMetadata({
    title: sermon.title,
    artist: sermon.speaker,
    album: sermon.series?.title ?? 'Gethsemane',
    artwork: [{ src: new URL(cover, window.location.origin).href, sizes: '512x512' }],
  });
  updateMediaKeys();
}

function updateMediaPosition(): void {
  const session = mediaSession();
  if (!session || !state.sermon) return;
  session.playbackState = state.status === 'playing' ? 'playing' : 'paused';
  if (!state.duration || !session.setPositionState) return;
  try {
    session.setPositionState({
      duration: state.duration,
      playbackRate: state.speed,
      position: Math.min(state.position, state.duration),
    });
  } catch {
    // ignore
  }
}

/* ---------- Leaving the page ---------- */

const saveBeforeLeaving = (): void => {
  if (state.sermon && state.position > 0) save(true, true);
};
window.addEventListener('pagehide', saveBeforeLeaving);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveBeforeLeaving();
  else void flushPlays();
});
