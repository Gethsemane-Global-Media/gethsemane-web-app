import { useEffect, useState } from 'react';
import { keepSubtitles, localSubtitles, subtitlesAddress } from './downloads';
import type { Sermon } from './sermonService';
import { isTestVersion } from '../utils/testVersion';

export interface SubtitleLine {
  start: number;
  end: number;
  text: string;
}

const cache = new Map<number, Promise<SubtitleLine[]>>();

const fetchLines = async (sermon: Sermon): Promise<SubtitleLine[]> => {
  const address = subtitlesAddress(sermon);
  if (!address) return [];
  try {
    const response = await fetch(address);
    if (!response.ok) return [];
    const fixes = isTestVersion ? JSON.parse(localStorage.getItem('testFixes') || '{}')[sermon.id] ?? {} : {};
    const lines: SubtitleLine[] = ((await response.json()).segments ?? []).map((line: SubtitleLine) => ({ ...line, text: fixes[line.start] ?? line.text }));
    keepSubtitles(sermon.id, lines);
    return lines;
  } catch (error) {
    // Offline: a downloaded message has its subtitles with it.
    const kept = localSubtitles(sermon.id);
    if (kept) return kept;
    throw error;
  }
};

const load = (sermon: Sermon): Promise<SubtitleLine[]> => {
  const known = cache.get(sermon.id);
  if (known) return known;
  const lines = fetchLines(sermon).catch(() => {
    cache.delete(sermon.id);
    return [];
  });
  cache.set(sermon.id, lines);
  return lines;
};

export const useSubtitles = (sermon: Sermon | null): SubtitleLine[] => {
  const [found, setFound] = useState<{ id: number; lines: SubtitleLine[] } | null>(null);
  useEffect(() => {
    if (!sermon) return undefined;
    let current = true;
    void load(sermon).then((lines) => current && setFound({ id: sermon.id, lines }));
    return () => {
      current = false;
    };
  }, [sermon]);
  return sermon && found?.id === sermon.id ? found.lines : [];
};

/** Index of the line being spoken at `time`, or of the last one before it; -1 before the first. */
export const lineAt = (lines: SubtitleLine[], time: number): number => {
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].start <= time) {
      result = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return result;
};
