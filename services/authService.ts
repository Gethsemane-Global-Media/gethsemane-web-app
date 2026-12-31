import { getApiBaseUrl } from '../utils/apiConfig';
import { authorizedFetch, clearAuthToken, getAuthToken, setAuthToken } from '../utils/authToken';

const API_BASE_URL = getApiBaseUrl();

export interface StudentProfile {
  id: number;
  matric_number: string;
  first_name: string;
  last_name: string;
  email: string;
  waves?: Array<{
    id: number;
    name: string;
    cohort_year: number;
    school?: { name: string; code: string };
  }>;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  avatar_url?: string | null;
  student?: StudentProfile | null;
}

const API_ORIGIN = (() => {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return '';
  }
})();

/**
 * The API returns the stored avatar as an absolute URL built from APP_URL, which
 * can be a relative path or an http:// host. Resolve it against the API origin
 * so <img> renders it on the https site instead of being blocked.
 */
export const normalizeAvatarUrl = (raw?: string | null): string | undefined => {
  const value = (raw ?? '').trim();
  if (!value) return undefined;
  if (value.startsWith('data:') || value.startsWith('blob:')) return value;

  try {
    const base =
      API_ORIGIN || (typeof window !== 'undefined' ? window.location.origin : undefined);
    const parsed = new URL(value, base);
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && parsed.protocol === 'http:') {
      parsed.protocol = 'https:';
    }
    return parsed.toString();
  } catch {
    return value;
  }
};

export const loginUser = async (email: string, password: string): Promise<AuthUser> => {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const message = errData.message || (errData.errors ? Object.values(errData.errors).flat().join(' ') : 'Invalid credentials.');
    throw new Error(message);
  }

  const data = await response.json();
  setAuthToken(data.token);
  return data.user;
};

export const loginWithGoogleApi = async (payload: {
  /** Google's signed ID token (the `credential` from Google sign-in). Rooted checks it with Google. */
  id_token?: string;
  email: string;
  name: string;
  google_id?: string;
  avatar_url?: string;
}): Promise<AuthUser> => {
  const baseUrl = getApiBaseUrl();
  const targetUrl = `${baseUrl}/auth/google`;
  let response: Response;

  try {
    response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (netErr: any) {
    console.error(`[AuthService] Network failure reaching ${targetUrl}:`, netErr);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('You appear to be offline. Please check your internet connection.');
    }
    throw new Error('Unable to connect to authentication server. Please try again or use web redirect.');
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const message = errData.message || 'Google authentication failed.';
    throw new Error(message);
  }

  const data = await response.json();
  setAuthToken(data.token);
  return data.user;
};

export const registerUser = async (name: string, email: string, password: string): Promise<AuthUser> => {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({ name, email, password }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const message = errData.message || (errData.errors ? Object.values(errData.errors).flat().join(' ') : 'Registration failed.');
    throw new Error(message);
  }

  const data = await response.json();
  setAuthToken(data.token);
  return data.user;
};

export const linkStudentAccount = async (
  userId: number,
  matricNumber: string,
  studentPassword: string
): Promise<AuthUser> => {
  const response = await authorizedFetch(`${API_BASE_URL}/auth/link-student`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_id: userId,
      matric_number: matricNumber,
      student_password: studentPassword,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Failed to link student account.');
  }

  const data = await response.json();
  return data.user;
};

export const uploadUserAvatarApi = async (userId: number, imageBlobOrFile: Blob | File): Promise<string> => {
  const formData = new FormData();
  formData.append('avatar', imageBlobOrFile, 'avatar.jpg');

  const response = await authorizedFetch(`${API_BASE_URL}/users/${userId}/avatar`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Failed to upload avatar.');
  }

  const data = await response.json();
  const avatarUrl = normalizeAvatarUrl(data.avatar_url);
  if (!avatarUrl) {
    throw new Error('The server did not return the saved photo.');
  }
  return avatarUrl;
};

/** Read the profile saved on the server (latest name and photo). */
export const getUserProfileApi = async (userId: number): Promise<AuthUser> => {
  const response = await authorizedFetch(`${API_BASE_URL}/users/${userId}/profile`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Failed to load profile.');
  }

  const data = await response.json();
  return data.user;
};

export const updateUserProfileApi = async (
  userId: number,
  payload: { name?: string; avatar_url?: string }
): Promise<AuthUser> => {
  const response = await authorizedFetch(`${API_BASE_URL}/users/${userId}/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'Failed to update profile.');
  }

  const data = await response.json();
  return data.user;
};


/** Revoke this device's token on Rooted, then forget it here. Never throws. */
export const logoutApi = async (): Promise<void> => {
  const token = getAuthToken();
  clearAuthToken();
  if (!token) return;

  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
  } catch {
    // offline: the token still expires on its own
  }
};
