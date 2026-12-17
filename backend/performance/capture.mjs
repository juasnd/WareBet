import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';
import { chromium } from '../../frontend/node_modules/@playwright/test/index.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function capture(url, key, out) {
  process.env.VITE_API_URL = url;
  const root = fileURLToPath(new URL('../../frontend/', import.meta.url));
  const vite = await createServer({ root, envDir: false, server: {
    host: '127.0.0.1', port: 5182, strictPort: true, proxy: {
      '/api': { target: url }, '/socket.io': { target: url, ws: true }
    } } });
  let browser;
  try {
    await vite.listen();
    browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:5182/login');
    await page.fill('input[name=correo]', 'vu1@example.invalid');
    await page.fill('input[name=clave]', key);
    await page.click('button[type=submit]');
    await page.waitForURL('http://127.0.0.1:5182/');
    await page.goto('http://127.0.0.1:5182/eventos');
    const pick = page.getByRole('button', { name: /Deportivo 1 contra Atlético 100/ }).first();
    await pick.click();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, 'warebet.png'), animations: 'disabled' });
  } finally {
    await browser?.close();
    await vite.close();
  }
}
