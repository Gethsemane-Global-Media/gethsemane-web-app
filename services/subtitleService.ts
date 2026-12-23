import { useEffect, useState } from 'react';
import { getApiBaseUrl } from '../utils/apiConfig';
import type { Sermon } from './sermonService';

export interface SubtitleLine {
  start: number;
  end: number;
  text: string;
}

const cache = new Map<number, Promise<SubtitleLine[]>>();

/** Netlify's test versions show sample subtitles that no one has published in Rooted yet. */
const isTestVersion = window.location.hostname.startsWith('deploy-preview-');

const fetchLines = async (sermon: Sermon): Promise<SubtitleLine[]> => {
  if (!sermon.has_subtitles) {
    if (!isTestVersion || sermon.id !== 145) return [];
    return (await (await fetch('/test-subtitles/145.json')).json()).segments;
  }
  const response = await fetch(`${getApiBaseUrl()}/sermons/${sermon.id}/subtitles`);
  if (!response.ok) return [];
  return (await response.json()).segments ?? [];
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
