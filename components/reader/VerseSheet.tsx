import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, HighlightColor, Note } from '../../types';
import { HIGHLIGHT_COLORS } from '../../data/readerThemes';
import { highlightVerses, highlights } from '../../hooks/useReader';
import { useBookmarks } from '../../hooks/useBookmarks';
import { formatVerses, quoteVerses } from '../../utils/verses';
import { BookmarkIcon } from '../icons/BookmarkIcon';
import { CloseIcon } from '../icons/CloseIcon';
import { CopyIcon } from '../icons/CopyIcon';
import { EditIcon } from '../icons/EditIcon';
import ShareModal from '../ShareModal';

const UploadIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </svg>
);

const CompareIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="7.5" height="16" rx="1.5" />
    <rect x="13.5" y="4" width="7.5" height="16" rx="1.5" />
  </svg>
);

interface VerseSheetProps {
  verses: Bookmark[];
  version: string;
  note?: Note;
  onClear: () => void;
  onOpenNote: () => void;
  onCompare: () => void;
}

/**
 * What to do with the selected verses. The page behind it stays usable, so more
 * verses can be tapped while it is open.
 */
export const VerseSheet: React.FC<VerseSheetProps> = ({ verses, version, note, onClear, onOpenNote, onCompare }) => {
  const saved = highlights.use();
  const [, addBookmark, removeBookmark, isBookmarked] = useBookmarks();
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [isSharing, setIsSharing] = useState(false);

  const reference = formatVerses(verses);
  const quote = quoteVerses(verses, version);
  const allBookmarked = verses.every(isBookmarked);
  const usedColors = new Set(
    verses.map(
      (verse) =>
        saved.find((item) => item.book === verse.book && item.chapter === verse.chapter && item.verse === verse.verse)?.color
    )
  );

  useEffect(() => setCopyState('idle'), [quote]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSharing) onClear();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClear, isSharing]);

  const handleHighlight = (color: HighlightColor) => {
    // Tapping the color every selected verse already has takes it off again.
    const isOn = usedColors.size === 1 && usedColors.has(color);
    highlightVerses(verses, isOn ? null : color);
    onClear();
  };

  const handleBookmark = () => {
    verses.forEach(allBookmarked ? removeBookmark : addBookmark);
    onClear();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quote);
      setCopyState('copied');
      window.setTimeout(onClear, 900);
    } catch (error) {
      console.error('Could not copy the verses:', error);
      setCopyState('failed');
    }
  };

  const actions = [
    {
      label: copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Not copied' : 'Copy',
      icon: <CopyIcon size={22} aria-label="" />,
      onClick: handleCopy,
    },
    { label: 'Share', icon: <UploadIcon />, onClick: () => setIsSharing(true) },
    {
      label: allBookmarked ? 'Saved' : 'Save',
      icon: <BookmarkIcon size={22} isFilled={allBookmarked} aria-label="" />,
      onClick: handleBookmark,
      isOn: allBookmarked,
    },
    { label: note ? 'Edit note' : 'Note', icon: <EditIcon size={22} />, onClick: onOpenNote, isOn: !!note },
    { label: 'Compare', icon: <CompareIcon />, onClick: onCompare },
  ];

  return (
    <>
      <section
        aria-label="Selected verses"
        className="reader-sheet fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md rounded-t-[28px] border border-b-0 border-reader-border bg-reader-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 text-reader-text shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.35)] lg:left-64 lg:max-w-xl"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-base font-semibold" aria-live="polite">
            {reference} <span className="font-normal text-reader-muted">{version}</span>
          </p>
          <button onClick={onClear} className="-mr-1 shrink-0 p-2 text-reader-muted cursor-pointer" aria-label="Clear selection">
            <CloseIcon size={20} aria-label="" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3" role="group" aria-label="Highlight">
          {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((color) => {
            const isOn = usedColors.has(color);
            const { name, value } = HIGHLIGHT_COLORS[color];
            return (
              <button
                key={color}
                onClick={() => handleHighlight(color)}
                aria-pressed={isOn}
                aria-label={`${name} highlight`}
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#222735] cursor-pointer"
                style={{ background: value, boxShadow: isOn ? '0 0 0 2px var(--reader-surface), 0 0 0 4px var(--reader-text)' : undefined }}
              >
                {isOn && <CloseIcon size={18} aria-label="" />}
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-5 border-t border-reader-border pt-3">
          {actions.map(({ label, icon, onClick, isOn }) => (
            <button
              key={label}
              onClick={onClick}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-xs font-medium cursor-pointer ${isOn ? 'text-reader-accent' : ''}`}
            >
              {icon}
              <span className="whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {isSharing &&
        createPortal(
          <ShareModal
            onClose={() => {
              setIsSharing(false);
              onClear();
            }}
            title={reference}
            caption={verses.map((verse) => verse.text).join(' ')}
            copyText={`${quote} ${window.location.origin}`}
            shareUrl={window.location.origin}
          />,
          document.body
        )}
    </>
  );
};
