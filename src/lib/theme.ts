export const THEMES = [
  { id: "ios-blue", label: "iOS Blue", color: "#007AFF" },
  { id: "graphite-gray", label: "Graphite Gray", color: "#4A4A4A" },
  { id: "midnight-black", label: "Midnight Black", color: "#1C1C1E" },
  { id: "silver-white", label: "Silver White", color: "#C8C8C8" },
  { id: "emerald-green", label: "Emerald Green", color: "#34C759" },
  { id: "crimson-red", label: "Crimson Red", color: "#FF3B30" },
  { id: "titanium", label: "Titanium", color: "#C5A028" },
  { id: "ocean-blue", label: "Ocean Blue", color: "#32ADE6" },
  { id: "royal-purple", label: "Royal Purple", color: "#8B5CF6" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

const STORAGE_KEY = "alp:theme";

export function applyTheme(theme: string, dark: boolean) {
  const html = document.documentElement;
  THEMES.forEach((t) => html.classList.remove(`theme-${t.id}`));
  html.classList.add(`theme-${theme}`);
  if (dark) html.classList.add("dark");
  else html.classList.remove("dark");

  const match = THEMES.find((t) => t.id === theme);
  const color = match?.color ?? "#0A84FF";
  setMetaThemeColor(color);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, dark }));
  } catch {}
}

export function loadStoredTheme(): { theme: string; dark: boolean } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.theme === "string") {
      return { theme: parsed.theme, dark: !!parsed.dark };
    }
  } catch {}
  return null;
}

function setMetaThemeColor(color: string) {
  let tag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!tag) {
    tag = document.createElement("meta");
    tag.name = "theme-color";
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", color);

  let statusTag = document.querySelector<HTMLMetaElement>(
    'meta[name="apple-mobile-web-app-status-bar-style"]'
  );
  if (!statusTag) {
    statusTag = document.createElement("meta");
    statusTag.name = "apple-mobile-web-app-status-bar-style";
    document.head.appendChild(statusTag);
  }
  statusTag.setAttribute("content", "black-translucent");
}
