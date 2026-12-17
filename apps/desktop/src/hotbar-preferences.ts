import { INITIAL_FIGURE_TOOLS, type FigureToolId } from "@plotfast/figures";

const STORAGE_KEY = "plotfast.desktop.hotbar.v2";
const validToolIds = new Set<FigureToolId>(INITIAL_FIGURE_TOOLS.map((tool) => tool.id));

export type HotbarPreferences = Readonly<{
  toolIds: readonly FigureToolId[];
  position: "left" | "right" | "top" | "bottom" | "floating";
  iconSize: "small" | "medium" | "large";
  showLabels: boolean;
  showHotbar: boolean;
  shortcuts: Partial<Record<FigureToolId, string>>;
}>;

export const DEFAULT_HOTBAR_PREFERENCES: HotbarPreferences = Object.freeze({
  toolIds: Object.freeze(INITIAL_FIGURE_TOOLS.slice(0, 10).map((tool) => tool.id)),
  position: "left",
  iconSize: "medium",
  showLabels: false,
  showHotbar: true,
  shortcuts: Object.freeze({}),
});

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readHotbarPreferences(storage: PreferenceStorage): HotbarPreferences {
  try {
    const json = storage.getItem(STORAGE_KEY);
    if (json === null) return DEFAULT_HOTBAR_PREFERENCES;
    const value: unknown = JSON.parse(json);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return DEFAULT_HOTBAR_PREFERENCES;
    const record = value as Record<string, unknown>;
    if (!Array.isArray(record.toolIds) || typeof record.showLabels !== "boolean" || record.showHotbar !== undefined && typeof record.showHotbar !== "boolean" ||
      !["left", "right", "top", "bottom", "floating"].includes(String(record.position)) ||
      !["small", "medium", "large"].includes(String(record.iconSize))) return DEFAULT_HOTBAR_PREFERENCES;
    const toolIds = [...new Set(record.toolIds.filter((id): id is FigureToolId =>
      typeof id === "string" && validToolIds.has(id as FigureToolId),
    ))];
    const shortcuts = typeof record.shortcuts === "object" && record.shortcuts !== null ? Object.fromEntries(Object.entries(record.shortcuts).filter(([id, key]) => validToolIds.has(id as FigureToolId) && typeof key === "string" && key.length === 1)) as Partial<Record<FigureToolId, string>> : {};
    if (toolIds.length === 0) return DEFAULT_HOTBAR_PREFERENCES;
    return Object.freeze({
      toolIds: Object.freeze(toolIds),
      position: record.position as HotbarPreferences["position"],
      iconSize: record.iconSize as HotbarPreferences["iconSize"],
      showLabels: record.showLabels,
      showHotbar: typeof record.showHotbar === "boolean" ? record.showHotbar : true,
      shortcuts: Object.freeze(shortcuts),
    });
  } catch {
    return DEFAULT_HOTBAR_PREFERENCES;
  }
}

export function writeHotbarPreferences(storage: PreferenceStorage, preferences: HotbarPreferences): void {
  const valid = preferences.toolIds.filter((id) => validToolIds.has(id));
  const normalized = valid.length === 0 ? DEFAULT_HOTBAR_PREFERENCES : { ...preferences, toolIds: [...new Set(valid)] };
  storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
}
