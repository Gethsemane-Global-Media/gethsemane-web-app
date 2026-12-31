import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plan, PlanDetails, PlanPace } from '../types';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { NEW_TESTAMENT_BOOKS, OLD_TESTAMENT_BOOKS } from '../data/bibleBooks';
import { MAX_SPEED, MIN_SPEED, readingSpeed } from '../hooks/useReader';
import {
  addDays,
  applyPlanDraft,
  daysBetween,
  formatDays,
  formatMinutes,
  formatPassages,
  getPlanDays,
  isSameReading,
  PlanDraft,
  readingMinutes,
  startOfDay,
} from '../utils/planSchedule';
import ReadingSpeedTest from './ReadingSpeedTest';
import { RevealHeader } from './RevealHeader';

interface PlanEditorPageProps {
  /** The plan to change, or a plan to start from. Leave out for an empty editor. */
  plan?: Plan | null;
  isEditing?: boolean;
  /** Today's reading of the plan being edited is finished. */
  isDoneToday?: boolean;
  onNavigateBack: () => void;
  onSave: (draft: PlanDraft) => void;
  onDelete?: () => void;
  setIsDirty: (isDirty: boolean) => void;
}

type Choice = 'chronological' | 'healing' | 'books';

const GOSPELS = ['Matthew', 'Mark', 'Luke', 'John'];
const WHOLE_BIBLE = [...OLD_TESTAMENT_BOOKS, ...NEW_TESTAMENT_BOOKS];
const SCOPES = [
  { label: 'Whole Bible', books: WHOLE_BIBLE },
  { label: 'Old Testament', books: OLD_TESTAMENT_BOOKS },
  { label: 'New Testament', books: NEW_TESTAMENT_BOOKS },
];
const QUICK_PICKS = [
  { label: 'Old Testament', books: OLD_TESTAMENT_BOOKS },
  { label: 'New Testament', books: NEW_TESTAMENT_BOOKS },
  { label: 'Gospels', books: GOSPELS },
  { label: 'Psalms and Proverbs', books: ['Psalms', 'Proverbs'] },
];
const CHOICES: { value: Choice; label: string; hint: string }[] = [
  { value: 'chronological', label: 'The Bible in time order', hint: 'Events in the order they happened' },
  { value: 'healing', label: 'Jesus’ healing ministry', hint: 'All 30 healing readings in the Gospels and Acts' },
  { value: 'books', label: 'Books I choose', hint: 'Pick any books, in any order' },
];
const TITLES: Record<Choice, string> = {
  chronological: 'The Bible in time order',
  healing: 'The healing ministry of Jesus',
  books: '',
};
const MINUTES = [10, 15, 30, 45, 60];
const MAX_MINUTES = 600;
const PREVIEW_DAYS = 4;

const sameBooks = (a: string[], b: string[]) => a.length === b.length && a.every((book) => b.includes(book));

const fieldClasses =
  'w-full rounded-2xl border border-gray-200 bg-white px-4 py-3.5 text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-primary/40';
