import type { Sermon } from '../services/sermonService';

/** Messages whose cover ships with the app, until Rooted keeps the covers itself. */
const BUNDLED_COVERS = new Set([2, 10, 20, 100, 107, 108, 123, 126, 141, 145]);

/** The picture for a message, or null when it has none. */
export const coverFor = (sermon: Pick<Sermon, 'id' | 'thumbnail_url'>): string | null =>
  BUNDLED_COVERS.has(sermon.id) ? `/images/covers/${sermon.id}.jpg` : sermon.thumbnail_url || null;

/** "PT 7: Warring With Prophecy PT 4" where the series is already shown, or the title for a message on its own. */
export const partTitle = (sermon: Pick<Sermon, 'title' | 'series' | 'series_part' | 'subtitle' | 'sub_part'>): string => {
  const spaced = (part?: string | null) => part?.replace(/^PT(\d)/, 'PT $1');
  const name = [sermon.subtitle, spaced(sermon.sub_part)].filter(Boolean).join(' ');
  return sermon.series && name ? [spaced(sermon.series_part), name].filter(Boolean).join(': ') : sermon.title;
};
