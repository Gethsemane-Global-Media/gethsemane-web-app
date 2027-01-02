import { useEffect, useState } from 'react';
import { builtInPlans, featuredCommunityPlans } from '../data/plans';
import { Plan, PlanCategory } from '../types';
import { BIBLE_CHAPTERS, NEW_TESTAMENT_BOOKS, OLD_TESTAMENT_BOOKS } from '../data/bibleBooks';
import { getApiBaseUrl } from '../utils/apiConfig';
import { completeDetails, daysBetween, fromDayKey, getPlanDays, getPlanReadings, readingsThroughDay } from '../utils/planSchedule';

const SWR_PLANS_CACHE_KEY = 'rooted_community_plans_cache';

export interface RemoteCommunityPlan {
  id: number;
  title: string;
  description?: string;
  category: string;
  duration_days: number;
  days_data?: Array<{ day: number; title: string; reading: string; books?: string[]; chapters?: string }> | string;
  is_featured: boolean;
  is_active: boolean;
  starts_on?: string | null;
  readers_count?: number;
  read_today_count?: number;
  counted_on?: string;
}

const mapCategory = (rawCategory: string): PlanCategory => {
  const cat = rawCategory.toLowerCase();
  if (cat.includes('chronolog')) return 'chronological';
  if (cat.includes('epistle')) return 'epistles';
  if (cat.includes('gospel')) return 'gospels';
  if (cat.includes('new testament')) return 'new-testament';
  if (cat.includes('old testament')) return 'old-testament';
  return 'devotional';
};

const EPISTLES_BOOKS = [
  'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy', 'Titus', 'Philemon'
];

const GOSPELS_BOOKS = ['Matthew', 'Mark', 'Luke', 'John', 'Acts'];

/**
 * Books a plan covers when the backend sends no per-day schedule (days_data).
 * Derived from the plan's category so a New Testament plan can never display
 * Pauline epistles (or any other mismatched set of books).
 */
const CATEGORY_FALLBACK_BOOKS: Record<PlanCategory, string[]> = {
  'new-testament': NEW_TESTAMENT_BOOKS,
  'old-testament': OLD_TESTAMENT_BOOKS,
  epistles: EPISTLES_BOOKS,
  gospels: GOSPELS_BOOKS,
  devotional: ['Psalms'],
  chronological: [...OLD_TESTAMENT_BOOKS, ...NEW_TESTAMENT_BOOKS],
};

export const transformRemotePlanToPlan = (remote: RemoteCommunityPlan): Plan => {
  let parsedDays: Array<{ day: number; reading: string; books?: string[] }> = [];
  if (Array.isArray(remote.days_data)) {
    parsedDays = remote.days_data;
  } else if (typeof remote.days_data === 'string') {
    try {
      parsedDays = JSON.parse(remote.days_data);
    } catch {
      parsedDays = [];
    }
  }

  const extractedBooks: string[] = [];
  parsedDays.forEach((d) => {
    if (d.books && Array.isArray(d.books)) {
      d.books.forEach((b) => {
        if (!extractedBooks.includes(b)) extractedBooks.push(b);
      });
    }
  });

  const category = mapCategory(remote.category);
  const books = extractedBooks.length > 0 ? extractedBooks : CATEGORY_FALLBACK_BOOKS[category];
  // Pace the plan against the chapters it actually spans, so a 90-day New
  // Testament track covers the whole canon instead of a fraction of it.
  const totalChapters = books.reduce((sum, book) => sum + (BIBLE_CHAPTERS[book] || 0), 0);
  const planDays = Math.max(1, remote.duration_days || 0);

  // Once the group has finished, the plan is one to read alone again.
  const groupStart =
    remote.starts_on && daysBetween(fromDayKey(remote.starts_on), new Date()) < planDays ? remote.starts_on : undefined;

  return {
    id: `community-plan-${remote.id}`,
    title: remote.title,
    description: remote.description || `A discipleship reading path across ${remote.duration_days} days.`,
    longDescription: remote.description || `Complete ${remote.title} in ${remote.duration_days} days. Walk through the scriptures daily with the global GKNI church community.`,
    type: 'community',
    category,
    groupStart,
    readers:
      remote.readers_count && remote.counted_on
        ? { joined: remote.readers_count, readToday: remote.read_today_count ?? 0, countedOn: remote.counted_on }
        : undefined,
    details: {
      duration: `${remote.duration_days} days`,
      ends: 'Open Enrollment',
      chaptersPerDay: Math.max(1, Math.ceil(totalChapters / planDays)),
      books,
      order: category === 'chronological' ? 'chronological' : undefined,
      // A group ends on the day the team announced.
      ...(groupStart && { pace: 'days' as const, targetDays: planDays }),
    },
  };
};

