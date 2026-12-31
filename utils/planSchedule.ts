import { Plan, PlanDetails, PlanPassage } from '../types';
import { BIBLE_CHAPTERS } from '../data/bibleBooks';
import { CHAPTER_VERSES, CHAPTER_WORDS } from '../data/bibleStats';
import { CHRONOLOGICAL_CHAPTERS } from '../data/chronologicalOrder';
import { HEALING_MINISTRY } from '../data/healingMinistry';

export const DEFAULT_WORDS_PER_MINUTE = 200;

/** The smallest part of a plan: a chapter, or one healing with its parallel accounts. */
export interface PlanReading {
  passages: PlanPassage[];
  words: number;
  title?: string;
}

export interface PlanDay {
  passages: PlanPassage[];
  words: number;
  titles: string[];
  readings: number;
}

const AVERAGE_CHAPTER_WORDS = 660;

const wordsIn = ({ book, chapter, from, to }: PlanPassage): number => {
  const words = CHAPTER_WORDS[book]?.[chapter - 1] ?? AVERAGE_CHAPTER_WORDS;
  if (!from) return words;
  const verses = CHAPTER_VERSES[book]?.[chapter - 1] ?? 25;
  return Math.round((words * ((to ?? from) - from + 1)) / verses);
};

/** Everything a plan covers, in reading order. */
export const getPlanReadings = (details: PlanDetails): PlanReading[] => {
  if (details.order === 'healing') {
    return HEALING_MINISTRY.map(({ title, passages }) => ({
      title,
      passages: passages.map((passage) => ({ ...passage, title })),
      words: passages.reduce((sum, passage) => sum + wordsIn(passage), 0),
    }));
  }

  const books = details.books ?? [];
  if (details.order === 'chronological') {
    const wanted = new Set(books);
    return CHRONOLOGICAL_CHAPTERS.filter(({ book }) => wanted.has(book)).map(({ book, chapter, period }) => ({
      title: period,
      passages: [{ book, chapter }],
      words: wordsIn({ book, chapter }),
    }));
  }

  return books.flatMap((book) =>
    Array.from({ length: BIBLE_CHAPTERS[book] || 0 }, (_, i) => ({
      passages: [{ book, chapter: i + 1 }],
      words: wordsIn({ book, chapter: i + 1 }),
    }))
  );
};

const toDay = (readings: PlanReading[]): PlanDay => ({
  passages: readings.flatMap((reading) => reading.passages),
  words: readings.reduce((sum, reading) => sum + reading.words, 0),
  titles: [...new Set(readings.map((reading) => reading.title).filter((title): title is string => !!title))],
  readings: readings.length,
});

/** Fill each day up to the time available. A long chapter gets a day of its own. */
const splitByTime = (readings: PlanReading[], minutes: number, wordsPerMinute: number): PlanReading[][] => {
  // A little room, so a day isn't cut short for the sake of a few verses.
  const limit = minutes * wordsPerMinute * 1.05;
  const days: PlanReading[][] = [];
  let words = 0;
  for (const reading of readings) {
    if (days.length === 0 || words + reading.words > limit) {
      days.push([]);
      words = 0;
    }
    days[days.length - 1].push(reading);
    words += reading.words;
  }
  return days;
};

/** Spread the reading evenly by length over a number of days. */
const splitByDays = (readings: PlanReading[], wantedDays: number): PlanReading[][] => {
  const count = Math.max(1, Math.min(Math.round(wantedDays), readings.length));
  const days: PlanReading[][] = [];
  let next = 0;
  let wordsLeft = readings.reduce((sum, reading) => sum + reading.words, 0);
  for (let day = 0; day < count && next < readings.length; day++) {
    const daysLeft = count - day;
    const share = wordsLeft / daysLeft;
    const today: PlanReading[] = [];
    let words = 0;
    while (next < readings.length) {
      const reading = readings[next];
      const leavesEnough = readings.length - next > daysLeft - 1;
      if (today.length > 0 && (!leavesEnough || (daysLeft > 1 && words + reading.words / 2 > share))) break;
      today.push(reading);
      words += reading.words;
      next++;
    }
    wordsLeft -= words;
    days.push(today);
  }
  return days;
};

