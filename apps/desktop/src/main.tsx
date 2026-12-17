import React from "react";
import ReactDOM from "react-dom/client";
import { createThemeController } from "@plotfast/ui";
import { App } from "./App.tsx";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@plotfast/ui/theme.css";
import "dockview-react/dist/styles/dockview.css";
import "@glideapps/glide-data-grid/dist/index.css";
import "./styles.css";

createThemeController(
  document.documentElement,
  window.localStorage,
  window.matchMedia("(prefers-color-scheme: dark)"),
);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