const pillClasses = (isOn: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
    isOn ? 'border-brand-dark bg-brand-dark text-white' : 'border-gray-200 bg-white text-brand-dark hover:border-brand-dark/40'
  }`;

const toDateField = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fromDateField = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
};
const longDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mt-9">
    <h2 className="text-lg font-semibold text-brand-dark">{title}</h2>
    <div className="mt-3">{children}</div>
  </section>
);

const BookPicker: React.FC<{ title: string; books: string[]; selected: string[]; isNumbered: boolean; onToggle: (book: string) => void }> = ({
  title,
  books,
  selected,
  isNumbered,
  onToggle,
}) => (
  <fieldset className="mt-5">
    <legend className="text-sm font-medium text-brand-neutral">{title}</legend>
    <div className="mt-2 flex flex-wrap gap-2">
      {books.map((book) => {
        const place = selected.indexOf(book);
        return (
          <button key={book} type="button" aria-pressed={place >= 0} onClick={() => onToggle(book)} className={pillClasses(place >= 0)}>
            {place >= 0 && isNumbered && <span className="mr-1.5 opacity-70">{place + 1}</span>}
            {book}
          </button>
        );
      })}
    </div>
  </fieldset>
);

const PlanEditorPage: React.FC<PlanEditorPageProps> = ({
  plan = null,
  isEditing = false,
  isDoneToday = false,
  onNavigateBack,
  onSave,
  onDelete,
  setIsDirty,
}) => {
  const savedSpeed = readingSpeed.use();
  const initial = plan?.details;
  const isUnderWay = isEditing && !!plan?.startDate && daysBetween(plan.startDate, new Date()) >= 0;
  const daysLeft = useMemo(() => {
    if (!plan || !isUnderWay || !plan.startDate) return null;
    return Math.max(1, getPlanDays(plan.details).length - daysBetween(plan.startDate, new Date()) - (isDoneToday ? 1 : 0));
  }, [plan, isUnderWay, isDoneToday]);

  const [choice, setChoice] = useState<Choice>(() => {
    if (!initial) return 'chronological';
    if (initial.order === 'healing') return 'healing';
    if (initial.order === 'chronological' && SCOPES.some(({ books }) => sameBooks(books, initial.books))) return 'chronological';
    return 'books';
  });
  const [scope, setScope] = useState<string[]>(
    () => SCOPES.find(({ books }) => initial?.order === 'chronological' && sameBooks(books, initial.books))?.books ?? WHOLE_BIBLE
  );
  const [books, setBooks] = useState<string[]>(() => (choice === 'books' && initial ? initial.books : []));
  const [isInTimeOrder, setIsInTimeOrder] = useState(choice === 'books' && initial?.order === 'chronological');

  // Numbers are kept as typed, so a field can be empty while someone changes it.
  const [pace, setPace] = useState<PlanPace>(initial?.pace ?? (plan ? 'chapters' : 'time'));
  const [minutes, setMinutes] = useState(String(initial?.minutesPerDay ?? 30));
  const [speed, setSpeed] = useState(String((isEditing && initial?.wordsPerMinute) || savedSpeed.wordsPerMinute));
  const [chapters, setChapters] = useState(String(initial?.chaptersPerDay ?? 3));
  const [targetDays, setTargetDays] = useState(String(initial?.targetDays ?? 90));
  const [title, setTitle] = useState(plan?.title ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [startField, setStartField] = useState(() =>
    toDateField(isEditing && plan?.startDate && !isUnderWay ? plan.startDate : new Date())
  );
  const [isTesting, setIsTesting] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const minutesNumber = Number(minutes);
  const speedNumber = Number(speed);
  const chaptersNumber = Number(chapters);
  const daysNumber = Number(targetDays);
  const isWhole = (value: number, from: number, to: number) => Number.isInteger(value) && value >= from && value <= to;
  const startDate = fromDateField(startField);

  const chosenBooks = choice === 'healing' ? GOSPELS : choice === 'chronological' ? scope : books;
  const problem =
    chosenBooks.length === 0
      ? 'Choose at least one book.'
      : pace === 'time' && !isWhole(minutesNumber, 1, MAX_MINUTES)
        ? `Enter a time between 1 and ${MAX_MINUTES} minutes.`
        : pace === 'time' && !isWhole(speedNumber, MIN_SPEED, MAX_SPEED)
          ? `Enter a reading speed between ${MIN_SPEED} and ${MAX_SPEED} words a minute.`
          : pace === 'chapters' && !isWhole(chaptersNumber, 1, 200)
            ? 'Enter how much to read each day.'
            : pace === 'days' && !isWhole(daysNumber, 1, 3650)
              ? 'Enter a number of days between 1 and 3650.'
              : !startDate
                ? 'Choose a start date.'
                : null;

  const draft = useMemo<PlanDraft | null>(() => {
    if (problem || !startDate) return null;
    const details: PlanDetails = {
      duration: '',
      ends: '',
      books: chosenBooks,
      order: choice === 'books' ? (isInTimeOrder ? 'chronological' : 'books') : choice,
      pace,
      chaptersPerDay: pace === 'chapters' ? chaptersNumber : 1,
      minutesPerDay: pace === 'time' ? minutesNumber : undefined,
      wordsPerMinute: pace === 'time' ? speedNumber : undefined,
      targetDays: pace === 'days' ? daysNumber : undefined,
    };
    const fallbackTitle = choice === 'books' ? (books.length > 2 ? `${books[0]} and ${books.length - 1} more books` : books.join(' and ')) : TITLES[choice];
    return {
      title: title.trim() || fallbackTitle,
      description: description.trim(),
      details,
      startDate,
    };
    // startField stands for startDate, which is a new object on every render.
  }, [problem, startField, chosenBooks, choice, books, isInTimeOrder, pace, chaptersNumber, minutesNumber, speedNumber, daysNumber, title, description]);

  // What saving would lead to, worked out by the same code that saves.
  const result = useMemo(() => {
    if (!draft) return null;
    const base: Plan = isEditing && plan ? plan : { id: '', title: '', description: '', longDescription: '', type: 'user', details: draft.details };
    const next = applyPlanDraft(base, draft, isDoneToday);
    return { plan: next, days: getPlanDays(next.details), startDate: next.startDate ?? draft.startDate };
  }, [draft, isEditing, plan, isDoneToday]);

  const startsAgain = isUnderWay && !!plan && !!draft && !isSameReading(plan.details, draft.details);
  const speedForPreview = pace === 'time' ? speedNumber : savedSpeed.wordsPerMinute;
  const averageMinutes =
    result && result.days.length > 0
      ? readingMinutes(result.days.reduce((sum, day) => sum + day.words, 0) / result.days.length, speedForPreview)
      : 0;
  const longDays =
    result && pace === 'time' ? result.days.filter((day) => day.words > minutesNumber * speedNumber * 1.05).length : 0;
  // While a plan is under way, show the days that are still ahead.
  const firstShown = result ? Math.max(0, Math.min(daysBetween(result.startDate, new Date()), result.days.length - 1)) : 0;

  const formState = JSON.stringify([choice, scope.length, books, isInTimeOrder, pace, minutes, speed, chapters, targetDays, title, description, startField]);
  const firstState = useRef(formState);
  useEffect(() => {
    setIsDirty(formState !== firstState.current);
  }, [formState, setIsDirty]);

  const toggleBook = (book: string) =>
    setBooks((previous) => (previous.includes(book) ? previous.filter((item) => item !== book) : [...previous, book]));
  const toggleGroup = (group: string[]) =>
    setBooks((previous) =>
      group.every((book) => previous.includes(book))
        ? previous.filter((book) => !group.includes(book))
        : [...previous, ...group.filter((book) => !previous.includes(book))]
    );

  const choosePace = (next: PlanPace) => {
    // For a plan under way, "finish in" is about the days that are left.
    if (next === 'days' && daysLeft !== null && initial?.pace !== 'days') setTargetDays(String(daysLeft));
    setPace(next);
  };

  const handleSpeed = (value: string) => {
    setSpeed(value);
    const typed = Number(value);
    if (isWhole(typed, MIN_SPEED, MAX_SPEED)) readingSpeed.set({ wordsPerMinute: typed, source: 'typed' });
  };

  const unit = choice === 'healing' ? 'Healings' : 'Chapters';
  const paces: { value: PlanPace; label: string }[] = [
    { value: 'time', label: 'Time a day' },
    { value: 'chapters', label: `${unit} a day` },
    { value: 'days', label: 'Finish in' },
  ];

  return (
    <div className="bg-brand-bg min-h-screen w-full max-w-md mx-auto flex flex-col lg:max-w-3xl">
      <RevealHeader className="top-0 shrink-0">
        <header className="shrink-0 px-6 pt-4 pb-2">
          <button
            onClick={onNavigateBack}
            className="text-brand-primary p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ChevronLeftIcon size={28} />
          </button>
        </header>
      </RevealHeader>

      <main className="flex-grow px-6 pb-40 lg:pb-16">
        <h1 className="text-3xl font-bold text-brand-dark leading-tight">{isEditing ? 'Edit plan' : 'Create a plan'}</h1>

        <Section title="What do you want to read?">
          <div className="space-y-2" role="radiogroup" aria-label="What to read">
            {CHOICES.map(({ value, label, hint }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={choice === value}
                onClick={() => setChoice(value)}
                className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 bg-white p-4 text-left cursor-pointer ${
                  choice === value ? 'border-brand-primary' : 'border-transparent shadow-xs'
                }`}
              >
                <span>
                  <span className="block font-semibold text-brand-dark">{label}</span>
                  <span className="mt-0.5 block text-sm text-brand-neutral">{hint}</span>
                </span>
                <span
                  className={`h-5 w-5 shrink-0 rounded-full border-2 ${choice === value ? 'border-[6px] border-brand-primary' : 'border-gray-300'}`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          {choice === 'chronological' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {SCOPES.map(({ label, books: scopeBooks }) => (
                <button key={label} type="button" aria-pressed={sameBooks(scope, scopeBooks)} onClick={() => setScope(scopeBooks)} className={pillClasses(sameBooks(scope, scopeBooks))}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {choice === 'books' && (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-brand-primary">
                {QUICK_PICKS.map(({ label, books: group }) => (
                  <button key={label} type="button" onClick={() => toggleGroup(group)} className="underline cursor-pointer">
                    {group.every((book) => books.includes(book)) ? 'Remove' : 'Add'} {label}
                  </button>
                ))}
              </div>
              <label className="mt-5 flex items-center gap-3 text-[15px] text-brand-dark cursor-pointer">
                <input type="checkbox" checked={isInTimeOrder} onChange={(event) => setIsInTimeOrder(event.target.checked)} className="h-5 w-5 accent-[#3F7800]" />
                Read them in the order events happened
              </label>
              {!isInTimeOrder && <p className="mt-2 text-sm text-brand-neutral">You’ll read the books in the order you tap them.</p>}
              <BookPicker title="Old Testament" books={OLD_TESTAMENT_BOOKS} selected={books} isNumbered={!isInTimeOrder} onToggle={toggleBook} />
              <BookPicker title="New Testament" books={NEW_TESTAMENT_BOOKS} selected={books} isNumbered={!isInTimeOrder} onToggle={toggleBook} />
            </>
          )}
        </Section>

        <Section title="How much each day?">
          <div className="flex rounded-2xl bg-gray-200/70 p-1" role="radiogroup" aria-label="Pace">
            {paces.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={pace === value}
                onClick={() => choosePace(value)}
                className={`flex-1 rounded-xl px-1 py-2.5 text-[13px] font-semibold cursor-pointer ${pace === value ? 'bg-white dark:bg-gray-300 text-brand-dark shadow-xs' : 'text-brand-neutral'}`}
              >
                {label}
              </button>
            ))}
          </div>

          {pace === 'time' && (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                {MINUTES.map((value) => (
                  <button key={value} type="button" aria-pressed={minutesNumber === value} onClick={() => setMinutes(String(value))} className={pillClasses(minutesNumber === value)}>
                    {formatMinutes(value)}
                  </button>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <label className="text-sm text-brand-dark">
                  Minutes a day
                  <input type="number" inputMode="numeric" min={1} max={MAX_MINUTES} value={minutes} onChange={(event) => setMinutes(event.target.value)} className={`${fieldClasses} mt-2`} />
                </label>
                <label className="text-sm text-brand-dark">
                  Words a minute
                  <input type="number" inputMode="numeric" min={MIN_SPEED} max={MAX_SPEED} value={speed} onChange={(event) => handleSpeed(event.target.value)} className={`${fieldClasses} mt-2`} />
                </label>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 rounded-2xl bg-brand-nav-active-bg p-4">
                <p className="text-sm text-brand-dark">
                  {savedSpeed.source === 'test'
                    ? 'Your speed comes from your last test.'
                    : savedSpeed.source === 'typed'
                      ? 'You entered this speed yourself.'
                      : 'Not sure of your reading speed? The test takes about two minutes.'}
                </p>
                <button type="button" onClick={() => setIsTesting(true)} className="shrink-0 rounded-full bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white cursor-pointer">
                  {savedSpeed.source === 'test' ? 'Test again' : 'Test my speed'}
                </button>
              </div>
            </>
          )}
          {pace === 'chapters' && (
            <label className="mt-5 block text-sm text-brand-dark">
              {unit} a day
              <input type="number" inputMode="numeric" min={1} value={chapters} onChange={(event) => setChapters(event.target.value)} className={`${fieldClasses} mt-2`} />
            </label>
          )}
          {pace === 'days' && (
            <label className="mt-5 block text-sm text-brand-dark">
              {isUnderWay && !startsAgain ? 'Days left to finish in' : 'Days to finish in'}
              <input type="number" inputMode="numeric" min={1} value={targetDays} onChange={(event) => setTargetDays(event.target.value)} className={`${fieldClasses} mt-2`} />
            </label>
          )}
        </Section>

        <Section title="Name and start">
          <label className="block text-sm text-brand-dark">
            Plan name
            <input type="text" maxLength={120} value={title} placeholder={TITLES[choice] || 'My reading plan'} onChange={(event) => setTitle(event.target.value)} className={`${fieldClasses} mt-2`} />
          </label>
          <label className="mt-4 block text-sm text-brand-dark">
            Why I’m reading this (optional)
            <input type="text" value={description} onChange={(event) => setDescription(event.target.value)} className={`${fieldClasses} mt-2`} />
          </label>
          {(!isUnderWay || startsAgain) && (
            <label className="mt-4 block text-sm text-brand-dark">
              Start date
              <input type="date" min={toDateField(new Date())} value={startField} onChange={(event) => setStartField(event.target.value)} className={`${fieldClasses} mt-2`} />
            </label>
          )}
        </Section>

        <section className="mt-9 rounded-card-lg bg-brand-primary p-5 text-white" aria-live="polite">
          <h2 className="text-sm font-medium text-white/80">Your plan</h2>
          {result && result.days.length > 0 ? (
            <>
              <p className="mt-1 text-2xl font-bold">
                {isUnderWay && !startsAgain
                  ? `${formatDays(Math.max(1, daysBetween(startOfDay(), addDays(result.startDate, result.days.length)) - (isDoneToday ? 1 : 0)))} left`
                  : formatDays(result.days.length)}
              </p>
              <p className="mt-1 text-sm text-white/90">
                Ends {longDate(addDays(result.startDate, result.days.length - 1))}. About {formatMinutes(averageMinutes)} a day at {speedForPreview} words a minute.
              </p>
              <ol className="mt-4 divide-y divide-white/20 border-t border-white/20">
                {result.days.slice(firstShown, firstShown + PREVIEW_DAYS).map((day, i) => (
                  <li key={i} className="flex justify-between gap-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block text-white/80">
                        Day {(result.plan.details.daysDone ?? 0) + firstShown + i + 1}
                        {result.plan.details.order === 'healing' && `, ${day.titles.join(', ')}`}
                      </span>
                      <span className="block font-semibold">{formatPassages(day.passages)}</span>
                    </span>
                    <span className="shrink-0 text-white/80">{formatMinutes(readingMinutes(day.words, speedForPreview))}</span>
                  </li>
                ))}
              </ol>
              {longDays > 0 && (
                <p className="mt-2 text-sm text-white/90">
                  {formatDays(longDays)} will run past {formatMinutes(minutesNumber)}, because a chapter is never split.
                </p>
              )}
              {startsAgain && <p className="mt-2 text-sm font-semibold">You changed what you read, so this plan starts again from day 1.</p>}
            </>
          ) : (
            <p className="mt-2 text-sm">{problem ?? 'You’ve read everything in this plan.'}</p>
          )}
        </section>

        <button
          onClick={() => draft && onSave(draft)}
          disabled={!draft}
          className="mt-6 w-full py-4 bg-brand-dark text-white rounded-full font-semibold text-lg disabled:bg-gray-400 cursor-pointer disabled:cursor-not-allowed"
        >
          {isEditing ? 'Save changes' : 'Create plan'}
        </button>

        {isEditing && onDelete && (
          <div className="mt-4 text-center">
            {isConfirmingDelete ? (
              <div className="rounded-2xl border border-red-200 bg-white p-4">
                <p className="text-sm text-brand-dark">Delete this plan and its progress?</p>
                <div className="mt-3 flex gap-3">
                  <button onClick={() => setIsConfirmingDelete(false)} className="flex-1 rounded-full border border-gray-200 py-2.5 text-sm font-semibold text-brand-dark cursor-pointer">
                    Keep plan
                  </button>
                  <button onClick={onDelete} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white cursor-pointer">
                    Delete plan
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={() => setIsConfirmingDelete(true)} className="py-3 text-sm font-semibold text-red-600 cursor-pointer">
                Delete plan
              </button>
            )}
          </div>
        )}
      </main>

      {isTesting && (
        <ReadingSpeedTest
          onClose={() => setIsTesting(false)}
          onSaved={(wordsPerMinute) => {
            setSpeed(String(wordsPerMinute));
            setIsTesting(false);
          }}
        />
      )}
    </div>
  );
};

export default PlanEditorPage;
