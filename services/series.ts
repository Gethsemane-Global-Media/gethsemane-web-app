import type { ListeningRecord } from './listeningStore';
import { resumePoint } from './listeningStore';
import { isDownloaded } from './downloads';
import { Sermon, hasStreamableAudio } from './sermonService';

/** One place in a series. A place without a message is a part the library doesn't have. */
export interface SeriesPart {
  key: string;
  label: string;
  sermon?: Sermon;
}

export interface Series {
  id: number;
  title: string;
  parts: SeriesPart[];
  sermons: Sermon[];
}

const numberIn = (part?: string | null): number | null => {
  const match = part?.match(/\d+/);
  return match ? Number(match[0]) : null;
};

/** "PT7" -> "PT 7" */
export const partLabel = (sermon: Sermon): string => sermon.series_part?.replace(/^PT(\d)/, 'PT $1') ?? '';

/** "PT2" comes before "PT3", and "Cont." after the part it continues. */
const subOrder = (sermon: Sermon): number => (!sermon.sub_part ? 0 : numberIn(sermon.sub_part) ?? 1000);

/** The messages of one series from its first part to its last. */
export const inOrder = (sermons: Sermon[]): Sermon[] =>
  [...sermons].sort(
    (a, b) =>
      (numberIn(a.series_part) ?? Number.MAX_SAFE_INTEGER) - (numberIn(b.series_part) ?? Number.MAX_SAFE_INTEGER) ||
      subOrder(a) - subOrder(b) ||
      (a.date_preached ?? '').localeCompare(b.date_preached ?? '') ||
      a.id - b.id
  );

/** The parts in order, with a place kept for each number the library is missing. */
export const withGaps = (ordered: Sermon[]): SeriesPart[] => {
  const parts: SeriesPart[] = [];
  let expected = 1;
  ordered.forEach((sermon) => {
    const number = numberIn(sermon.series_part);
    if (number !== null) {
      const word = /^day/i.test(sermon.series_part ?? '') ? 'Day' : 'PT';
      for (; expected < number; expected += 1) parts.push({ key: `missing-${expected}`, label: `${word} ${expected}` });
      expected = number + 1;
    }
    parts.push({ key: String(sermon.id), label: partLabel(sermon), sermon });
  });
  return parts;
};

export const allSeries = (library: Sermon[]): Series[] => {
  const groups = new Map<number, Sermon[]>();
  library.forEach((sermon) => {
    if (sermon.series) groups.set(sermon.series.id, [...(groups.get(sermon.series.id) ?? []), sermon]);
  });
  const newest = (series: Series) => series.sermons.reduce((date, s) => ((s.date_preached ?? '') > date ? s.date_preached! : date), '');
  return [...groups.entries()]
    .map(([id, sermons]) => {
      const ordered = inOrder(sermons);
      return { id, title: ordered[0].series!.title, sermons: ordered, parts: withGaps(ordered) };
    })
    .sort((a, b) => newest(b).localeCompare(newest(a)));
};

/** Can it start right now: from this device, or streamed while there is a connection. */
export const canPlayNow = (sermon: Sermon): boolean =>
  hasStreamableAudio(sermon) && (isDownloaded(sermon.id) || navigator.onLine);

/** Where to carry on in a series: the part someone stopped in, or the one after the last they finished. */
export const placeInSeries = (
  sermons: Sermon[],
  records: Record<number, ListeningRecord>
): { sermon: Sermon; from: number; started: boolean } | null => {
  const playable = sermons.filter(canPlayNow);
  if (!playable.length) return null;
  const latest = sermons
    .filter((sermon) => records[sermon.id]?.updatedAt)
    .sort((a, b) => records[b.id].updatedAt - records[a.id].updatedAt)[0];
  if (!latest) return { sermon: playable[0], from: 0, started: false };

  const from = records[latest.id].counted ? 0 : resumePoint(records[latest.id]);
  if (from > 0 && canPlayNow(latest)) return { sermon: latest, from, started: true };
  const finished = records[latest.id].played || from > 0;
  const next = sermons.slice(sermons.indexOf(latest) + (finished ? 1 : 0)).find(canPlayNow);
  return next ? { sermon: next, from: resumePoint(records[next.id] ?? { ...records[latest.id], position: 0 }), started: true } : { sermon: playable[0], from: 0, started: false };
};

const labelsOf = (parts: SeriesPart[]): string[] => [...new Set(parts.map((part) => part.label || part.sermon?.title || 'A part'))];

/** ["PT 4", "PT 5", "PT 6", "PT 7"] -> "PT 4 to PT 7" */
export const listParts = (parts: SeriesPart[]): string => {
  const labels = labelsOf(parts);
  if (labels.length > 2) return `${labels[0]} to ${labels[labels.length - 1]}`;
  return labels.join(' and ');
};

/** Says which parts were passed over and why, so none is skipped without a word. */
export const whyPassed = (parts: SeriesPart[]): string => {
  const groups: [SeriesPart[], string, string][] = [
    [parts.filter((p) => p.sermon && !hasStreamableAudio(p.sermon)), 'isn’t in the app yet', 'aren’t in the app yet'],
    [parts.filter((p) => !p.sermon), 'is missing from the library', 'are missing from the library'],
    [parts.filter((p) => p.sermon && hasStreamableAudio(p.sermon)), 'isn’t on this device', 'aren’t on this device'],
  ];
  return groups
    .filter(([group]) => group.length)
    .map(([group, one, many]) => `${listParts(group)} ${labelsOf(group).length > 1 ? many : one}`)
    .join(', and ');
};
