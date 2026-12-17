import type { ReactNode } from "react";

export type IconName = "home" | "table" | "chart" | "analysis" | "panel" | "pointer" | "text" | "arrow" | "line" | "rectangle" | "break" | "more" | "folder";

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
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }): React.JSX.Element {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
