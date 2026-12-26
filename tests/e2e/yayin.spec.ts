import { cpSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { cevrimdisiHazir } from './yardim';

// docs/ klasörünün kendisi: yayınlanacak site açılıyor mu, internetsiz de açılıyor mu?
for (const ad of ['yks-takip', 'Yks-takip']) {
  test(`yayın klasörü /${ad}/ adresinde ve internetsiz açılır`, async ({ page }) => {
    cpSync('docs', `.e2e-site/yayin/${ad}`, { recursive: true });
    const eksik: string[] = [];
    page.on('response', (y) => {
      if (y.status() >= 400) eksik.push(y.url());
    });
    await page.goto(`/yayin/${ad}/`);
    await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();
    await cevrimdisiHazir(page);
    await page.context().setOffline(true);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeVisible();
    expect(eksik).toEqual([]);

    const manifest = await page.evaluate(async () => {
      const bag = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!;
      return (await fetch(bag.href)).json();
    });
    expect(manifest).toMatchObject({ display: 'standalone', start_url: './', scope: './' });
  });
}
