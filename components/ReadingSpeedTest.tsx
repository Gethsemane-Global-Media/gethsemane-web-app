import React, { useEffect, useRef, useState } from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { getChapterText, parseChapterText } from '../data/bibleTextManager';
import { MAX_SPEED, MIN_SPEED, readingSpeed } from '../hooks/useReader';

interface ReadingSpeedTestProps {
  onClose: () => void;
  onSaved: (wordsPerMinute: number) => void;
}

// Passages of about the same length, so a second try isn't a second reading.
const PASSAGES = [
  { book: 'Luke', chapter: 15, from: 11, to: 24 },
  { book: 'John', chapter: 15, from: 1, to: 14 },
  { book: 'Isaiah', chapter: 55, from: 1, to: 11 },
  { book: 'Acts', chapter: 3, from: 1, to: 11 },
];

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

const ReadingSpeedTest: React.FC<ReadingSpeedTestProps> = ({ onClose, onSaved }) => {
  const [round, setRound] = useState(() => Math.floor(Math.random() * PASSAGES.length));
  const [step, setStep] = useState<'intro' | 'reading' | 'result'>('intro');
  const [verses, setVerses] = useState<{ verse: number; text: string }[] | null>(null);
  const [speed, setSpeed] = useState(0);
  const startedAt = useRef(0);
  const passage = PASSAGES[round % PASSAGES.length];

  useEffect(() => {
    let isOpen = true;
    setVerses(null);
    getChapterText('KJV', passage.book, passage.chapter).then((text) => {
      if (!isOpen) return;
      setVerses(parseChapterText(text).filter(({ verse }) => verse >= passage.from && verse <= passage.to));
    });
    return () => {
      isOpen = false;
    };
  }, [passage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleStart = () => {
    startedAt.current = performance.now();
    setStep('reading');
  };

  const handleFinish = () => {
    const minutes = (performance.now() - startedAt.current) / 60_000;
    const words = (verses ?? []).reduce((sum, { text }) => sum + countWords(text), 0);
    setSpeed(Math.round(words / minutes));
    setStep('result');
  };

  const handleAgain = () => {
    setRound(round + 1);
    setStep('intro');
  };

  const handleSave = () => {
    readingSpeed.set({ wordsPerMinute: speed, source: 'test' });
    onSaved(speed);
  };

  const isBelievable = speed >= MIN_SPEED && speed <= MAX_SPEED;
  const mainButton =
    'w-full rounded-full bg-brand-dark py-4 text-base font-semibold text-white disabled:bg-gray-400 cursor-pointer disabled:cursor-default';
  const reference = `${passage.book} ${passage.chapter}:${passage.from}-${passage.to}`;

  return (
    <div role="dialog" aria-modal="true" aria-label="Reading speed test" className="fixed inset-0 z-50 overflow-y-auto bg-brand-bg lg:left-64">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 pb-8 pt-4 lg:max-w-2xl">
        <header className="flex justify-end">
          <button onClick={onClose} className="-mr-2 p-2 text-brand-neutral cursor-pointer" aria-label="Close speed test">
            <CloseIcon aria-label="" />
          </button>
        </header>

        {step === 'intro' && (
          <>
            <h1 className="mt-6 text-3xl font-bold text-brand-dark">Find your reading speed</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-brand-secondary">
              You’ll read {reference}. Read it the way you read the Bible each day, without rushing, and tap the button at the end when you finish.
            </p>
            <div className="flex-grow min-h-[4rem]" />
            {verses?.length === 0 ? (
              <p role="alert" className="text-center text-sm text-brand-secondary">
                The passage couldn’t load. Check your connection and open the test again.
              </p>
            ) : (
              <button onClick={handleStart} disabled={!verses} className={mainButton}>
                Start reading
              </button>
            )}
          </>
        )}

        {step === 'reading' && (
          <>
            <h1 className="mt-2 text-lg font-semibold text-brand-primary">{reference}</h1>
            <div className="mt-4 space-y-3 text-lg leading-relaxed text-brand-dark">
              {verses?.map(({ verse, text }) => <p key={verse}>{text}</p>)}
            </div>
            <button onClick={handleFinish} className={`${mainButton} mt-8`}>
              I’ve finished reading
            </button>
          </>
        )}

        {step === 'result' && (
          <>
            {isBelievable ? (
              <>
                <h1 className="mt-6 text-3xl font-bold text-brand-dark">You read {speed} words a minute</h1>
                <p className="mt-4 text-[15px] leading-relaxed text-brand-secondary">
                  In an hour that is about {Math.max(1, Math.round((speed * 60) / 660))} chapters of average length.
                </p>
              </>
            ) : (
              <>
                <h1 className="mt-6 text-3xl font-bold text-brand-dark">That doesn’t look right</h1>
                <p className="mt-4 text-[15px] leading-relaxed text-brand-secondary">
                  The time came to {speed} words a minute. Try again, and tap the button as soon as you reach the end.
                </p>
              </>
            )}
            <div className="flex-grow min-h-[4rem]" />
            {isBelievable && (
              <button onClick={handleSave} className={mainButton}>
                Use this speed
              </button>
            )}
            <button onClick={handleAgain} className="mt-3 w-full py-3 text-sm font-semibold text-brand-primary underline cursor-pointer">
              Test again
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default ReadingSpeedTest;
