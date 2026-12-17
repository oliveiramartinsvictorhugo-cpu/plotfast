export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = Exclude<ThemeMode, "system">;

export const THEME_STORAGE_KEY = "plotfast.ui.theme.v1";
export const MIN_INTERACTIVE_TARGET_PX = 24;

export { pastedTextFile, readBrowserTextFile } from "./text-file.js";
export type { TextFilePayload } from "./text-file.js";

/** Okabe–Ito series colors, paired with non-color marks by figure renderers. */
export const OKABE_ITO_PALETTE = [
  "#000000",
  "#0072B2",
  "#D55E00",
  "#009E73",
  "#CC79A7",
  "#E69F00",
  "#56B4E9",
  "#F0E442",
] as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ThemeRootLike {
  dataset: { theme?: string };
}

export interface ColorSchemeLike {
  readonly matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export function readThemeMode(storage: StorageLike): ThemeMode {
  const value = storage.getItem(THEME_STORAGE_KEY);
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function writeThemeMode(storage: StorageLike, mode: ThemeMode): void {
  storage.setItem(THEME_STORAGE_KEY, mode);
}

export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
  return mode === "system" ? (systemPrefersDark ? "dark" : "light") : mode;
}

export function createThemeController(
  root: ThemeRootLike,
  storage: StorageLike,
  colorScheme: ColorSchemeLike,
): { getMode(): ThemeMode; setMode(mode: ThemeMode): void; dispose(): void } {
  let mode = readThemeMode(storage);
  const apply = (): void => { root.dataset.theme = resolveTheme(mode, colorScheme.matches); };
  const onSystemChange = (): void => { if (mode === "system") apply(); };
  colorScheme.addEventListener("change", onSystemChange);
  apply();
  return {
    getMode: () => mode,
    setMode: (nextMode) => {
      mode = nextMode;
      writeThemeMode(storage, nextMode);
      apply();
    },
    dispose: () => colorScheme.removeEventListener("change", onSystemChange),
  };
}

/** WCAG relative luminance contrast ratio, useful for checking token pairs. */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string): number => {
    const normalized = hex.replace(/^#/, "");
    if (!/^[\da-f]{6}$/i.test(normalized)) throw new Error(`Invalid RGB color: ${hex}`);
    const channels = [0, 2, 4].map((offset) => {
      const channel = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  };
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

export { PLOT_FAMILY_GUIDE } from "./plot-family-guide.js";
export type { PlotFamilyName } from "./plot-family-guide.js";
