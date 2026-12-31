import { useSyncExternalStore } from "react";
import { createTheme } from "@stgai/nova-ui";

// OrderPe brand, "peacock": one deep peacock blue, kept clear of the ok-green status tone
// and of WhatsApp green. Everything else is Nova's default. Light: ~7:1 on white both ways.
export const orderpeTheme = createTheme({
  name: "orderpe",
  light: {
    brand: "#0B5F73", primary: "#0B5F73", ring: "#0B5F73", "nav-active-bar": "#0B5F73",
    "sidebar-primary": "#0B5F73", "sidebar-ring": "#0B5F73",
    "chip-bg": "#E3F1F4", "chip-text": "#0B5F73", "chip-border": "rgba(11,95,115,.22)",
    "nav-hover": "#EFF7F9", "nav-active-bg": "rgba(11,95,115,.08)", "sidebar-accent": "#EFF7F9",
    accent: "rgba(11,95,115,.07)",
    "gradient-action": "linear-gradient(to right,#0B5F73,#1690A8)",
    "avatar-from": "#0B5F73", "avatar-to": "#1690A8", "logo-1": "#0B5F73", "logo-2": "#1690A8", "logo-3": "#3FB8C9",
  },
  // Every light override needs a dark value, or the light one leaks into dark mode.
  dark: {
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
