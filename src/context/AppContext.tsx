import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { PublicSiteData, UserProfile } from '../types.ts';
import { apiRequest } from '../lib/api.ts';

export type ThemeMode = 'light' | 'dark';

interface AppContextValue {
  site: PublicSiteData | null;
  siteLoading: boolean;
  siteError: string | null;
  refreshSite: () => Promise<void>;
  user: UserProfile | null;
  token: string | null;
  setSession: (user: UserProfile, token: string) => void;
  updateUser: (user: UserProfile) => void;
  signOut: () => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  currentPath: string;
  searchParams: URLSearchParams;
  navigate: (to: string) => void;
  storeBookingAccessToken: (bookingId: string, accessToken: string) => void;
  getBookingAccessToken: (bookingId: string) => string | undefined;
}

const AppContext = createContext<AppContextValue | null>(null);

function readHashLocation(): { path: string; search: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = raw.split('?');
  const normalizedPath = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return {
    path: normalizedPath.replace(/\/+$/, '') || '/',
    search: new URLSearchParams(queryPart || ''),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [site, setSite] = useState<PublicSiteData | null>(null);
  const [siteLoading, setSiteLoading] = useState(true);
  const [siteError, setSiteError] = useState<string | null>(null);

  // Auth token kept strictly in JS/React memory (never localStorage)
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [bookingTokens, setBookingTokens] = useState<Record<string, string>>({});

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('laundry963hz-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage failures
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [loc, setLoc] = useState<{ path: string; search: URLSearchParams }>(() => readHashLocation());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('laundry963hz-theme', theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => {
      setLoc(readHashLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshSite = useCallback(async () => {
    setSiteLoading(true);
    setSiteError(null);
    try {
      const data = await apiRequest<PublicSiteData>('/api/site');
      setSite(data);
      document.title = `${data.profile.name} — ${data.profile.category}`;
    } catch (err) {
      setSiteError(err instanceof Error ? err.message : 'Unable to load studio information.');
    } finally {
      setSiteLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSite();
  }, [refreshSite]);

  const navigate = useCallback((to: string) => {
    const normalized = to.startsWith('/') ? to : `/${to}`;
    window.location.hash = `#${normalized}`;
    setLoc(readHashLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const setSession = useCallback((nextUser: UserProfile, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
  }, []);

  const updateUser = useCallback((nextUser: UserProfile) => {
    setUser(nextUser);
  }, []);

  const signOut = useCallback(() => {
    if (token) {
      void apiRequest('/api/auth/logout', { method: 'POST', token }).catch(() => undefined);
    }
    setUser(null);
    setToken(null);
    navigate('/');
  }, [token, navigate]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const storeBookingAccessToken = useCallback((bookingId: string, accessToken: string) => {
    setBookingTokens((prev) => ({ ...prev, [bookingId]: accessToken }));
  }, []);

  const getBookingAccessToken = useCallback(
    (bookingId: string) => bookingTokens[bookingId],
    [bookingTokens]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      site,
      siteLoading,
      siteError,
      refreshSite,
      user,
      token,
      setSession,
      updateUser,
      signOut,
      theme,
      toggleTheme,
      currentPath: loc.path,
      searchParams: loc.search,
      navigate,
      storeBookingAccessToken,
      getBookingAccessToken,
    }),
    [
      site,
      siteLoading,
      siteError,
      refreshSite,
      user,
      token,
      setSession,
      updateUser,
      signOut,
      theme,
      toggleTheme,
      loc.path,
      loc.search,
      navigate,
      storeBookingAccessToken,
      getBookingAccessToken,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return ctx;
}