/**
 * Returns cached community plans instantly, or the bundled fallback list only
 * when nothing has been cached yet. A cached empty list means the backend has no
 * active plans and is honoured as-is.
 */
export function getCommunityPlans(): Plan[] {
  try {
    const cached = localStorage.getItem(SWR_PLANS_CACHE_KEY);
    if (cached) {
      const parsed: RemoteCommunityPlan[] = JSON.parse(cached);
      if (Array.isArray(parsed)) {
        return [...builtInPlans, ...parsed.map(transformRemotePlanToPlan)];
      }
    }
  } catch {
    // fallback
  }
  return [...builtInPlans, ...featuredCommunityPlans];
}

/**
 * Fetches fresh community plans from the Rooted backend.
 * An empty array is a valid answer (no active plans) and is cached as such; the
 * bundled fallback list is only used when the request itself fails.
 */
export async function fetchLiveCommunityPlans(): Promise<Plan[]> {
  const API_BASE_URL = getApiBaseUrl();
  try {
    const res = await fetch(`${API_BASE_URL}/community/plans`);
    if (res.ok) {
      const data: RemoteCommunityPlan[] = await res.json();
      if (Array.isArray(data)) {
        try {
          localStorage.setItem(SWR_PLANS_CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore quota
        }
        return [...builtInPlans, ...data.map(transformRemotePlanToPlan)];
      }
    }
  } catch (err) {
    console.warn('Could not fetch live community plans from Rooted backend:', err);
  }
  return getCommunityPlans();
}

/** A plan as Rooted offers it now, with the group's day and counts. */
export function useCommunityPlan(id: string): Plan | undefined {
  const [plans, setPlans] = useState(getCommunityPlans);
  useEffect(() => {
    let active = true;
    void fetchLiveCommunityPlans().then((fresh) => active && setPlans(fresh));
    return () => {
      active = false;
    };
  }, [id]);
  return plans.find((plan) => plan.id === id);
}

/** Moves a member's copy along when the team changes the day their group starts. */
export function followGroup(plan: Plan, offered: Plan[]): Plan {
  const groupStart = plan.groupStart && offered.find(({ id }) => id === plan.id)?.groupStart;
  if (!groupStart || groupStart === plan.groupStart) return plan;
  const startDate = fromDayKey(groupStart);
  const isAhead = daysBetween(startDate, new Date()) < 0;
  return {
    ...plan,
    groupStart,
    startDate,
    ...(isAhead && { progress: 0, readingsRead: 0, lastReadOn: undefined }),
    details: completeDetails(plan.details, startDate),
    updatedAt: Date.now(),
  };
}

/** For part of 2 January 2027 the New Testament group had four chapters every day. */
const FOUR_CHAPTERS_DAY = '2027-01-02';
export const isOnFourChapters = (plan: Plan): boolean => !!plan.groupStart && !plan.removed && plan.details.pace === 'chapters';

/**
 * Puts a member's copy back on the group's own days. A reading finished that day counts as done,
 * also when the change had opened it again: the device still remembers it.
 */
export function undoFourChapters(plan: Plan, offered: Plan[], wasDoneOn: (day: string) => boolean): Plan {
  if (!isOnFourChapters(plan)) return plan;
  const offer = offered.find(({ id }) => id === plan.id);
  if (!offer?.groupStart || offer.details.pace !== 'days') return plan;
  const days = getPlanDays(offer.details);
  // Rooted still offers the short plan.
  if (days.length === getPlanDays(plan.details).length) return plan;

  const details = completeDetails(offer.details, plan.startDate);
  const doneThatDay = wasDoneOn(FOUR_CHAPTERS_DAY) ? FOUR_CHAPTERS_DAY : undefined;
  const lastReadOn = plan.lastReadOn && plan.lastReadOn >= FOUR_CHAPTERS_DAY ? plan.lastReadOn : doneThatDay ?? plan.lastReadOn;
  const readingsRead =
    lastReadOn && lastReadOn >= FOUR_CHAPTERS_DAY
      ? readingsThroughDay(details, days, daysBetween(fromDayKey(plan.groupStart!), fromDayKey(lastReadOn)))
      : plan.readingsRead ?? 0;
  return {
    ...plan,
    title: offer.title,
    description: offer.description,
    longDescription: offer.longDescription,
    details,
    lastReadOn,
    readingsRead,
    progress: Math.min(100, Math.round((readingsRead / getPlanReadings(details).length) * 100)),
    // Just after the last change, so that reading done since then on another device still wins.
    updatedAt: (plan.updatedAt ?? 0) + 1,
  };
}
