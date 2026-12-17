import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  createThemeController,
  MIN_INTERACTIVE_TARGET_PX,
  OKABE_ITO_PALETTE,
  readThemeMode,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeThemeMode,
  type StorageLike,
} from "./index.js";

function createStorage(initial: Record<string, string> = {}): StorageLike {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

describe("@plotfast/ui theme foundations", () => {
  it("persists only supported theme modes and defaults safely to system", () => {
    const storage = createStorage({ [THEME_STORAGE_KEY]: "dark" });
    expect(readThemeMode(storage)).toBe("dark");
    writeThemeMode(storage, "light");
    expect(readThemeMode(storage)).toBe("light");
    expect(readThemeMode(createStorage({ [THEME_STORAGE_KEY]: "custom" }))).toBe("system");
    expect(readThemeMode(createStorage())).toBe("system");
  });

  it("resolves explicit and system themes", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("updates the root theme, follows system changes and disposes its listener", () => {
    const storage = createStorage();
    const root = { dataset: {} as { theme?: string } };
    let listener: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: (_type: "change", next: () => void) => { listener = next; },
      removeEventListener: (_type: "change", current: () => void) => {
        if (listener === current) listener = undefined;
      },
    };
    const theme = createThemeController(root, storage, media);
    expect(root.dataset.theme).toBe("light");
    media.matches = true;
    listener?.();
    expect(root.dataset.theme).toBe("dark");
    theme.setMode("light");
    expect(root.dataset.theme).toBe("light");
    expect(theme.getMode()).toBe("light");
    expect(readThemeMode(storage)).toBe("light");
    theme.dispose();
    expect(listener).toBeUndefined();
  });

  it("exposes the eight ordered Okabe–Ito series colors and minimum target", () => {
    expect(OKABE_ITO_PALETTE).toEqual([
      "#000000", "#0072B2", "#D55E00", "#009E73",
      "#CC79A7", "#E69F00", "#56B4E9", "#F0E442",
    ]);
    expect(MIN_INTERACTIVE_TARGET_PX).toBe(24);
  });

  it("keeps normal-size interface text above WCAG AA contrast in both themes", () => {
    const foregroundBackgroundPairs = [
      ["#16211d", "#eef1ec"], ["#636e65", "#eef1ec"],
      ["#1a6d60", "#ffffff"], ["#a35826", "#ffffff"],
      ["#b23a48", "#ffffff"], ["#2e6e9e", "#ffffff"],
      ["#e8eeea", "#0f1714"], ["#9aa79e", "#0f1714"],
      ["#5cc2b1", "#16201c"], ["#e0925a", "#16201c"],
      ["#e5707e", "#16201c"], ["#6fa8dc", "#16201c"],
    ];
    for (const [foreground, background] of foregroundBackgroundPairs) {
      expect(contrastRatio(foreground!, background!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("does not accept a chart-series color as a semantic warning or error token", () => {
    const seriesColors = new Set<string>(OKABE_ITO_PALETTE);
    expect(["#a35826", "#e0925a", "#b23a48", "#e5707e"].some((color) => seriesColors.has(color))).toBe(false);
  });
});
