import { defineConfig, devices } from "@playwright/test";

// O HTTPS local usa uma CA própria, instalada como confiável pelo entrypoint.sh
// (igual ao tablet). Não ignoramos erros de certificado: a cadeia é validada.
const baseURL = process.env.BASE_URL ?? "https://localhost";

// Os testes de VOZ precisam de um microfone: o Chromium oferece um falso que "fala" um arquivo WAV
// (a letra "bê" gravada pelo TTS). Só o projeto `voz-celular` o usa; os demais ignoram esses testes.
const SO_VOZ = /voz\.spec\.ts/;

export default defineConfig({
  testDir: "./specs",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  // reducedMotion: animações desligadas => elementos parados e cliques estáveis nos testes
  // (o app respeita essa preferência; há um teste separado com movimento ligado).
  use: { baseURL, serviceWorkers: "allow", reducedMotion: "reduce" },
  projects: [
    { name: "celular-360x740", testIgnore: SO_VOZ, use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } } },
    { name: "tablet-800x1280", testIgnore: SO_VOZ, use: { ...devices["Galaxy Tab S4"], viewport: { width: 800, height: 1280 } } },
    { name: "tablet-paisagem-1280x800", testIgnore: SO_VOZ, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, hasTouch: true } },
    {
      name: "voz-celular",
      testMatch: SO_VOZ,
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 740 },
        permissions: ["microphone"],
        launchOptions: {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            "--use-file-for-fake-audio-capture=/e2e/fixtures/letra-b.wav",
          ],
        },
      },
    },
  ],
});
