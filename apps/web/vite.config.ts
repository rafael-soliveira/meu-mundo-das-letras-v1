import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt": a nova versão só é aplicada quando o app decide (no mapa, nunca no meio de
      // uma atividade da criança). Ver src/app/atualizacao.ts.
      registerType: "prompt",
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "Meu Mundo das Letras",
        short_name: "Mundo das Letras",
        description: "Aprender a ler é uma aventura mágica!",
        lang: "pt-BR",
        start_url: "/",
        scope: "/",
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
        orientation: "any",
        background_color: "#fff7d6",
        theme_color: "#7c3aed",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // O app inteiro (código, imagens e áudios) é pré-armazenado para funcionar offline.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,mp3,json,webmanifest,woff2}"],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        clientsClaim: true, // a primeira visita já fica sob controle do service worker (offline sem recarregar)
        skipWaiting: false, // atualizações esperam o app permitir
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/speech\//, /^\/ca\.crt$/],
      },
    }),
  ],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
  },
});
