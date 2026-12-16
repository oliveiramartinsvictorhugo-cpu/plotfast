import { describe, expect, it } from "vitest";
import { DEFAULT_HOTBAR_PREFERENCES, readHotbarPreferences, writeHotbarPreferences, type PreferenceStorage } from "./hotbar-preferences.js";

function memoryStorage(initial: string | null = null): PreferenceStorage {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key, next) => { value = next; },
  };
}

describe("hotbar preferences", () => {
  it("stores tool order and layout outside the project/figure document", () => {
    const storage = memoryStorage();
    const value = { ...DEFAULT_HOTBAR_PREFERENCES, toolIds: ["text", "axis-break"] as const, position: "right" as const };
    writeHotbarPreferences(storage, value);
    expect(readHotbarPreferences(storage)).toEqual(value);
  });

  it("falls back to defaults for malformed settings and filters unknown IDs", () => {
    expect(readHotbarPreferences(memoryStorage("not-json"))).toBe(DEFAULT_HOTBAR_PREFERENCES);
    const storage = memoryStorage(JSON.stringify({
      toolIds: ["text", "dangerous-tool", "text"], position: "left", iconSize: "medium", showLabels: true,
    }));
    expect(readHotbarPreferences(storage).toolIds).toEqual(["text"]);
  });
});
