import { useSyncExternalStore } from "react";
import { createTheme } from "@stgai/nova-ui";

// OrderPe brand, "peacock": one deep peacock blue, kept clear of the ok-green status tone
// and of WhatsApp green. Light: ~7:1 on white both ways.
// Surfaces, "handloom" (owner request, 31 Dec 2026): warm cream page, ivory cards and a sand sidebar with peacock
// text instead of Nova's white and slate; espresso surfaces in dark mode. Body text keeps ≥4.5:1 on every surface.
const WARM_LIGHT = {
  bg: "#FBF5EA", background: "#FBF5EA", panel: "#FFFCF6", card: "#FFFCF6", popover: "#FFFCF6",
  text: "#5B4636", foreground: "#5B4636", "card-foreground": "#5B4636", "popover-foreground": "#5B4636",
  heading: "#2A1C12", "secondary-foreground": "#2A1C12", "accent-foreground": "#2A1C12",
  "muted-foreground": "#735C4B", "section-label": "#735C4B",
  border: "#EADCC5", input: "#E0CDAE", th: "#F6ECDB", secondary: "#F1E5D1", muted: "#F6EEDF",
  "skel-base": "#EFE3CF", "skel-hi": "#FBF5EA",
  sidebar: "#F3E6D0", "sidebar-foreground": "#0B4A59", "sidebar-accent-foreground": "#083A46", "sidebar-border": "#E4D0AF",
  "nav-active-text": "#083A46",
  "hero-grad": "linear-gradient(150deg,#08303B 0%,#0B5F73 55%,#13788D 100%)",
  "hero-bloom-cool": "rgba(63,184,201,.40)", "hero-bloom-warm": "rgba(230,140,90,.45)",
} as const;
const WARM_DARK = {
  bg: "#17120E", background: "#17120E", panel: "#211A15", card: "#211A15", popover: "#211A15",
  text: "#D3C5B6", foreground: "#D3C5B6", "card-foreground": "#D3C5B6", "popover-foreground": "#D3C5B6",
  heading: "#F7EFE5", "secondary-foreground": "#F7EFE5", "accent-foreground": "#F7EFE5",
  "muted-foreground": "#AC9C8C", "section-label": "#AC9C8C",
  border: "#3A2F27", input: "#46392F", th: "#2A221C", secondary: "#2E251F", muted: "#241D18",
  "skel-base": "#2E251F", "skel-hi": "#3A2F27",
  sidebar: "#0F2429", "sidebar-foreground": "#A5E0EA", "sidebar-accent-foreground": "#E7F6F8", "sidebar-border": "#1E3A41",
  "nav-active-text": "#E7F6F8",
  "hero-grad": "linear-gradient(150deg,#06262F 0%,#0B5263 55%,#11697B 100%)",
  "hero-bloom-cool": "rgba(63,184,201,.30)", "hero-bloom-warm": "rgba(230,140,90,.30)",
} as const;

export const orderpeTheme = createTheme({
  name: "orderpe",
  light: {
    ...WARM_LIGHT,
    brand: "#0B5F73", primary: "#0B5F73", ring: "#0B5F73", "nav-active-bar": "#0B5F73",
    "sidebar-primary": "#0B5F73", "sidebar-ring": "#0B5F73",
    "chip-bg": "#E3F1F4", "chip-text": "#0B5F73", "chip-border": "rgba(11,95,115,.22)",
    "nav-hover": "rgba(11,95,115,.07)", "nav-active-bg": "rgba(11,95,115,.12)", "sidebar-accent": "rgba(11,95,115,.12)",
    accent: "rgba(11,95,115,.07)",
    "gradient-action": "linear-gradient(to right,#0B5F73,#1690A8)",
    "avatar-from": "#0B5F73", "avatar-to": "#1690A8", "logo-1": "#0B5F73", "logo-2": "#1690A8", "logo-3": "#3FB8C9",
  },
  // Every light override needs a dark value, or the light one leaks into dark mode.
  dark: {
    ...WARM_DARK,
    brand: "#67C6D6", primary: "#67C6D6", ring: "#67C6D6", "nav-active-bar": "#67C6D6",
    "sidebar-primary": "#67C6D6", "sidebar-ring": "#67C6D6",
    "chip-bg": "rgba(103,198,214,.12)", "chip-text": "#A5E0EA", "chip-border": "rgba(103,198,214,.3)",
    "nav-hover": "rgba(103,198,214,.08)", "nav-active-bg": "rgba(103,198,214,.16)", "sidebar-accent": "rgba(103,198,214,.16)",
    accent: "rgba(103,198,214,.10)",
    "gradient-action": "linear-gradient(to right,#3FA9BD,#67C6D6)",
    "avatar-from": "#1690A8", "avatar-to": "#67C6D6", "logo-1": "#0B5F73", "logo-2": "#1690A8", "logo-3": "#3FB8C9",
  },
});

// Light / dark / system preference, shared by Settings and the More sheet.
export type ThemePref = "light" | "dark" | "system";
const KEY = "orderpe.theme";
const listeners = new Set<() => void>();
const media = window.matchMedia("(prefers-color-scheme: dark)");
media.addEventListener("change", () => listeners.forEach((l) => l()));

const getPref = () => (localStorage.getItem(KEY) as ThemePref | null) ?? "system";
export function setThemePref(p: ThemePref) {
  localStorage.setItem(KEY, p);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));

export const useThemePref = () => useSyncExternalStore(subscribe, getPref);
export function useIsDark() {
  const pref = useThemePref();
  const systemDark = useSyncExternalStore(subscribe, () => media.matches);
  return pref === "dark" || (pref === "system" && systemDark);
}
