import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch } from '../utils/authToken';
import { fromDayKey } from '../utils/planSchedule';
import type { Plan } from '../types';

const API_BASE_URL = getApiBaseUrl();

const ORDERS = ['books', 'chronological', 'healing'];
const PACES = ['chapters', 'time', 'days'];
const asNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const asDay = (value: unknown): string | undefined =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;

const asPlan = (raw: any): Plan | null => {
  if (!raw || typeof raw !== 'object' || !raw.id || !raw.title) return null;
  const details = raw.details && typeof raw.details === 'object' ? raw.details : {};
  return {
    id: String(raw.id),
    title: String(raw.title),
    description: typeof raw.description === 'string' ? raw.description : '',
    longDescription: typeof raw.longDescription === 'string' ? raw.longDescription : '',
    type: raw.type === 'community' ? 'community' : 'user',
    category: raw.category,
    details: {
      duration: String(details.duration ?? ''),
      ends: String(details.ends ?? ''),
      chaptersPerDay: Number(details.chaptersPerDay) || 1,
      books: Array.isArray(details.books)
        ? details.books.map((book: unknown) => String(book))
        : [],
      order: ORDERS.includes(details.order) ? details.order : undefined,
      pace: PACES.includes(details.pace) ? details.pace : undefined,
      minutesPerDay: asNumber(details.minutesPerDay),
      wordsPerMinute: asNumber(details.wordsPerMinute),
      targetDays: asNumber(details.targetDays),
      readingsDone: asNumber(details.readingsDone),
      daysDone: asNumber(details.daysDone),
    },
    groupStart: asDay(raw.groupStart),
    lastReadOn: asDay(raw.lastReadOn),
    // The group's day, also on a device in another time zone.
    startDate: asDay(raw.groupStart) ? fromDayKey(raw.groupStart) : raw.startDate ? new Date(raw.startDate) : undefined,
    progress: typeof raw.progress === 'number' ? raw.progress : 0,
    readingsRead: asNumber(raw.readingsRead),
    updatedAt: asNumber(raw.updatedAt),
    removed: raw.removed === true || undefined,
  };
};

/** Load the reading plans saved to this account. */
export async function fetchUserPlans(userId: number): Promise<Plan[]> {
  const response = await authorizedFetch(`${API_BASE_URL}/users/${userId}/plans`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Could not load your plans.');

  const data = await response.json().catch(() => null);
  const list = Array.isArray(data?.plans)
    ? data.plans
    : Array.isArray(data)
      ? data
      : [];
  return list
    .map(asPlan)
    .filter((plan: Plan | null): plan is Plan => plan !== null);
}

/** Save one plan to the account so the other app can see it. */
export async function saveUserPlan(userId: number, plan: Plan): Promise<void> {
  const response = await authorizedFetch(
    `${API_BASE_URL}/users/${userId}/plans/${encodeURIComponent(plan.id)}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        plan: {
          ...plan,
          startDate: plan.startDate ? plan.startDate.toISOString() : null,
        },
      }),
    }
  );
  if (!response.ok) throw new Error('Could not save your plan.');
}

const progressOf = (plan: Plan) => plan.progress ?? 0;

function pickPlan(local: Plan, remote: Plan): { plan: Plan; localWins: boolean } {
  // Both copies come from the web app: the last change counts, also after an edit or a delete.
  if (local.updatedAt && remote.updatedAt && local.updatedAt !== remote.updatedAt) {
    return local.updatedAt > remote.updatedAt
      ? { plan: local, localWins: true }
      : { plan: remote, localWins: false };
  }
  // A copy without the time comes from an app that doesn't know the newer plan settings.
  if (local.updatedAt && !remote.updatedAt) {
    const progress = Math.max(progressOf(local), progressOf(remote));
    return {
      plan: { ...local, progress, readingsRead: progress === progressOf(local) ? local.readingsRead : undefined },
      localWins: true,
    };
  }
  const localProgress = progressOf(local);
  const remoteProgress = progressOf(remote);
  if (localProgress !== remoteProgress) {
    return localProgress > remoteProgress
      ? { plan: local, localWins: true }
      : { plan: remote, localWins: false };
  }
  if (!!local.startDate !== !!remote.startDate) {
    return local.startDate
      ? { plan: local, localWins: true }
      : { plan: remote, localWins: false };
  }
  return { plan: remote, localWins: false };
}

/**
 * Combine the plans on this device with the plans on the server.
 * The copy changed last wins. Without that, the more advanced one does (higher
 * progress, then started).
 * `toSave` holds the local plans the server does not have yet or has older.
 */
export function mergeUserPlans(
  localPlans: Plan[],
  remotePlans: Plan[]
): { plans: Plan[]; toSave: Plan[] } {
  const merged = new Map<string, Plan>();
  const toSave: Plan[] = [];
  const remoteIds = new Set<string>();

  for (const plan of localPlans) merged.set(plan.id, plan);
  for (const remote of remotePlans) {
    remoteIds.add(remote.id);
    const local = merged.get(remote.id);
    if (!local) {
      merged.set(remote.id, remote);
      continue;
    }
    const { plan, localWins } = pickPlan(local, remote);
    merged.set(remote.id, plan);
    if (localWins) toSave.push(plan);
  }
  for (const local of localPlans) {
    if (!remoteIds.has(local.id)) toSave.push(local);
  }

  return { plans: Array.from(merged.values()), toSave };
}
