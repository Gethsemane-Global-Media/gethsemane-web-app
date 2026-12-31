import { READER_THEMES, ReaderTheme } from '../data/readerThemes';
import { BIBLE_VERSIONS } from '../data/bibleVersions';
import { Bookmark, Highlight, HighlightColor, Note } from '../types';
import { DEFAULT_WORDS_PER_MINUTE } from '../utils/planSchedule';
import { useIsDark } from './useAppearance';
import { storedValue } from '../utils/storedValue';

const asList = <T,>(saved: unknown): T[] => (Array.isArray(saved) ? (saved as T[]) : []);
type Place = Pick<Bookmark, 'book' | 'chapter' | 'verse'>;
const samePlace = (a: Place, b: Place) => a.book === b.book && a.chapter === b.chapter && a.verse === b.verse;

/** Null until someone picks a scheme: the Bible then follows the app's light or dark mode. */
export const readerThemeId = storedValue<string | null>('gethsemane-reader-theme', (saved) =>
  READER_THEMES.some((theme) => theme.id === saved) ? (saved as string) : null
);
export const useReaderTheme = (): ReaderTheme => {
  const isDark = useIsDark();
  const id = readerThemeId.use() ?? (isDark ? 'garden' : 'gethsemane');
  return READER_THEMES.find((theme) => theme.id === id) ?? READER_THEMES[0];
};

export const bibleVersion = storedValue('gethsemane-bible-version', (saved) =>
  BIBLE_VERSIONS.some((version) => version.short === saved) ? (saved as string) : BIBLE_VERSIONS[0].short
);

/** Words per minute, and whether the reader measured it, typed it or never set it. */
export interface ReadingSpeed {
  wordsPerMinute: number;
  source: 'default' | 'typed' | 'test';
}
export const MIN_SPEED = 40;
export const MAX_SPEED = 800;
export const readingSpeed = storedValue<ReadingSpeed>('gethsemane-reading-speed', (saved) => {
  const speed = saved as ReadingSpeed | null;
  return speed && speed.wordsPerMinute >= MIN_SPEED && speed.wordsPerMinute <= MAX_SPEED
    ? speed
    : { wordsPerMinute: DEFAULT_WORDS_PER_MINUTE, source: 'default' };
});

export const highlights = storedValue('gethsemane-highlights', (saved) => asList<Highlight>(saved));
export const highlightVerses = (verses: Bookmark[], color: HighlightColor | null) => {
  const others = highlights.get().filter((highlight) => !verses.some((verse) => samePlace(highlight, verse)));
  highlights.set(color ? [...others, ...verses.map((verse) => ({ ...verse, color }))] : others);
};

export const notes = storedValue('behold-notes', (saved) => asList<Note>(saved));
export const noteFor = (list: Note[], place: Place): Note | undefined =>
  list.find(
    (note) =>
      note.book === place.book &&
      note.chapter === place.chapter &&
      (note.verse === place.verse || !!note.verses?.includes(place.verse))
  );
export const saveNote = (verses: Bookmark[], text: string, existing?: Note) => {
  const now = new Date().toISOString();
  if (existing) {
    notes.set(notes.get().map((note) => (note.id === existing.id ? { ...note, text, updatedAt: now } : note)));
    return;
  }
  const { book, chapter, verse } = verses[0];
  notes.set([
    ...notes.get(),
    {
      id: `${book}-${chapter}-${verse}-${Date.now()}`,
      book,
      chapter,
      verse,
      verses: verses.length > 1 ? verses.map((item) => item.verse) : undefined,
      text,
      createdAt: now,
      updatedAt: now,
    },
  ]);
};
export const deleteNote = (id: string) => notes.set(notes.get().filter((note) => note.id !== id));
