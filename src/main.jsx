import "./devChromeStub.js";
import "./fonts.css";
import "./index.css";

import React from "react";

import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";

import App from "./App.jsx";
import store from "./store/reducers/index.js";
import { mirrorThemePreference } from "./utils/themePreference.js";

if (
  localStorage.theme === "dark" ||
  (!("theme" in localStorage) &&
    window.matchMedia("(prefers-color-scheme: dark)").matches)
) {
  document.documentElement.classList.add("dark");
} else {
  document.documentElement.classList.remove("dark");
}

// Also covers people who chose a theme before it was mirrored: the next time
// the popup opens, the reminder cards pick it up.
mirrorThemePreference();

// The background worker loads the side panel as index.html?view=sidepanel.
// This class scopes the side-panel-only layout rules in index.css so the
// popup renders with the untouched original styles.
if (new URLSearchParams(window.location.search).get("view") === "sidepanel") {
  document.documentElement.classList.add("sidepanel");
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <App />
  </Provider>
);