const splitByCount = (readings: PlanReading[], perDay: number): PlanReading[][] => {
  const size = Math.max(1, Math.floor(perDay) || 1);
  const days: PlanReading[][] = [];
  for (let i = 0; i < readings.length; i += size) days.push(readings.slice(i, i + size));
  return days;
};

/** The days of a plan, from its start date (or from its last change) to its end. */
export const getPlanDays = (details: PlanDetails): PlanDay[] => {
  const readings = getPlanReadings(details).slice(details.readingsDone ?? 0);
  if (readings.length === 0) return [];
  if (details.pace === 'time' && details.minutesPerDay) {
    return splitByTime(readings, details.minutesPerDay, details.wordsPerMinute || DEFAULT_WORDS_PER_MINUTE).map(toDay);
  }
  if (details.pace === 'days' && details.targetDays) {
    return splitByDays(readings, details.targetDays).map(toDay);
  }
  return splitByCount(readings, details.chaptersPerDay).map(toDay);
};

export const startOfDay = (date: Date = new Date()): Date => {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
};

/** A calendar day without a time or time zone: 2027-01-31. */
export const toDayKey = (date: Date = new Date()): string =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export const fromDayKey = (day: string): Date => new Date(`${day}T00:00:00`);

export const addDays = (date: Date, days: number): Date => {
  const day = startOfDay(date);
  day.setDate(day.getDate() + days);
  return day;
};

/** Whole days from one date to another, also across a clock change. */
export const daysBetween = (from: Date, to: Date): number =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);

export interface PlanToday {
  status: 'upcoming' | 'reading' | 'finished';
  /** Place in the list of days; below zero before the plan starts. */
  index: number;
  /** The number shown to the reader. */
  dayNumber: number;
  day: PlanDay | null;
  days: PlanDay[];
  startDate: Date;
  endDate: Date;
}

/** Where a started plan stands today. */
export const getPlanToday = (plan: Plan, now: Date = new Date()): PlanToday | null => {
  if (!plan.startDate) return null;
  const days = getPlanDays(plan.details);
  const startDate = startOfDay(plan.startDate);
  const index = daysBetween(startDate, now);
  return {
    status: index < 0 ? 'upcoming' : index < days.length ? 'reading' : 'finished',
    index,
    dayNumber: (plan.details.daysDone ?? 0) + index + 1,
    day: days[index] ?? null,
    days,
    startDate,
    endDate: addDays(startDate, Math.max(0, days.length - 1)),
  };
};

/** Readings finished once the given day is done, counted from the start of the plan. */
export const readingsThroughDay = (details: PlanDetails, days: PlanDay[], index: number): number =>
  (details.readingsDone ?? 0) + days.slice(0, index + 1).reduce((sum, day) => sum + day.readings, 0);

/** How far the reader is. Older plans only stored a percentage. */
export const getReadingsRead = (plan: Plan): number =>
  plan.readingsRead ?? Math.round(((plan.progress ?? 0) / 100) * getPlanReadings(plan.details).length);

/** "Matthew 8:1-4" */
export const formatPassage = ({ book, chapter, from, to }: PlanPassage): string =>
  `${book} ${chapter}${from ? `:${from}${to && to !== from ? `-${to}` : ''}` : ''}`;

/** "Genesis 1-3; Job 1": chapters that follow each other are written as one. */
export const formatPassages = (passages: PlanPassage[]): string => {
  const parts: { passage: PlanPassage; last: number }[] = [];
  for (const passage of passages) {
    const previous = parts[parts.length - 1];
    if (
      previous &&
      !passage.from &&
      !previous.passage.from &&
      previous.passage.book === passage.book &&
      passage.chapter === previous.last + 1
    ) {
      previous.last = passage.chapter;
    } else {
      parts.push({ passage, last: passage.chapter });
    }
  }
  return parts
    .map(({ passage, last }) => (last > passage.chapter ? `${passage.book} ${passage.chapter}-${last}` : formatPassage(passage)))
    .join('; ');
};

export const readingMinutes = (words: number, wordsPerMinute: number = DEFAULT_WORDS_PER_MINUTE): number =>
  Math.max(1, Math.round(words / wordsPerMinute));

