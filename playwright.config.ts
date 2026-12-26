import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    viewport: { width: 390, height: 844 },
  },
  projects: [
    { name: 'uygulama', testIgnore: /eski-kural/ },
    { name: 'eski-kural', testMatch: /eski-kural/, dependencies: ['uygulama'] },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --outDir .e2e-site --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/yks-takip/index.html',
    reuseExistingServer: true,
  },
});
