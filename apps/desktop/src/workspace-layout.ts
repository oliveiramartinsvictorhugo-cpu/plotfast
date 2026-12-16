import type { SerializedDockview } from "dockview-react";
import type { StorageLike } from "@plotfast/ui";

export const WORKSPACE_LAYOUT_STORAGE_KEY = "plotfast.desktop.workspace-layout.v1";
export const WORKSPACE_LAYOUT_VERSION = 1;

export const WORKSPACE_PANEL_IDS = ["home", "table", "figure", "analysis", "inspector"] as const;
export type WorkspacePanelId = typeof WORKSPACE_PANEL_IDS[number];

interface StoredWorkspaceLayout {
  version: typeof WORKSPACE_LAYOUT_VERSION;
  layout: SerializedDockview;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseWorkspaceLayout(
  serialized: string | null,
  knownPanelIds: readonly string[] = WORKSPACE_PANEL_IDS,
): SerializedDockview | null {
  if (serialized === null) return null;
  try {
    const value: unknown = JSON.parse(serialized);
    if (!isRecord(value) || value.version !== WORKSPACE_LAYOUT_VERSION || !isRecord(value.layout)) return null;
    const layout = value.layout;
    if (!isRecord(layout.grid) || !isRecord(layout.panels)) return null;
    const panelIds = Object.keys(layout.panels);
    if (panelIds.length === 0 || panelIds.some((id) => !knownPanelIds.includes(id))) return null;
    return layout as unknown as SerializedDockview;
  } catch {
    return null;
  }
}

export function serializeWorkspaceLayout(layout: SerializedDockview): string {
  const stored: StoredWorkspaceLayout = { version: WORKSPACE_LAYOUT_VERSION, layout };
  return JSON.stringify(stored);
}

export function loadWorkspaceLayout(
  storage: StorageLike,
  knownPanelIds: readonly string[] = WORKSPACE_PANEL_IDS,
): SerializedDockview | null {
  try {
    return parseWorkspaceLayout(storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY), knownPanelIds);
  } catch {
    return null;
  }
}

export function saveWorkspaceLayout(storage: StorageLike, layout: SerializedDockview): boolean {
  try {
    storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, serializeWorkspaceLayout(layout));
    return true;
  } catch {
    return false;
  }
}
