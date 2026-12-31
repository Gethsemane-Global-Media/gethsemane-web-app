
export enum AuthView {
  SIGN_IN,
  SIGN_UP,
  SUCCESS,
  SIGN_IN_EMAIL,
  SIGN_UP_EMAIL,
  FORGOT_PASSWORD,
  FORGOT_PASSWORD_SENT,
}

export type PlanCategory =
  | 'new-testament'
  | 'old-testament'
  | 'devotional'
  | 'epistles'
  | 'gospels'
  | 'chronological';

/** Which way a plan walks through its reading. */
export type PlanOrder = 'books' | 'chronological' | 'healing';

/** How a plan is split into days: a number of chapters, a time, or a number of days. */
export type PlanPace = 'chapters' | 'time' | 'days';

export interface PlanDetails {
  duration: string;
  ends: string;
  /** Always set, also for time plans, because the phone app plans with it. */
  chaptersPerDay: number;
  books: string[];
  /** Missing on older plans: read the books in the order listed. */
  order?: PlanOrder;
  /** Missing on older plans: split by chapters per day. */
  pace?: PlanPace;
  minutesPerDay?: number;
  /** The reading speed the plan was made with, in words per minute. */
  wordsPerMinute?: number;
  targetDays?: number;
  /** After an edit: how many readings and days were behind the reader by then. */
  readingsDone?: number;
  daysDone?: number;
}

/** One chapter, or some verses of it. */
export interface PlanPassage {
  book: string;
  chapter: number;
  from?: number;
  to?: number;
  title?: string;
}

/** The reading of one plan day while it is open in the Bible reader. */
export interface PlanReadingSession {
  planId: string;
  passages: PlanPassage[];
}

export interface Plan {
  id: string;
  title: string;
  description: string;
  longDescription: string;
  type: 'community' | 'user';
  category?: PlanCategory;
  /** Set on a group plan: the day everyone starts together, as 2027-01-31. */
  groupStart?: string;
  /** Real counts from Rooted. Only on the plans it offers, never on a member's own copy. */
  readers?: { joined: number; readToday: number; countedOn: string };
  details: PlanDetails;
  startDate?: Date;
  progress?: number;
  /** Readings finished so far, counted from the start of the plan. */
  readingsRead?: number;
  /** The day the last daily reading was finished, as 2027-01-31. */
  lastReadOn?: string;
  /** When the plan last changed on the web, in milliseconds. */
  updatedAt?: number;
  /** Deleted by the reader. Kept so the deletion reaches their other devices. */
  removed?: boolean;
}

export interface Note {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  /** All verses the note is about, when it is more than one. */
  verses?: number[];
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface Bookmark {
  book: string;
  chapter: number;
  verse: number;
  text: string;
  noteId?: string; // Optional link to a note
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'orange';

export interface Highlight extends Bookmark {
  color: HighlightColor;
}
