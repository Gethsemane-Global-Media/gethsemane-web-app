import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  loginUser,
  registerUser,
  loginWithGoogleApi,
  linkStudentAccount,
  getUserProfileApi,
  logoutApi,
  normalizeAvatarUrl,
  AuthUser,
} from '../services/authService';
import { AUTH_EXPIRED_EVENT } from '../utils/authToken';

export interface UserProfileState {
  id?: number;
  userId?: number;
  name: string;
  email?: string;
  avatarUrl?: string;
  role: string;
  student?: AuthUser['student'] | null;
}

interface AuthContextType {
  user: UserProfileState | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<AuthUser>;
  register: (name: string, email: string, pass: string) => Promise<AuthUser>;
  loginWithGoogle: (payload: { id_token?: string; email: string; name: string; avatar_url?: string; google_id?: string }) => Promise<AuthUser>;
  linkStudent: (matric: string, pass: string) => Promise<AuthUser>;
  updateUser: (updated: UserProfileState) => void;
  logout: () => void;
}

const defaultProfile: UserProfileState = {
  name: 'User',
  role: 'Community Member',
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfileState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Sync session on mount and listen to cross-tab storage changes
  useEffect(() => {
    const hydrate = () => {
      try {
        const stored = localStorage.getItem('userProfile');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.name) {
            setUser({
              ...parsed,
              id: parsed.id ?? parsed.userId,
              userId: parsed.userId ?? parsed.id,
            });
          }
        }
      } catch (err) {
        console.error('Session hydration error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    hydrate();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'userProfile') {
        if (e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue);
            setUser({
              ...parsed,
              id: parsed.id ?? parsed.userId,
              userId: parsed.userId ?? parsed.id,
            });
          } catch {}
        } else {
          setUser(null);
        }
      }
    };

    // Rooted rejected the saved token (expired or signed out elsewhere): show the signed-out state.
    const handleAuthExpired = () => setUser(null);

    window.addEventListener('storage', handleStorage);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const saveProfile = (profile: UserProfileState | null) => {
    setUser(profile);
    if (profile) {
      localStorage.setItem('userProfile', JSON.stringify(profile));
    } else {
      localStorage.removeItem('userProfile');
    }
  };

  const transformUserToProfile = (authUser: AuthUser): UserProfileState => {
    return {
      id: authUser.id,
      userId: authUser.id,
      name: authUser.name,
      email: authUser.email,
      avatarUrl: normalizeAvatarUrl(authUser.avatar_url),
      role: authUser.student ? 'Discipleship Candidate' : 'Community Member',
      student: authUser.student || null,
    };
  };

  // Refresh the name and photo from the server so a change made on the phone
  // shows here on the next visit.
  const refreshedUserIdRef = useRef<number | null>(null);
  useEffect(() => {
    const id = user?.userId ?? user?.id;
    if (!id) {
      refreshedUserIdRef.current = null;
      return;
    }
    if (refreshedUserIdRef.current === id) return;
    refreshedUserIdRef.current = id;
    let cancelled = false;
    getUserProfileApi(id)
      .then((authUser) => {
        if (cancelled) return;
        const refreshed = transformUserToProfile(authUser);
        const localOnlyPhoto =
          user?.avatarUrl &&
          (user.avatarUrl.startsWith('data:') || user.avatarUrl.startsWith('blob:'));
        if (!refreshed.avatarUrl && localOnlyPhoto) {
          refreshed.avatarUrl = user?.avatarUrl;
        }
        saveProfile(refreshed);
      })
      .catch(() => {
        // Offline or server error: keep the saved local profile.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.userId, user?.id]);

  const login = async (email: string, pass: string): Promise<AuthUser> => {
    const authUser = await loginUser(email, pass);
    saveProfile(transformUserToProfile(authUser));
    return authUser;
  };

  const register = async (name: string, email: string, pass: string): Promise<AuthUser> => {
    const authUser = await registerUser(name, email, pass);
    saveProfile(transformUserToProfile(authUser));
    return authUser;
  };

  const loginWithGoogle = async (payload: {
    id_token?: string;
    email: string;
    name: string;
    avatar_url?: string;
    google_id?: string;
  }): Promise<AuthUser> => {
    const authUser = await loginWithGoogleApi(payload);
    saveProfile(transformUserToProfile(authUser));
    return authUser;
  };

  const linkStudent = async (matric: string, pass: string): Promise<AuthUser> => {
    if (!user?.userId) throw new Error('You must be signed in to link a student account.');
    const authUser = await linkStudentAccount(user.userId, matric, pass);
    saveProfile(transformUserToProfile(authUser));
    return authUser;
  };

  const updateUser = (updated: UserProfileState) => {
    saveProfile(updated);
  };

  const logout = () => {
    void logoutApi();
    saveProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user && !!user.userId,
        isLoading,
        login,
        register,
        loginWithGoogle,
        linkStudent,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
