import { useCallback } from 'react';
import { Bookmark } from '../types';
import { BIBLE_BOOKS_LIST } from '../data/bibleBooks';
import { storedValue } from '../utils/storedValue';

const LEGACY_BOOKMARKS_KEY = 'behold-bookmarks';
type Place = Pick<Bookmark, 'book' | 'chapter' | 'verse'>;

const bookmarkStore = storedValue<Bookmark[]>('gethsemane-bookmarks', (saved) => {
  if (Array.isArray(saved)) return saved;
  try {
    const legacy = JSON.parse(window.localStorage.getItem(LEGACY_BOOKMARKS_KEY) ?? 'null');
    return Array.isArray(legacy) ? legacy : [];
  } catch {
    return [];
  }
});

const isSame = (a: Place, b: Place) => a.book === b.book && a.chapter === b.chapter && a.verse === b.verse;

/** Sorts verses the way they stand in the Bible. */
export const inBibleOrder = (a: Place, b: Place): number =>
  BIBLE_BOOKS_LIST.indexOf(a.book) - BIBLE_BOOKS_LIST.indexOf(b.book) || a.chapter - b.chapter || a.verse - b.verse;

export const useBookmarks = (): [
  Bookmark[],
  (bookmark: Bookmark) => void,
  (bookmark: Place) => void,
  (bookmark: Place) => boolean
] => {
  const bookmarks = bookmarkStore.use();

  const addBookmark = useCallback((bookmark: Bookmark) => {
    const saved = bookmarkStore.get();
    if (!saved.some((item) => isSame(item, bookmark))) {
      bookmarkStore.set([...saved, bookmark].sort(inBibleOrder));
    }
  }, []);

  const removeBookmark = useCallback((bookmark: Place) => {
    bookmarkStore.set(bookmarkStore.get().filter((item) => !isSame(item, bookmark)));
  }, []);

  const isBookmarked = useCallback(
    (bookmark: Place) => bookmarks.some((item) => isSame(item, bookmark)),
    [bookmarks]
  );

  return [bookmarks, addBookmark, removeBookmark, isBookmarked];
};
