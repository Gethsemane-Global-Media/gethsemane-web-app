import React, { useEffect, useRef, useState } from 'react';
import { closeReport, sendReport, useReportDraft } from '../../services/reports';
import { clock } from '../../utils/time';
import { Overlay } from '../Notice';

/** Lines shown at first: a wrong word is often noticed a few lines late. */
const BEFORE = 4;
const AFTER = 1;
const MORE = 6;

const ReportForm: React.FC<{ draft: NonNullable<ReturnType<typeof useReportDraft>> }> = ({ draft }) => {
  const { sermon, lines, at } = draft;
  const [from, setFrom] = useState(Math.max(0, at - BEFORE));
  const [picked, setPicked] = useState<{ line: number; words: number[] } | null>(null);
  const [note, setNote] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const letGo = useRef<() => void>(() => {});

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && closeReport();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // The line that was spoken last is in view when the report opens. The page's styles
  // arrive a moment after it, so this holds until the listener touches the list.
  useEffect(() => {
    const box = list.current;
    if (!box) return undefined;
    const toEnd = () => (box.scrollTop = box.scrollHeight);
    const sizes = new ResizeObserver(toEnd);
    sizes.observe(box);
    [...box.children].forEach((line) => sizes.observe(line));
    const stop = () => sizes.disconnect();
    letGo.current = stop;
    const events = ['pointerdown', 'wheel', 'touchstart', 'focusin'] as const;
    events.forEach((name) => box.addEventListener(name, stop, { once: true, passive: true }));
    return stop;
  }, []);

  const wordsOf = (line: number): string[] => lines[line].text.split(/\s+/).filter(Boolean);

  const toggle = (line: number, word: number) => {
    const before = picked?.line === line ? picked.words : [];
    const words = before.includes(word) ? before.filter((other) => other !== word) : [...before, word].sort((a, b) => a - b);
    setPicked(words.length ? { line, words } : null);
  };

  /** Words side by side read as a phrase; words apart are joined with "…". */
  const phrase = picked
    ? picked.words.reduce((text, word, index) => {
        const joint = index === 0 ? '' : picked.words[index - 1] === word - 1 ? ' ' : ' … ';
        return text + joint + wordsOf(picked.line)[word];
      }, '')
    : '';

  const showEarlier = () => {
    const box = list.current;
    const height = box?.scrollHeight ?? 0;
    letGo.current();
    setFrom(Math.max(0, from - MORE));
    // The added lines come into view, with the line that used to be first below them.
    requestAnimationFrame(() => box && (box.scrollTop = box.scrollHeight - height - box.clientHeight + 48));
  };

  const shown = lines.slice(from, at + AFTER + 1);
  const button = 'min-h-[48px] rounded-full px-5 text-[15px] font-semibold cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary';

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-neutral-950/60 sm:items-center sm:p-4" onClick={closeReport}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (picked) void sendReport(sermon, lines[picked.line], phrase, note);
        }}
        className="player-sheet flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-brand-dark shadow-2xl sm:rounded-[28px] sm:p-6"
      >
        <h2 id="report-title" className="text-xl font-semibold leading-snug">Which word is wrong?</h2>
        <p className="mt-1 text-[15px] text-brand-neutral">Tap the word, or each word if there are several.</p>

        {from > 0 && (
          <button type="button" onClick={showEarlier} className="mt-2 min-h-[44px] self-start rounded-full text-sm font-semibold text-brand-primary cursor-pointer">
            Show earlier lines
          </button>
        )}
        <ol ref={list} className="-mx-2 mt-1 min-h-[7rem] flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]">
          {shown.map((line, offset) => {
            const index = from + offset;
            return (
              <li key={index} className="flex gap-2 px-2 py-0.5">
                <span className="w-12 shrink-0 pt-2.5 text-xs tabular-nums text-brand-neutral">{clock(line.start)}</span>
                <span className="flex min-w-0 flex-wrap">
                  {wordsOf(index).map((word, position) => {
                    const on = picked?.line === index && picked.words.includes(position);
                    return (
                      <button
                        key={position}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(index, position)}
                        className={`min-h-[38px] max-w-full break-words rounded-lg px-[5px] text-left text-[17px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary ${
                          on ? 'bg-brand-primary font-semibold text-white' : '[@media(hover:hover)]:hover:bg-brand-nav-active-bg'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </span>
              </li>
            );
          })}
        </ol>

        <label className="mt-3 text-[15px] font-semibold" htmlFor="report-note">
          What did you hear? <span className="font-normal text-brand-neutral">(optional)</span>
        </label>
        <textarea
          id="report-note"
          value={note}
          maxLength={1000}
          rows={2}
          onChange={(event) => setNote(event.target.value)}
          className="mt-1.5 w-full shrink-0 resize-none rounded-2xl border border-gray-300 bg-white px-4 py-3 text-base text-brand-dark focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
        />

        <div className="mt-4 flex shrink-0 gap-2">
          <button type="button" onClick={closeReport} className={`${button} text-brand-neutral hover:bg-gray-100`}>
            Cancel
          </button>
          <button type="submit" disabled={!picked} className={`${button} min-w-0 flex-1 truncate bg-brand-primary text-white disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-600`}>
            {picked ? `Report “${phrase}”` : 'Tap a word first'}
          </button>
        </div>
      </form>
    </div>
  );
};

/** Where a listener says which word is wrong. Sits outside the player, like the share card. */
export const ReportSheet: React.FC = () => {
  const draft = useReportDraft();

  // Leaving the page takes it along.
  useEffect(() => closeReport, []);

  if (!draft) return null;
  return (
    <Overlay>
      <ReportForm draft={draft} />
    </Overlay>
  );
};
