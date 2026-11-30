import React from "react";
import { createRoot } from "react-dom/client";
import { startI18n } from "./i18n.js";
import { DICT, RULES } from "./lang.js";
import App from "./App.tsx";
import "./design-tokens.css";
import "./index.css";

startI18n(DICT, RULES);

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
