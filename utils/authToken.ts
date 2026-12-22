/**
 * Rooted API sign-in token.
 *
 * Rooted returns a Bearer token when someone signs in. We keep it in
 * localStorage beside the saved profile and send it with every call that reads
 * or changes the signed-in person's own account or progress, so Rooted can
 * check the call really comes from them.
 */

const TOKEN_KEY = 'rootedApiToken';
const PROFILE_KEY = 'userProfile';

export const AUTH_EXPIRED_EVENT = 'gethsemane:auth-expired';

export const getAuthToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setAuthToken = (token?: string | null): void => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // storage unavailable (private mode): the session lasts for this page only
  }
};

export const clearAuthToken = (): void => setAuthToken(null);

/** Headers for a JSON call, with the Bearer token when there is one. */
export const authHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
  const token = getAuthToken();
  return {
    Accept: 'application/json',
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

/**
 * fetch() for calls on the signed-in person's own data. When Rooted answers
 * 401 the token is missing or expired, so the saved session is cleared and the
 * app is told to show the signed-out state.
 */
export const authorizedFetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const headers = authHeaders((init.headers as Record<string, string>) || {});
  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    clearAuthToken();
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }

  return response;
};
