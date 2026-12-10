import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Platform, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import { darkColors, darkGradients, lightColors, lightGradients, type ColorTokens, type Gradients } from "./theme";

export type { ColorTokens, Gradients } from "./theme";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "caelestia.theme.preference";

type ThemeContextValue = {
  colors: ColorTokens;
  gradients: Gradients;
  scheme: "light" | "dark";
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  gradients: lightGradients,
  scheme: "light",
  preference: "light",
  setPreference: () => undefined,
});

function isPreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

async function readPreference(): Promise<ThemePreference> {
  try {
    const stored =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(STORAGE_KEY)
        : await SecureStore.getItemAsync(STORAGE_KEY);
    return isPreference(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

async function writePreference(preference: ThemePreference): Promise<void> {
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(STORAGE_KEY, preference);
    else await SecureStore.setItemAsync(STORAGE_KEY, preference);
  } catch {
    // The preference still applies for this session even if it cannot be saved.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("light");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void readPreference().then((stored) => {
      if (!active) return;
      setPreferenceState(stored);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void writePreference(next);
  }, []);

  const scheme: "light" | "dark" =
    preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: scheme === "dark" ? darkColors : lightColors,
      gradients: scheme === "dark" ? darkGradients : lightGradients,
      scheme,
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );

  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useColors(): ColorTokens {
  return useContext(ThemeContext).colors;
}

export function useGradients(): Gradients {
  return useContext(ThemeContext).gradients;
}

export function useThemePreference() {
  const { preference, scheme, setPreference } = useContext(ThemeContext);
  return { preference, scheme, setPreference };
}

/** Builds a StyleSheet from the active palette and rebuilds it only when the theme changes. */
export function useThemedStyles<T>(create: (colors: ColorTokens) => T): T {
  const colors = useColors();
  return useMemo(() => create(colors), [create, colors]);
}
