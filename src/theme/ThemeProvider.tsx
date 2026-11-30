import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { Platform, useColorScheme } from 'react-native';

import {
  DarkThemeTokens,
  LightThemeTokens,
  type SemanticTheme,
  type ThemeMode,
} from './tokens';

const THEME_STORAGE_KEY = 'ds-theme';
const emptySubscribe = () => () => {};

interface ThemeContextValue {
  theme: SemanticTheme;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
}

const DEFAULT_THEME_VALUE: ThemeContextValue = {
  theme: LightThemeTokens,
  themeMode: 'system',
  setThemeMode: () => {},
  isDark: false,
};

const globalStore = globalThis as typeof globalThis & {
  __daystackThemeContext?: React.Context<ThemeContextValue>;
};

const ThemeContext =
  globalStore.__daystackThemeContext ??
  (globalStore.__daystackThemeContext =
    createContext<ThemeContextValue>(DEFAULT_THEME_VALUE));

export function DaystackThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setThemeModeState(stored);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  // Match SSR ('light') during initial web hydration pass, then apply dark/stored mode cleanly.
  const effectiveScheme =
    Platform.OS === 'web' && !hasHydrated ? 'light' : systemScheme;

  const resolvedScheme: 'light' | 'dark' =
    Platform.OS === 'web' && !hasHydrated
      ? 'light'
      : themeMode === 'system'
        ? effectiveScheme === 'dark'
          ? 'dark'
          : 'light'
        : themeMode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: resolvedScheme === 'dark' ? DarkThemeTokens : LightThemeTokens,
      themeMode,
      setThemeMode,
      isDark: resolvedScheme === 'dark',
    }),
    [resolvedScheme, themeMode, setThemeMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useDaystackTheme(): ThemeContextValue {
  return useContext(ThemeContext) ?? DEFAULT_THEME_VALUE;
}