/** "45 min", "1 hr", "1 hr 15 min" */
export const formatMinutes = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
};

export const formatDays = (count: number): string => `${count} day${count === 1 ? '' : 's'}`;

/** One line on the pace of a plan, for the plan page. */
export const describePace = (details: PlanDetails): string => {
  if (details.pace === 'time' && details.minutesPerDay) return `${formatMinutes(details.minutesPerDay)} a day`;
  if (details.pace === 'days' && details.targetDays) return `Finish in ${formatDays(details.targetDays)}`;
  const unit = details.order === 'healing' ? 'healing' : 'chapter';
  return `${details.chaptersPerDay} ${unit}${details.chaptersPerDay === 1 ? '' : 's'} a day`;
};

/** Fills in the parts of the details that follow from the rest. */
export const completeDetails = (details: PlanDetails, startDate: Date = new Date()): PlanDetails => {
  const days = getPlanDays(details);
  const readings = days.reduce((sum, day) => sum + day.readings, 0);
  const total = (details.daysDone ?? 0) + days.length;
  return {
    ...details,
    chaptersPerDay:
      details.pace === 'time' || details.pace === 'days'
        ? Math.max(1, Math.round(readings / Math.max(1, days.length)))
        : Math.max(1, details.chaptersPerDay),
    duration: formatDays(total),
    ends: addDays(startDate, Math.max(0, days.length - 1)).toLocaleString('default', { month: 'long' }),
  };
};

/** What a plan reads and how fast. When this stays the same, an edit leaves the days alone. */
const contentOf = ({ order = 'books', books }: PlanDetails): string =>
  JSON.stringify([order, order === 'books' ? books : [...books].sort()]);
const paceOf = ({ pace = 'chapters', chaptersPerDay, minutesPerDay, wordsPerMinute, targetDays }: PlanDetails): string =>
  JSON.stringify(
    pace === 'time' ? [pace, minutesPerDay, wordsPerMinute] : pace === 'days' ? [pace, targetDays] : [pace, chaptersPerDay]
  );

export const isSameReading = (a: PlanDetails, b: PlanDetails): boolean => contentOf(a) === contentOf(b);
export const isSamePace = (a: PlanDetails, b: PlanDetails): boolean => paceOf(a) === paceOf(b);

export interface PlanDraft {
  title: string;
  description: string;
  details: PlanDetails;
  startDate: Date;
}

/**
 * Change a plan. With the same reading at a new pace, what was read stays read
 * and the rest is spread out again from the next reading day.
 */
export const applyPlanDraft = (plan: Plan, draft: PlanDraft, doneToday: boolean, now: Date = new Date()): Plan => {
  const named: Plan = {
    ...plan,
    title: draft.title,
    description: draft.description,
    longDescription: draft.description,
  };
  const sameReading = isSameReading(plan.details, draft.details);

  // Not under way yet, or something else to read: the plan begins on the chosen day.
  if (!plan.startDate || !sameReading || daysBetween(plan.startDate, now) < 0) {
    const details = { ...draft.details, readingsDone: undefined, daysDone: undefined };
    return {
      ...named,
      startDate: startOfDay(draft.startDate),
      progress: 0,
      readingsRead: 0,
      details: completeDetails(details, draft.startDate),
    };
  }
  if (isSamePace(plan.details, draft.details)) return named;

  const readingsRead = getReadingsRead(plan);
  const startDate = addDays(now, doneToday ? 1 : 0);
  const details = {
    ...draft.details,
    readingsDone: readingsRead,
    daysDone: (plan.details.daysDone ?? 0) + daysBetween(plan.startDate, startDate),
  };
  return { ...named, startDate, readingsRead, details: completeDetails(details, startDate) };
};

/** "Starts Fri, 1 Jan", then "The group is on day 12 of 90". */
export const describeGroupDay = (plan: Plan): string => {
  if (!plan.groupStart) return '';
  const today = getPlanToday({ ...plan, startDate: fromDayKey(plan.groupStart) })!;
  if (today.status === 'upcoming') {
    return `Everyone starts on ${today.startDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`;
  }
  return today.status === 'reading'
    ? `The group is on day ${today.dayNumber} of ${today.days.length}`
    : 'The group has finished';
};
