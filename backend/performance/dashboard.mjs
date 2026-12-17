import { chromium } from '../../frontend/node_modules/@playwright/test/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const out = path.resolve(process.argv[2]);
const html = file => pathToFileURL(path.join(out, 'html', file)).href;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
try {
  const page = await browser.newPage({ viewport: { width: 1560, height: 990 } });
  await page.goto(html('index.html'));
  await page.getByText('05 Confirmar', { exact: true }).first().waitFor();
  await page.screenshot({ path: path.join(out, 'jmeter.png'), fullPage: true });
  await page.goto(html('content/pages/OverTime.html'));
  await page.locator('#flotResponseTimesOverTime canvas').first().waitFor();
  await page.locator('#activeThreadsOverTime .click-title').click();
  await page.locator('#flotActiveThreadsOverTime canvas').first().waitFor();
  await page.waitForTimeout(800);
  for (const [id, name] of [['responseTimesOverTime','tiempos'], ['activeThreadsOverTime','usuarios']]) {
    await page.locator('#'+id).screenshot({ path: path.join(out, name+'.png') });
  }
} finally {
  await browser.close();
}
