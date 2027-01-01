import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch } from '../utils/authToken';
import { newKey } from '../utils/newKey';

/** The same list as in Rooted, which refuses any other. */
export const TESTIMONY_CATEGORIES = [
  'Salvation',
  'Healing',
  'Deliverance',
  'Provision',
  'Family',
  'Career and studies',
  'Spiritual growth',
  'Other',
];

export interface TestimonyDraft {
  /** Stays the same when sending is tried again, so Rooted saves it once. */
  submission_key: string;
  person_name: string;
  contact: string;
  title: string;
  story: string;
  category: string;
  happened_on: string;
  occasion: string;
}

/** What is being written lasts as long as the browser tab, also through a reload or signing in again. */
const draftKey = (userId: number): string => `gethsemane_testimony:${userId}`;

export const loadDraft = (userId: number, person: { name: string; email?: string }): TestimonyDraft => {
  const blank: TestimonyDraft = {
    submission_key: newKey(),
    person_name: person.name,
    contact: person.email ?? '',
    title: '',
    story: '',
    category: '',
    happened_on: '',
    occasion: '',
  };
  try {
    return { ...blank, ...JSON.parse(sessionStorage.getItem(draftKey(userId)) || '{}') };
  } catch {
    return blank;
  }
};

export const keepDraft = (userId: number, draft: TestimonyDraft | null): void => {
  try {
    if (draft) sessionStorage.setItem(draftKey(userId), JSON.stringify(draft));
    else sessionStorage.removeItem(draftKey(userId));
  } catch {
    // Storage is unavailable: the text lasts while the page is open.
  }
};

/** Sends a testimony to the ministry team in Rooted. The page says that it may be shared. Throws with words for the writer. */
export const sendTestimony = async (draft: TestimonyDraft): Promise<void> => {
  let response: Response;
  try {
    response = await authorizedFetch(`${getApiBaseUrl()}/testimonies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, happened_on: draft.happened_on || null, may_share: true }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error('There’s no connection right now. Your testimony is still here, so please try again.');
  }
  if (response.ok) return;
  if (response.status === 422) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.message || 'Please check what you wrote and try again.');
  }
  if (response.status === 429) throw new Error('You’ve sent several in a short time. Please wait a minute and try again.');
  throw new Error('We couldn’t send it just now. Your testimony is still here, so please try again.');
};
