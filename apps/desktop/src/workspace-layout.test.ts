import { describe, expect, it } from "vitest";
import type { SerializedDockview } from "dockview-react";
import {
  loadWorkspaceLayout,
  parseWorkspaceLayout,
  saveWorkspaceLayout,
  WORKSPACE_LAYOUT_STORAGE_KEY,
  WORKSPACE_LAYOUT_VERSION,
} from "./workspace-layout.js";
import type { StorageLike } from "@plotfast/ui";

function createStorage(initial: Record<string, string> = {}): StorageLike {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

const validLayout = {
  grid: { root: {}, height: 800, width: 1200, orientation: "HORIZONTAL" },
  panels: { home: {}, figure: {} },
};
const saved = (version = WORKSPACE_LAYOUT_VERSION, layout: unknown = validLayout): string =>
  JSON.stringify({ version, layout });

describe("versioned Dockview layout preferences", () => {
  it("round-trips a known layout in local preferences", () => {
    const storage = createStorage();
    expect(saveWorkspaceLayout(storage, validLayout as unknown as SerializedDockview)).toBe(true);
    expect(loadWorkspaceLayout(storage)).toEqual(validLayout);
    expect(storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY)).toContain('"version":1');
  });

  it("rejects malformed, unsupported and unknown panel layouts", () => {
    expect(parseWorkspaceLayout("not json")).toBeNull();
    expect(parseWorkspaceLayout(saved(WORKSPACE_LAYOUT_VERSION + 1))).toBeNull();
    expect(parseWorkspaceLayout(saved(1, { ...validLayout, panels: { legacy: {} } }))).toBeNull();
    expect(parseWorkspaceLayout(saved(1, { grid: {}, panels: {} }))).toBeNull();
  });

  it("returns the initial-layout signal when storage is unavailable or empty", () => {
    expect(loadWorkspaceLayout(createStorage())).toBeNull();
    const blockedStorage: StorageLike = {
      getItem: () => { throw new Error("storage disabled"); },
      setItem: () => { throw new Error("storage disabled"); },
    };
    expect(loadWorkspaceLayout(blockedStorage)).toBeNull();
    expect(saveWorkspaceLayout(blockedStorage, validLayout as unknown as SerializedDockview)).toBe(false);
  });
});
