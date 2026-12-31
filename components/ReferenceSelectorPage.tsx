import React, { useState, useMemo } from 'react';
import { BIBLE_BOOKS_LIST, BIBLE_CHAPTERS } from '../data/bibleBooks';
import { CHAPTER_VERSES } from '../data/bibleStats';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { CheckmarkFabIcon } from './icons/CheckmarkFabIcon';

interface ReferenceSelectorPageProps {
  onBack: () => void;
  onSelect: (book: string, chapter: number, verse: number | null) => void;
  initialBook: string;
  initialChapter: number;
}

const TabButton: React.FC<{ label: string; isActive: boolean; onClick: () => void }> = ({
  label,
  isActive,
  onClick,
}) => (
  <button
    onClick={onClick}
    className={`py-3 text-base font-medium transition-colors cursor-pointer ${
      isActive ? 'text-reader-text border-b-2 border-reader-accent' : 'text-reader-muted'
    }`}
    aria-pressed={isActive}
  >
    {label}
  </button>
);

const ReferenceSelectorPage: React.FC<ReferenceSelectorPageProps> = ({
  onBack,
  onSelect,
  initialBook,
  initialChapter,
}) => {
  const [activeTab, setActiveTab] = useState<'books' | 'chapters' | 'verses'>('books');
  const [selectedBook, setSelectedBook] = useState(initialBook);
  const [selectedChapter, setSelectedChapter] = useState(initialChapter);
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const totalChapters = useMemo(() => BIBLE_CHAPTERS[selectedBook] || 1, [selectedBook]);
  const chapterNumbers = useMemo(
    () => Array.from({ length: totalChapters }, (_, i) => i + 1),
    [totalChapters]
  );

  const totalVersesForChapter = CHAPTER_VERSES[selectedBook]?.[selectedChapter - 1] ?? 1;

  const verseNumbers = useMemo(
    () => Array.from({ length: totalVersesForChapter }, (_, i) => i + 1),
    [totalVersesForChapter]
  );

  const filteredBooks = useMemo(() => {
    if (!searchQuery.trim()) return BIBLE_BOOKS_LIST;
    const query = searchQuery.toLowerCase();
    return BIBLE_BOOKS_LIST.filter((book) => book.toLowerCase().includes(query));
  }, [searchQuery]);

  const handleConfirm = () => {
    onSelect(selectedBook, selectedChapter, selectedVerse);
  };

  const handleBookSelect = (book: string) => {
    setSelectedBook(book);
    setSelectedChapter(1);
    setSelectedVerse(null);
    setActiveTab('chapters');
  };

  const handleChapterSelect = (chapter: number) => {
    setSelectedChapter(chapter);
    setSelectedVerse(null);
    setActiveTab('verses');
  };

  const handleVerseSelect = (verse: number) => {
    setSelectedVerse(verse);
    // Instant navigate to verse upon clicking
    onSelect(selectedBook, selectedChapter, verse);
  };

  return (
    <div className="flex-grow flex flex-col h-full bg-reader-bg relative">
      <header className="relative flex items-center justify-center h-16 shrink-0 px-4">
        <button
          onClick={onBack}
          className="absolute left-4 text-reader-accent p-2 -ml-2 rounded-full transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <ChevronLeftIcon size={28} />
        </button>
        <h1 className="text-xl font-medium text-reader-text">References</h1>
      </header>

      {/* Tabs */}
      <div className="flex justify-center gap-10 px-6 border-b border-reader-border">
        <TabButton label="Books" isActive={activeTab === 'books'} onClick={() => setActiveTab('books')} />
        <TabButton
          label="Chapters"
          isActive={activeTab === 'chapters'}
          onClick={() => setActiveTab('chapters')}
        />
        <TabButton label="Verses" isActive={activeTab === 'verses'} onClick={() => setActiveTab('verses')} />
      </div>

      {activeTab === 'books' && (
        <div className="relative mx-6 mt-5 mb-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search books"
            className="w-full border border-reader-border rounded-xl py-3.5 pl-4 pr-10 text-reader-text focus:outline-none focus:ring-2 focus:ring-reader-accent/30 bg-reader-surface text-sm"
          />
          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-reader-muted pointer-events-none">
            <ChevronDownIcon size={20} />
          </div>
        </div>
      )}

      <main className="flex-grow overflow-y-auto px-6 pb-32 pt-4 lg:pb-12">
        {activeTab === 'books' && (
          <ul className="space-y-1">
            {filteredBooks.map((book) => (
              <li key={book}>
                <button
                  onClick={() => handleBookSelect(book)}
                  className={`w-full text-left py-3.5 px-3 rounded-xl text-lg transition-colors cursor-pointer ${
                    selectedBook === book
                      ? 'font-bold text-reader-text bg-reader-surface shadow-2xs'
                      : 'text-reader-text hover:bg-reader-surface'
                  }`}
                >
                  {book}
                </button>
              </li>
            ))}
            {filteredBooks.length === 0 && (
              <p className="text-center text-reader-muted py-8">No books found.</p>
            )}
          </ul>
        )}

        {activeTab === 'chapters' && (
          <div>
            <div className="mb-4 text-sm font-semibold text-reader-muted">
              {selectedBook} — Select Chapter
            </div>
            <div className="grid grid-cols-4 gap-3">
              {chapterNumbers.map((chapter) => (
                <button
                  key={chapter}
                  onClick={() => handleChapterSelect(chapter)}
                  className={`py-3 rounded-2xl text-lg font-medium text-center transition-all cursor-pointer ${
                    selectedChapter === chapter
                      ? 'bg-reader-accent text-reader-on-accent shadow-xs font-bold'
                      : 'bg-reader-surface text-reader-text border border-reader-border hover:border-reader-accent'
                  }`}
                >
                  {chapter}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'verses' && (
          <div>
            <div className="mb-4 text-sm font-semibold text-reader-muted">
              {selectedBook} {selectedChapter} — Select Verse
            </div>
            <div className="grid grid-cols-4 gap-3">
              {verseNumbers.map((verse) => (
                <button
                  key={verse}
                  onClick={() => handleVerseSelect(verse)}
                  className={`py-3 rounded-2xl text-lg font-medium text-center transition-all cursor-pointer ${
                    selectedVerse === verse
                      ? 'bg-reader-accent text-reader-on-accent shadow-xs font-bold'
                      : 'bg-reader-surface text-reader-text border border-reader-border hover:border-reader-accent'
                  }`}
                >
                  {verse}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Floating confirm button if user only chose chapter */}
      {activeTab === 'chapters' && (
        <div className="fixed bottom-[calc(6rem+var(--player-space))] right-6 z-10 lg:bottom-[calc(2rem+var(--player-space))] lg:right-10">
          <button
            onClick={handleConfirm}
            className="w-14 h-14 bg-reader-accent text-reader-on-accent rounded-full flex items-center justify-center shadow-lg hover:bg-opacity-90 transition-colors cursor-pointer"
            aria-label="Confirm selection"
            title="Go to chapter"
          >
            <CheckmarkFabIcon />
          </button>
        </div>
      )}
    </div>
  );
};

export default ReferenceSelectorPage;
