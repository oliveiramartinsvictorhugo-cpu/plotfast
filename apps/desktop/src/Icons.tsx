import type { ReactNode } from "react";

export type IconName = "home" | "table" | "chart" | "analysis" | "panel" | "pointer" | "text" | "arrow" | "line" | "rectangle" | "break" | "more" | "folder" | "plus" | "sort" | "pin" | "eye" | "trash" | "up" | "down" | "sigma";

const paths: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></>,
  table: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></>,
  chart: <><path d="M3 3v18h18"/><path d="m6 16 5-5 4 3 5-7"/></>,
  analysis: <><path d="M4 18h4l3-12 3 12h6"/><path d="M4 6h4M16 6h4"/></>,
  panel: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></>,
  pointer: <path d="m4 3 7 18 2-8 8-2z"/>,
  text: <><path d="M4 6V4h16v2M12 4v16M8 20h8"/></>,
  arrow: <><path d="M4 20 20 4M12 4h8v8"/></>,
  line: <path d="M4 20 20 4"/>,
  rectangle: <rect x="3" y="5" width="18" height="14" rx="1"/>,
  break: <><path d="M3 7h7l4 10h7M3 17h7l4-10h7"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>,
  plus: <><path d="M12 4v16M4 12h16"/></>,
  sort: <><path d="M4 7h12M4 12h8M4 17h4M19 4v16m-3-3 3 3 3-3"/></>,
  pin: <><path d="m9 3 6 6M5 19l6-6M9 7l8 8M3 21l5-5"/></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,
  trash: <><path d="M4 7h16M10 4h4M6 7l1 14h10l1-14M10 11v6M14 11v6"/></>,
  up: <><path d="m6 14 6-6 6 6M12 8v12"/></>,
  down: <><path d="m6 10 6 6 6-6M12 4v12"/></>,
  sigma: <><path d="M18 4H6l7 8-7 8h12"/></>,
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }): React.JSX.Element {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
