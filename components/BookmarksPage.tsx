import React, { useState } from 'react';
import { inBibleOrder, useBookmarks } from '../hooks/useBookmarks';
import { deleteNote, highlights, highlightVerses, notes } from '../hooks/useReader';
import { HIGHLIGHT_COLORS } from '../data/readerThemes';
import { formatVerseNumbers } from '../utils/verses';
import { ArrowLeftIcon } from './icons/ArrowLeftIcon';

interface BookmarksPageProps {
  onNavigateBack: () => void;
  onNavigateToVerse: (book: string, chapter: number, verse: number) => void;
}

interface SavedItem {
  key: string;
  book: string;
  chapter: number;
  verse: number;
  verses?: number[];
  text: string;
  color?: string;
  onRemove: () => void;
}

type Tab = 'saved' | 'highlights' | 'notes';
const TABS: { value: Tab; label: string; empty: string }[] = [
  { value: 'saved', label: 'Saved', empty: 'You haven’t saved any verses yet.' },
  { value: 'highlights', label: 'Highlights', empty: 'You haven’t highlighted any verses yet.' },
  { value: 'notes', label: 'Notes', empty: 'You haven’t written any notes yet.' },
];

const BookmarksPage: React.FC<BookmarksPageProps> = ({ onNavigateBack, onNavigateToVerse }) => {
  const [tab, setTab] = useState<Tab>('saved');
  const [bookmarks, , removeBookmark] = useBookmarks();
  const savedHighlights = highlights.use();
  const savedNotes = notes.use();

  const lists: Record<Tab, SavedItem[]> = {
    saved: bookmarks.map((bookmark) => ({
      ...bookmark,
      key: `${bookmark.book}-${bookmark.chapter}-${bookmark.verse}`,
      onRemove: () => removeBookmark(bookmark),
    })),
    highlights: [...savedHighlights].sort(inBibleOrder).map((highlight) => ({
      ...highlight,
      key: `${highlight.book}-${highlight.chapter}-${highlight.verse}`,
      color: HIGHLIGHT_COLORS[highlight.color]?.value,
      onRemove: () => highlightVerses([highlight], null),
    })),
    notes: [...savedNotes].sort(inBibleOrder).map((note) => ({
      ...note,
      key: note.id,
      onRemove: () => deleteNote(note.id),
    })),
  };
  const items = lists[tab];

  return (
    <div className="flex-grow flex flex-col h-screen">
      <header className="flex items-center px-6 pt-4 pb-2 shrink-0">
        <button onClick={onNavigateBack} className="text-brand-primary p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors cursor-pointer" aria-label="Go back">
          <ArrowLeftIcon />
        </button>
      </header>
      <main className="flex-grow px-6 pb-32 overflow-y-auto lg:pb-12">
        <h1 className="text-3xl font-bold text-brand-dark">My verses</h1>
        <div className="mt-5 flex gap-2">
          {TABS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={`rounded-full px-4 py-2 text-sm font-semibold cursor-pointer ${tab === value ? 'bg-brand-dark text-white' : 'border border-gray-200 bg-white text-brand-dark'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {items.length > 0 ? (
          <div className="mt-6 space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 2xl:grid-cols-3 lg:gap-4">
            {items.map((item) => (
              <div key={item.key} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <button onClick={() => onNavigateToVerse(item.book, item.chapter, item.verse)} className="w-full text-left cursor-pointer">
                  <span className="flex items-center gap-2 font-semibold text-brand-dark">
                    {item.color && <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden="true" />}
                    {item.book} {item.chapter}:{formatVerseNumbers(item.verses ?? [item.verse])}
                  </span>
                  <span className="mt-2 block whitespace-pre-line text-brand-secondary text-base leading-relaxed">{item.text}</span>
                </button>
                <div className="text-right mt-2">
                  <button onClick={item.onRemove} className="text-sm text-red-600 hover:underline font-medium cursor-pointer">
                    {tab === 'notes' ? 'Delete note' : 'Remove'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-20 text-center text-brand-secondary">
            <p>{TABS.find(({ value }) => value === tab)?.empty}</p>
            <p className="mt-2 text-sm">Tap a verse in the Bible to begin.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookmarksPage;
