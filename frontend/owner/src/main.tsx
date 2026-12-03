import React from "react";
import { createRoot } from "react-dom/client";
import { startI18n } from "./i18n.js";
import { DICT, RULES } from "./lang.js";
import App from "./App.tsx";
import "./design-tokens.css";
import "./index.css";

startI18n(DICT, RULES);

// Mode demo (npm run build:demo / dev:demo): data simulasi di browser, tanpa backend.
// Dimuat dinamis supaya build biasa tidak membawa modul mock.
async function boot() {
  if ((import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === "demo") (await import("./demo/mockApi.ts")).installDemoApi();
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
void boot();
