import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { applyTheme, loadStoredTheme } from "./lib/theme";

const stored = loadStoredTheme();
if (stored) applyTheme(stored.theme, stored.dark);
else applyTheme("midnight-black", true);

createRoot(document.getElementById("root")!).render(<App />);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl, { scope: import.meta.env.BASE_URL })
      .catch(() => {
        // ignore
      });
  });
}
