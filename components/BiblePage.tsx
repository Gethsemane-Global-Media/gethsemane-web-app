import React, { useState, useMemo, useCallback, useEffect, ReactNode, Component, ErrorInfo } from 'react';
import { BIBLE_CHAPTERS, BIBLE_BOOKS_LIST } from '../data/bibleBooks';
import { bibleVersion } from '../hooks/useReader';
import { PlanReadingSession } from '../types';
import { formatPassage } from '../utils/planSchedule';
import { getBibleText, getChapterText, searchFullBible } from '../data/bibleTextManager';
import { ReaderPageWithErrorBoundary } from './ReaderPage';
import ReferencesPage from './ReferencesPage';
import ReferenceSelectorPage from './ReferenceSelectorPage';

interface SearchResult {
  version: string;
  book: string;
  chapter: number;
  verse: string;
  text: string;
}

interface BibleNavTarget {
    book: string;
    chapter: number;
    verse: number | null;
}

interface BiblePageProps {
    initialTarget: BibleNavTarget | null;
    onNavigationHandled: () => void;
    planReadingSession?: PlanReadingSession | null;
    onDailyReadingComplete?: () => void;
    onLeavePlanReading?: () => void;
}

// Error Boundary Component
class BiblePageErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
    constructor(props: { children: ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error('BiblePage error caught by boundary:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-brand-dark flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full text-center">
                        <h2 className="text-xl font-bold text-red-600 mb-4">Oops! Something went wrong</h2>
                        <p className="text-gray-700 mb-4">We're having trouble loading the Bible text.</p>
                        <button
                            onClick={() => this.setState({ hasError: false, error: null })}
                            className="bg-brand-primary text-white px-4 py-2 rounded hover:bg-brand-primary-dark transition-colors"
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

const LAST_READ_KEY = 'gethsemane-last-read';
const LEGACY_LAST_READ_KEY = 'behold-last-read';

const PLAN_PLACE_KEY = 'gethsemane-plan-place';

/** The same reading of the same plan, so someone who leaves halfway comes back to their place. */
const sessionKey = (session: PlanReadingSession) =>
    `${session.planId} ${session.passages.length} ${session.passages[0] ? formatPassage(session.passages[0]) : ''}`;

const savedPlace = (session: PlanReadingSession | null): number => {
    if (!session) return 0;
    try {
        const saved = JSON.parse(localStorage.getItem(PLAN_PLACE_KEY) ?? 'null');
        return saved?.key === sessionKey(session) && session.passages[saved.index] ? saved.index : 0;
    } catch {
        return 0;
    }
};

const parseChapterText = (chapterText: string): { number: string; text: string }[] => {
    if (!chapterText || typeof chapterText !== 'string') return [];
    
    try {
        const verses: { number: string; text: string }[] = [];
        const verseRegex = /{(\d+(?::\d+)?)}\s*([^]*?)(?=\s*{(\d+(?::\d+)?)}|$)/g;
        let match;
        
        while ((match = verseRegex.exec(chapterText)) !== null) {
            try {
                const verseNum = match[1].includes(':') ? match[1].split(':')[1] : match[1];
                const verseText = match[2] ? match[2].trim().replace(/\s+/g, ' ') : '';
                if (verseNum && verseText) {
                    verses.push({ number: verseNum, text: verseText });
                }
            } catch (parseError) {
                console.error('Error parsing individual verse:', parseError);
                continue;
            }
        }
        
        if (verses.length === 0 && chapterText.trim()) {
            return [{ number: '1', text: chapterText.trim() }];
        }
        
        return verses;
    } catch (error) {
        console.error('Error in parseChapterText:', error);
        return [{ number: '1', text: chapterText }];
    }
};


const BiblePage: React.FC<BiblePageProps> = ({
  initialTarget,
  onNavigationHandled,
  planReadingSession = null,
  onDailyReadingComplete,
  onLeavePlanReading,
}) => {
    const [planIndex, setPlanIndex] = useState(() => savedPlace(planReadingSession));
    const [isWholeChapterShown, setIsWholeChapterShown] = useState(false);
    const [ownBook, setCurrentBook] = useState<string>(() => {
        try { 
            const saved = localStorage.getItem(LAST_READ_KEY) || localStorage.getItem(LEGACY_LAST_READ_KEY); 
            if (saved) {
                const parsed = JSON.parse(saved);
                return parsed && typeof parsed === 'object' && parsed.book && BIBLE_BOOKS_LIST.includes(parsed.book) 
                    ? parsed.book 
                    : 'Genesis'; 
            }
            return 'Genesis'; 
        } catch { 
            return 'Genesis'; 
        }
    });
    const [ownChapter, setCurrentChapter] = useState<number>(() => {
        try { 
            const saved = localStorage.getItem(LAST_READ_KEY) || localStorage.getItem(LEGACY_LAST_READ_KEY); 
            if (saved) {
                const parsed = JSON.parse(saved);
                return parsed && typeof parsed === 'object' && parsed.chapter && typeof parsed.chapter === 'number' && parsed.chapter > 0
                    ? parsed.chapter 
                    : 1; 
            }
            return 1; 
        } catch { 
            return 1; 
        }
    });
    const currentVersion = bibleVersion.use();
    
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [isLoadingSearch, setIsLoadingSearch] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    
    const [isSelectingVersion, setIsSelectingVersion] = useState(false);
    const [isSelectingReference, setIsSelectingReference] = useState(false);
    const [scrollToVerse, setScrollToVerse] = useState<number | null>(null);

    const [parsedVerses, setParsedVerses] = useState<{ number: string; text: string }[]>([]);
    const [isLoadingChapter, setIsLoadingChapter] = useState(true);

    useEffect(() => {
        try {
            localStorage.setItem(LAST_READ_KEY, JSON.stringify({ book: ownBook, chapter: ownChapter }));
        } catch (error) {
            console.error("Could not save last read position:", error);
        }
    }, [ownBook, ownChapter]);

    // A plan has its own place and leaves the reader's place in the Bible alone.
    const passage = planReadingSession?.passages[planIndex] ?? null;
    const currentBook = passage?.book ?? ownBook;
    const currentChapter = passage?.chapter ?? ownChapter;

    useEffect(() => {
        setPlanIndex(savedPlace(planReadingSession));
        setIsWholeChapterShown(false);
    }, [planReadingSession]);

    const goToPassage = useCallback((index: number) => {
        if (!planReadingSession) return;
        setPlanIndex(index);
        setIsWholeChapterShown(false);
        try {
            localStorage.setItem(PLAN_PLACE_KEY, JSON.stringify({ key: sessionKey(planReadingSession), index }));
        } catch {
            // The place is only a convenience.
        }
    }, [planReadingSession]);

    useEffect(() => {
        if (initialTarget) {
            handleSelectReference(initialTarget.book, initialTarget.chapter, initialTarget.verse);
            onNavigationHandled();
        }
    }, [initialTarget, onNavigationHandled]);
    
    useEffect(() => {
        // Chapters can arrive out of order when someone moves on quickly.
        let isCurrent = true;
        const showVerses = (verses: { number: string; text: string }[]) => {
            if (isCurrent) setParsedVerses(verses);
        };
        const loadChapter = async () => {
            setIsLoadingChapter(true);
            try {
                // Validate inputs
                if (!currentVersion || !currentBook || !currentChapter || currentChapter < 1) {
                    throw new Error(`Invalid parameters: version=${currentVersion}, book=${currentBook}, chapter=${currentChapter}`);
                }

                // Try to load from API first
                const chapterText = await getChapterText(currentVersion, currentBook, currentChapter);
                let verses;
                if (chapterText && !chapterText.includes('not available')) {
                    verses = parseChapterText(chapterText);
                } else {
                    // Fallback to bundled text
                    console.log('Falling back to bundled Bible text');
                    const bibleData = getBibleText();
                    if (!bibleData) {
                        throw new Error('No Bible data available');
                    }
                    
                    const versionData = bibleData[currentVersion];
                    if (!versionData) {
                        throw new Error(`Version ${currentVersion} not found in bundled data`);
                    }
                    
                    const bookData = versionData[currentBook];
                    if (!bookData) {
                        throw new Error(`Book ${currentBook} not found in version ${currentVersion}`);
                    }
                    
                    const chapterTextBundled = bookData[currentChapter];
                    
                    if (chapterTextBundled) {
                        verses = parseChapterText(chapterTextBundled);
                    } else {
                        verses = [{ number: '!', text: `Text for ${currentBook} ${currentChapter} in ${currentVersion} is not available.` }];
                    }
                }
                showVerses(verses || []);
            } catch (error) {
                console.error('Error loading chapter:', error);
                // Fallback to bundled text on error
                try {
                    const bibleData = getBibleText();
                    if (bibleData) {
                        const versionData = bibleData[currentVersion];
                        if (versionData) {
                            const bookData = versionData[currentBook];
                            if (bookData) {
                                const chapterTextBundled = bookData[currentChapter];
                                if (chapterTextBundled) {
                                    const verses = parseChapterText(chapterTextBundled);
                                    showVerses(verses || []);
                                } else {
                                    showVerses([{ number: '!', text: `Chapter ${currentChapter} not found in ${currentBook}` }]);
                                }
                            } else {
                                showVerses([{ number: '!', text: `Book ${currentBook} not found` }]);
                            }
                        } else {
                            showVerses([{ number: '!', text: `Version ${currentVersion} not found` }]);
                        }
                    } else {
                        showVerses([{ number: '!', text: 'No Bible data available' }]);
                    }
                } catch (fallbackError) {
                    console.error('Fallback also failed:', fallbackError);
                    showVerses([{ number: '!', text: 'Failed to load Bible text' }]);
                }
            } finally {
                if (isCurrent) setIsLoadingChapter(false);
            }
        };
        loadChapter();
        return () => {
            isCurrent = false;
        };
    }, [currentBook, currentChapter, currentVersion]);

    const totalChapters = BIBLE_CHAPTERS[currentBook] || 1;

    const passages = planReadingSession?.passages ?? [];

    const handlePrevChapter = useCallback(() => {
        if (passage) {
            if (planIndex > 0) goToPassage(planIndex - 1);
            return;
        }
        if (currentChapter > 1) setCurrentChapter(currentChapter - 1);
    }, [passage, planIndex, goToPassage, currentChapter]);

    const handleNextChapter = useCallback(() => {
        if (passage) {
            if (planIndex < passages.length - 1) goToPassage(planIndex + 1);
            else onDailyReadingComplete?.();
            return;
        }
        if (currentChapter < totalChapters) setCurrentChapter(currentChapter + 1);
    }, [passage, passages.length, planIndex, goToPassage, currentChapter, totalChapters, onDailyReadingComplete]);

    const handleScrolledToVerse = useCallback(() => setScrollToVerse(null), []);

    const firstVerse = passage?.from;
    const lastVerse = passage?.to ?? passage?.from;
    const isExcerpt = firstVerse !== undefined && lastVerse !== undefined;
    const shownVerses = useMemo(() => {
        if (firstVerse === undefined || lastVerse === undefined || isWholeChapterShown) return parsedVerses;
        return parsedVerses.filter((verse) => {
            const number = parseInt(verse.number, 10);
            // NaN: a message such as "not available", which always shows.
            return Number.isNaN(number) || (number >= firstVerse && number <= lastVerse);
        });
    }, [parsedVerses, firstVerse, lastVerse, isWholeChapterShown]);

    const handleSelectReference = useCallback((book: string, chapter: number, verse: number | null) => {
        setCurrentBook(book);
        setCurrentChapter(chapter);
        setScrollToVerse(verse);
        setIsSelectingReference(false);
    }, []);

    const handleVersionSelect = useCallback((version: string) => {
        bibleVersion.set(version);
        setIsSelectingVersion(false);
    }, []);

    const performSearch = useCallback(async () => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            return;
        }
        setIsLoadingSearch(true);
        
        try {
            const results = await searchFullBible(currentVersion, searchQuery);
            setSearchResults(results);
        } catch (error) {
            console.error('Search error:', error);
            setSearchResults([]);
        } finally {
            setIsLoadingSearch(false);
        }
    }, [searchQuery, currentVersion]);

    const handleResultClick = useCallback((result: SearchResult) => {
        setCurrentBook(result.book);
        setCurrentChapter(result.chapter);
        setScrollToVerse(parseInt(result.verse, 10));
        setIsSearching(false);
        setSearchQuery('');
        setSearchResults([]);
    }, []);

    const highlightText = (text: string, highlight: string): string => {
        if (!highlight.trim()) return text;
        const regex = new RegExp(`(${highlight.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi');
        return text.replace(regex, `<strong class="bg-yellow-200 text-brand-dark">$1</strong>`);
    };

    const handleCancelSearch = useCallback(() => {
        setIsSearching(false);
        setSearchQuery('');
        setSearchResults([]);
    }, []);
    
    if (isSelectingVersion) {
      return <ReferencesPage currentVersion={currentVersion} onBack={() => setIsSelectingVersion(false)} onSelectVersion={handleVersionSelect} />;
    }
    
    if (isSelectingReference) {
        return <ReferenceSelectorPage onBack={() => setIsSelectingReference(false)} onSelect={handleSelectReference} initialBook={currentBook} initialChapter={currentChapter} />;
    }

    return (
        <>
            <ReaderPageWithErrorBoundary
                currentBook={currentBook}
                currentChapter={currentChapter}
                currentVersion={currentVersion}
                isLoadingChapter={isLoadingChapter}
                parsedVerses={shownVerses}
                isLoadingSearch={isLoadingSearch}
                searchResults={searchResults}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                performSearch={performSearch}
                handleCancelSearch={handleCancelSearch}
                handleResultClick={handleResultClick}
                handlePrevChapter={handlePrevChapter}
                handleNextChapter={handleNextChapter}
                highlightText={highlightText}
                isSearching={isSearching}
                onSearchingChange={setIsSearching}
                onOpenVersionSelector={() => setIsSelectingVersion(true)}
                onOpenReferenceSelector={() => setIsSelectingReference(true)}
                scrollToVerse={scrollToVerse}
                onScrolledToVerse={handleScrolledToVerse}
                plan={passage && {
                    position: planIndex + 1,
                    total: passages.length,
                    title: passage.title,
                    excerpt: isExcerpt
                        ? firstVerse === lastVerse ? `${firstVerse}` : `${firstVerse}-${lastVerse}`
                        : undefined,
                    isWholeChapterShown,
                    onToggleWholeChapter: () => setIsWholeChapterShown((shown) => !shown),
                    onClose: () => onLeavePlanReading?.(),
                }}
                canGoPrevChapter={passage ? planIndex > 0 : currentChapter > 1}
                canGoNextChapter={passage ? true : currentChapter < totalChapters}
            />
        </>
    );
};

// Safe wrapper component with error boundary
const BiblePageWithErrorBoundary: React.FC<BiblePageProps> = (props) => {
    return (
        <BiblePageErrorBoundary>
            <BiblePage {...props} />
        </BiblePageErrorBoundary>
    );
};

export default BiblePageWithErrorBoundary;