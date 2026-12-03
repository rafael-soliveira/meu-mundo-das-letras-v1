import { defineConfig, devices } from "@playwright/test";

// O HTTPS local usa uma CA própria, instalada como confiável pelo entrypoint.sh
// (igual ao tablet). Não ignoramos erros de certificado: a cadeia é validada.
const baseURL = process.env.BASE_URL ?? "https://localhost";

export default defineConfig({
  testDir: "./specs",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  // reducedMotion: animações desligadas => elementos parados e cliques estáveis nos testes
  // (o app respeita essa preferência; há um teste separado com movimento ligado).
  use: { baseURL, serviceWorkers: "allow", reducedMotion: "reduce" },
  projects: [
    { name: "celular-360x740", use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } } },
    { name: "tablet-800x1280", use: { ...devices["Galaxy Tab S4"], viewport: { width: 800, height: 1280 } } },
    { name: "tablet-paisagem-1280x800", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, hasTouch: true } },
  ],
});
