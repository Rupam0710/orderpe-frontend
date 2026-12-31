/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const backend = "http://localhost:8100";

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "OrderPe",
        short_name: "OrderPe",
        description: "WhatsApp orders and UPI payments for your shop",
        theme_color: "#0B5F73",
        background_color: "#F1F5F9",
        display: "standalone",
        start_url: "/",
        // shortcut: SVG-only icon; add 192/512 PNGs if an install audit or iOS needs them.
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
      },
      workbox: {
        // App shell only (Q11). Never serve the SPA for server routes on the shared origin.
        navigateFallbackDenylist: [/^\/api\//, /^\/pay\//, /^\/media\//],
        runtimeCaching: [],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { "/api": backend, "/pay": backend, "/media": backend },
  },
  test: { environment: "node" },
});
