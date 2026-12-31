import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  Component,
  ErrorInfo,
  ReactNode,
} from 'react';
import { SearchIcon } from './icons/SearchIcon';
import { CloseIcon } from './icons/CloseIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { PlayIcon } from './icons/PlayIcon';
import { PauseIcon } from './icons/PauseIcon';
import { EditIcon } from './icons/EditIcon';
import { BookmarkIcon } from './icons/BookmarkIcon';
import { useBookmarks } from '../hooks/useBookmarks';
import { highlights, noteFor, notes } from '../hooks/useReader';
import { versionLanguage } from '../data/bibleVersions';
import { useChapterSwipe } from '../hooks/useChapterSwipe';
import { highlightBackground } from '../data/readerThemes';
import { Bookmark } from '../types';
import { VerseSheet } from './reader/VerseSheet';
import { DisplaySheet } from './reader/DisplaySheet';
import { NoteSheet } from './reader/NoteSheet';
import { CompareSheet } from './reader/CompareSheet';
import { RevealHeader } from './RevealHeader';

interface ReaderPageErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ReaderPageErrorBoundary extends Component<{
  children: ReactNode;
  fallback?: ReactNode;
}, ReaderPageErrorBoundaryState> {
  
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ReaderPageErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ReaderPage Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex-grow flex flex-col h-screen bg-brand-bg items-center justify-center p-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-brand-primary mb-4">Something went wrong</h2>
            <p className="text-brand-secondary mb-6">An error occurred while loading the Bible reader.</p>
            <button 
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-6 py-3 bg-brand-dark text-white rounded-lg hover:bg-brand-primary transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

interface SearchResult {
  version: string;
  book: string;
  chapter: number;
  verse: string;
  text: string;
}

/** Where the reader is in today's plan reading. */
export interface PlanProgress {
  /** Counted from 1. */
  position: number;
  total: number;
  title?: string;
  /** Set when only some verses of the chapter belong to the plan. */
  excerpt?: string;
  isWholeChapterShown: boolean;
  onToggleWholeChapter: () => void;
  onClose: () => void;
}

interface ReaderPageProps {
  currentBook: string;
  currentChapter: number;
  currentVersion: string;
  isLoadingChapter: boolean;
  parsedVerses: { number: string; text: string }[];
  isLoadingSearch: boolean;
  searchResults: SearchResult[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  performSearch: () => void;
  handleCancelSearch: () => void;
  handleResultClick: (result: SearchResult) => void;
  handlePrevChapter: () => void;
  handleNextChapter: () => void;
  highlightText: (text: string, highlight: string) => string;
  isSearching: boolean;
  onSearchingChange: (isSearching: boolean) => void;
  onOpenVersionSelector: () => void;
  onOpenReferenceSelector: () => void;
  scrollToVerse: number | null;
  onScrolledToVerse: () => void;
  plan?: PlanProgress | null;
  canGoPrevChapter?: boolean;
  canGoNextChapter?: boolean;
}

const FONT_SIZE_KEY = 'behold-font-size';
const FONT_SIZES = ['text-base', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl'];

const TextSettingsIcon = () => (
  <span className="flex items-baseline font-semibold leading-none" aria-hidden="true">
    <span className="text-sm">A</span>
    <span className="text-xl">A</span>
  </span>
);

export default function ReaderPage({
  currentBook,
  currentChapter,
  currentVersion,
  isLoadingChapter,
  parsedVerses = [], // Add default empty array
  isLoadingSearch,
  searchResults,
  searchQuery,
  setSearchQuery,
  performSearch,
  handleCancelSearch,
  handleResultClick,
  handlePrevChapter,
  handleNextChapter,
  highlightText,
  isSearching,
  onSearchingChange,
  onOpenVersionSelector,
  onOpenReferenceSelector,
  scrollToVerse,
  onScrolledToVerse,
  plan = null,
  canGoPrevChapter = true,
  canGoNextChapter = true,
}: ReaderPageProps) {
  const [openSheet, setOpenSheet] = useState<'display' | 'note' | 'compare' | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [foundVerse, setFoundVerse] = useState<number | null>(null);
  const [, , , isBookmarked] = useBookmarks();
  const savedHighlights = highlights.use();
  const savedNotes = notes.use();

  const mainRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [fontSizeIndex, setFontSizeIndex] = useState(() => {
    try {
      const saved = parseInt(localStorage.getItem(FONT_SIZE_KEY) ?? '', 10);
      return FONT_SIZES[saved] ? saved : 1;
    } catch {
      return 1;
    }
  });

  useEffect(() => {
    localStorage.setItem(FONT_SIZE_KEY, fontSizeIndex.toString());
  }, [fontSizeIndex]);

  // One place for everything that belongs to a chapter, so a plan that goes from
  // one passage to another in the same chapter also starts at the top.
  const place = `${currentBook} ${currentChapter} ${plan?.position ?? ''}`;

  const selectedVerses = useMemo<Bookmark[]>(
    () =>
      parsedVerses
        .filter((verse) => selectedNumbers.includes(parseInt(verse.number, 10)))
        .map((verse) => ({
          book: currentBook,
          chapter: currentChapter,
          verse: parseInt(verse.number, 10),
          text: verse.text,
        })),
    [parsedVerses, selectedNumbers, currentBook, currentChapter]
  );
  const selectedNote = selectedVerses.map((verse) => noteFor(savedNotes, verse)).find(Boolean);

  const clearSelection = useCallback(() => {
    setSelectedNumbers([]);
    setOpenSheet(null);
  }, []);

  const toggleVerse = (number: number) =>
    setSelectedNumbers((previous) =>
      previous.includes(number) ? previous.filter((item) => item !== number) : [...previous, number]
    );

  // A new chapter starts at the top, with nothing selected.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    clearSelection();
    setFoundVerse(null);
  }, [place, clearSelection]);

  // Verses of another version have the same numbers but other words.
  useEffect(clearSelection, [currentVersion, clearSelection]);

  // Go to a chosen verse once its chapter is on the page. This happens once, so it
  // never pulls the page back while someone is already reading.
  useEffect(() => {
    if (scrollToVerse === null || isLoadingChapter || parsedVerses.length === 0) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`verse-${scrollToVerse}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFoundVerse(scrollToVerse);
      onScrolledToVerse();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [scrollToVerse, isLoadingChapter, parsedVerses, onScrolledToVerse]);

  const isLastInPlan = plan !== null && plan.position === plan.total;
  useChapterSwipe(
    mainRef,
    !isSearching && !isLoadingChapter && selectedNumbers.length === 0 && openSheet === null,
    // A swipe never finishes the day's reading; that takes the button.
    () => {
      if (canGoNextChapter && !isLastInPlan) handleNextChapter();
    },
    () => {
      if (canGoPrevChapter) handlePrevChapter();
    }
  );

  useEffect(() => {
    if (isSearching) searchInputRef.current?.focus();
  }, [isSearching]);

  useEffect(() => {
    return () => { if (speechSynthesis.speaking) speechSynthesis.cancel(); };
  }, [place]);

  const highlightedResults = useMemo(() => searchResults.map(r => ({ ...r, html: highlightText(r.text, searchQuery) })), [searchResults, searchQuery, highlightText]);
  const onSearchSubmit = useCallback((e: React.FormEvent) => { e.preventDefault(); performSearch(); }, [performSearch]);

  const language = versionLanguage(currentVersion);
  // An English voice can't read Yoruba, Hausa or Igbo, and few devices have a voice that can.
  const canListen = language === 'en' || speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith(language));

  const handleToggleAudio = useCallback(() => {
    if (isPlaying) {
      speechSynthesis.cancel();
      setIsPlaying(false);
    } else {
      if (speechSynthesis.speaking) speechSynthesis.cancel();
      
      // Add safety check for parsedVerses
      if (!parsedVerses || !Array.isArray(parsedVerses) || parsedVerses.length === 0) {
        console.warn('No verses available for audio playback');
        return;
      }
      
      const textToSpeak = parsedVerses.map(v => v.text).join(' ');
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = language;
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = (e) => { console.error('Speech error', e); setIsPlaying(false); };
      speechSynthesis.speak(utterance);
      setIsPlaying(true);
    }
  }, [isPlaying, parsedVerses, language]);

  const versionButton = (
    <button
      onClick={onOpenVersionSelector}
      className="rounded-full border border-reader-border bg-reader-surface px-4 py-1.5 text-sm font-semibold text-reader-muted cursor-pointer"
      aria-label={`Select Bible version, current is ${currentVersion}`}
    >
      {currentVersion}
    </button>
  );
  const displayButton = (
    <button onClick={() => setOpenSheet('display')} className="p-2 text-reader-accent cursor-pointer" aria-label="Color scheme and text size">
      <TextSettingsIcon />
    </button>
  );

  return (
    <div className="flex-grow flex flex-col h-screen bg-reader-bg text-reader-text">
      {isSearching ? (
        <header className="flex items-center p-6 h-20 shrink-0">
          <form role="search" onSubmit={onSearchSubmit} className="relative w-full">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-reader-muted pointer-events-none"><SearchIcon /></div>
            <input ref={searchInputRef} type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} aria-label={`Search in ${currentVersion}`} className="w-full pl-12 pr-12 py-3.5 bg-reader-surface text-reader-text rounded-full border border-reader-border focus:ring-2 focus:ring-reader-accent focus:outline-none text-lg" autoFocus />
            <button type="button" onClick={handleCancelSearch} className="absolute right-4 top-1/2 -translate-y-1/2 text-reader-muted p-1" aria-label="Close search"><CloseIcon /></button>
          </form>
        </header>
      ) : plan ? (
        <header className="shrink-0 px-4 pt-4 pb-4 lg:px-6">
          <div className="flex items-center gap-2">
            <button onClick={plan.onClose} className="-ml-2 p-2 text-reader-muted cursor-pointer" aria-label="Leave plan reading">
              <CloseIcon size={22} aria-label="" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-semibold text-reader-accent">
                {currentBook} {currentChapter}{plan.excerpt ? `:${plan.excerpt}` : ''}
              </h1>
              {plan.title && <p className="truncate text-sm text-reader-muted">{plan.title}</p>}
            </div>
            {displayButton}
            {versionButton}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-reader-border overflow-hidden">
              <div
                className="h-full bg-reader-accent rounded-full transition-all duration-300"
                style={{ width: `${Math.round((plan.position / plan.total) * 100)}%` }}
              />
            </div>
            <span className="text-xs text-reader-muted">{plan.position} of {plan.total}</span>
          </div>
        </header>
      ) : null}

      <main ref={mainRef} style={{ touchAction: 'pan-y pinch-zoom' }} className={`flex-grow px-4 py-6 lg:px-6 overflow-y-auto ${selectedVerses.length > 0 ? 'pb-80' : 'pb-48 lg:pb-32'}`}>
        {isSearching ? (
          <>
            {isLoadingSearch && <div className="text-center py-10 text-reader-muted">Searching…</div>}
            {!isLoadingSearch && (
              <div className="space-y-4">
                {searchResults.length > 0 && <p aria-live="polite" className="text-reader-muted text-sm mb-4">Found {searchResults.length} result{searchResults.length > 1 ? 's' : ''} for “{searchQuery}”</p>}
                {highlightedResults.map((result, index) => (
                  <button key={`${result.book}-${result.chapter}-${result.verse}-${index}`} onClick={() => handleResultClick(result)} className="w-full text-left bg-reader-surface p-4 rounded-xl border border-reader-border cursor-pointer">
                    <p className="font-semibold text-reader-text">{result.book} {result.chapter}:{result.verse}</p>
                    <p className="mt-2 text-reader-muted text-base leading-relaxed" lang={language} dangerouslySetInnerHTML={{ __html: result.html }} />
                  </button>
                ))}
                {searchQuery && searchResults.length === 0 && <p className="text-center py-10 text-reader-muted">No results found.</p>}
              </div>
            )}
          </>
        ) : (
          <div className="relative">
            {!plan && (
              <RevealHeader className="-top-3 mb-6" backdrop="-inset-x-4 lg:-inset-x-6 -inset-y-3 bg-reader-bg">
                <div className="flex justify-between items-center gap-2">
                  <button onClick={onOpenReferenceSelector} className="flex min-w-0 items-center gap-2 text-2xl font-medium text-reader-accent cursor-pointer" aria-label={`Select book and chapter, current is ${currentBook} ${currentChapter}`}>
                    <span className="truncate">{currentBook} {currentChapter}</span>
                    <span className="shrink-0"><ChevronDownIcon /></span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {versionButton}
                    {displayButton}
                    <button onClick={() => onSearchingChange(true)} className="p-2.5 bg-reader-surface rounded-full border border-reader-border text-reader-accent cursor-pointer" aria-label="Search Bible"><SearchIcon size={20} /></button>
                  </div>
                </div>
              </RevealHeader>
            )}
            
            {isLoadingChapter ? (
                <div className="text-center py-10 text-reader-muted">
                    <div className="animate-pulse space-y-4 py-1">
                      <div className="h-4 bg-reader-border rounded w-3/4 mx-auto"></div>
                      <div className="h-4 bg-reader-border rounded w-5/6 mx-auto"></div>
                      <div className="h-4 bg-reader-border rounded w-4/5 mx-auto"></div>
                      <div className="h-4 bg-reader-border rounded w-5/6 mx-auto"></div>
                    </div>
                    <p className="mt-4">Loading chapter...</p>
                </div>
            ) : (
                <div className={`space-y-1 ${FONT_SIZES[fontSizeIndex]}`}>
                {parsedVerses.length > 0 ? (
                    parsedVerses.map((verse) => {
                        const number = parseInt(verse.number, 10);
                        // Messages such as "not available" have no verse number.
                        if (Number.isNaN(number)) return <p key={verse.number}>{verse.text}</p>;
                        const versePlace = { book: currentBook, chapter: currentChapter, verse: number };
                        const isSelected = selectedNumbers.includes(number);
                        const color = savedHighlights.find(
                          (item) => item.book === currentBook && item.chapter === currentChapter && item.verse === number
                        )?.color;
                        return (
                          <div
                            key={verse.number}
                            id={`verse-${verse.number}`}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() => toggleVerse(number)}
                            onKeyDown={(event) => {
                              if (event.key !== 'Enter' && event.key !== ' ') return;
                              event.preventDefault();
                              toggleVerse(number);
                            }}
                            className={`reader-verse flex items-start gap-1.5 px-0.5 py-1 cursor-pointer ${foundVerse === number ? 'reader-found' : ''}`}
                          >
                            <span className="min-w-[1.1rem] pt-1 text-xs font-bold text-reader-muted shrink-0 select-none">
                              {verse.number}
                            </span>
                            <span className="flex-1 leading-relaxed">
                              <span lang={language} className="reader-verse-text" style={color && { background: highlightBackground(color) }}>
                                {verse.text}
                              </span>
                            </span>
                            {isBookmarked(versePlace) && (
                              <span className="text-reader-accent shrink-0 pt-1.5"><BookmarkIcon size={14} isFilled aria-label="Saved" /></span>
                            )}
                            {noteFor(savedNotes, versePlace) && (
                              <span className="text-reader-accent shrink-0 pt-1.5" title="Note"><EditIcon size={14} /></span>
                            )}
                          </div>
                        );
                    })
                ) : <p>Chapter text not available or content is not in verse format.</p>}
                </div>
            )}

            {plan && !isLoadingChapter && (
              <div className="mt-8 space-y-3">
                {plan.excerpt && (
                  <button onClick={plan.onToggleWholeChapter} className="w-full py-3 text-sm font-semibold text-reader-accent underline cursor-pointer">
                    {plan.isWholeChapterShown ? `Show only verses ${plan.excerpt}` : `Read all of ${currentBook} ${currentChapter}`}
                  </button>
                )}
                <button onClick={handleNextChapter} className="w-full rounded-full bg-reader-accent py-4 text-base font-semibold text-reader-on-accent cursor-pointer">
                  {isLastInPlan ? 'Finish today’s reading' : 'Next reading'}
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {!isSearching && selectedVerses.length === 0 && (
        <div className="fixed bottom-[calc(5.9rem+var(--player-space))] left-0 right-0 max-w-md mx-auto z-20 pointer-events-none lg:bottom-[calc(1rem+var(--player-space))] lg:left-64 lg:max-w-5xl">
          <div className="flex justify-between items-center px-5 py-2 pointer-events-auto lg:justify-center lg:gap-6">
            <button onClick={handlePrevChapter} disabled={!canGoPrevChapter} className="w-12 h-12 rounded-full bg-reader-surface border border-reader-border shadow-md flex items-center justify-center text-reader-accent disabled:opacity-40 cursor-pointer disabled:cursor-default" aria-label="Previous chapter"><ChevronLeftIcon /></button>
            <button onClick={handleToggleAudio} disabled={!canListen} className="w-12 h-12 rounded-full bg-reader-surface border border-reader-border shadow-md flex items-center justify-center text-reader-text cursor-pointer disabled:invisible" aria-label={isPlaying ? "Stop audio scripture" : "Play audio scripture"}>{isPlaying ? <PauseIcon /> : <PlayIcon />}</button>
            <button onClick={handleNextChapter} disabled={!canGoNextChapter || isLastInPlan} className="w-12 h-12 rounded-full bg-reader-surface border border-reader-border shadow-md flex items-center justify-center text-reader-accent disabled:opacity-40 cursor-pointer disabled:cursor-default" aria-label="Next chapter"><ChevronRightIcon /></button>
          </div>
        </div>
      )}

      {selectedVerses.length > 0 && openSheet === null && (
        <VerseSheet
          verses={selectedVerses}
          version={currentVersion}
          note={selectedNote}
          onClear={clearSelection}
          onOpenNote={() => setOpenSheet('note')}
          onCompare={() => setOpenSheet('compare')}
        />
      )}
      {selectedVerses.length > 0 && openSheet === 'note' && (
        <NoteSheet verses={selectedVerses} note={selectedNote} onClose={clearSelection} />
      )}
      {selectedVerses.length > 0 && openSheet === 'compare' && (
        <CompareSheet verses={selectedVerses} onClose={() => setOpenSheet(null)} />
      )}
      {openSheet === 'display' && (
        <DisplaySheet
          onClose={() => setOpenSheet(null)}
          fontSizeIndex={fontSizeIndex}
          fontSizeCount={FONT_SIZES.length}
          onFontSizeChange={setFontSizeIndex}
        />
      )}
    </div>
  );
}

// Export a wrapped version with error boundary
export function ReaderPageWithErrorBoundary(props: ReaderPageProps) {
  return (
    <ReaderPageErrorBoundary>
      <ReaderPage {...props} />
    </ReaderPageErrorBoundary>
  );
}
