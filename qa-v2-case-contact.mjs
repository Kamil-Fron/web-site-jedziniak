import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-contact-'));
const password = 'QaContactPassword_' + randomUUID();

const server = spawn(process.execPath, [path.join(root, 'stage-local.mjs')], {
  cwd: root,
  env: {
    ...process.env,
    VIKI_LOCAL_DATA_DIR: dataDir,
    VIKI_LOCAL_PASSWORD: password,
    VIKI_SHOW_LOCAL_PASSWORD: '0',
    VIKI_PORT: '0'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});

const base = await new Promise((resolve, reject) => {
  let out = '', err = '';
  const timer = setTimeout(() => reject(new Error('stage-local timeout: ' + out + err)), 15000);
  server.stdout.on('data', chunk => {
    out += chunk.toString();
    const match = out.match(/READY (http:\/\/127\.0\.0\.1:\d+)/);
    if (match) { clearTimeout(timer); resolve(match[1]); }
  });
  server.stderr.on('data', chunk => { err += chunk.toString(); });
  server.on('exit', code => { clearTimeout(timer); reject(new Error('stage-local exited ' + code + ': ' + err)); });
});

// Seed 4 synthetic inquiries directly in status "Do kontaktu" covering all 4 contact combinations:
// 1) both phone + email, 2) phone only, 3) email only, 4) neither.
const cases = {
  both: { id: randomUUID(), name: 'Test Oba Kontakty', phone: '+48 500 100 201', email: 'oba@example.invalid' },
  phoneOnly: { id: randomUUID(), name: 'Test Tylko Telefon', phone: '+48 500 100 202', email: '' },
  emailOnly: { id: randomUUID(), name: 'Test Tylko Email', phone: '', email: 'tylko@example.invalid' },
  none: { id: randomUUID(), name: 'Test Brak Kontaktu', phone: '', email: '' }
};
const db = new DatabaseSync(path.join(dataDir, 'test.sqlite'));
const now = Date.now();
for (const [idx, c] of Object.values(cases).entries()) {
  db.prepare("INSERT INTO lead_v2(id,created_at,name,email,town,category,message,notify_status) VALUES(?,?,?,?,?,'kuchnia',?,'not_configured')")
    .run(c.id, now - idx * 1000, c.name, c.email, 'Dębica', 'Syntetyczne zapytanie testowe dla statusu Do kontaktu.');
  db.prepare("INSERT INTO lead_context(lead_id,phone,preference,requested,inspirations) VALUES(?,?,?,'','[]')")
    .run(c.id, c.phone, c.phone ? 'phone' : 'email');
  db.prepare("INSERT INTO lead_work(lead_id,revision,status,notes,reminder,meeting,archived,history) VALUES(?,1,'Do kontaktu','','','{}',0,?)")
    .run(c.id, JSON.stringify([{ status: 'Do kontaktu', time: now - idx * 1000, reason: 'opened' }]));
}
db.close();

const browser = await chromium.launch({ channel: process.env.VIKI_CHROMIUM === '1' ? undefined : 'chrome' });

try {
  const ctx = await browser.newContext({ baseURL: base, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);

  await page.goto('/login');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', password);
  await Promise.all([
    page.waitForURL('**/admin/dashboard.html**'),
    page.click('button[type=submit]')
  ]);

  const readStatus = async id => {
    const [lead] = await (await ctx.request.get('/api/admin/inquiries-v2?lead=' + id)).json();
    return lead.status;
  };

  for (const [width, height, label] of [[1366, 768, 'desktop'], [390, 844, 'mobile-390'], [320, 680, 'mobile-320']]) {
    await page.setViewportSize({ width, height });
    await page.goto('/admin/dashboard.html#zgloszenia');

    const openCard = async c => {
      const row = page.locator(`#inbox article[data-lead="${c.id}"]`);
      await row.getByRole('button', { name: /Otwórz sprawę/ }).click();
      const drawer = page.getByRole('dialog', { name: 'Karta klienta' });
      await drawer.locator('.case-next').waitFor({ state: 'visible' });
      return drawer;
    };
    const closeCard = async drawer => {
      await drawer.getByRole('button', { name: 'Zamknij ×' }).click();
      await drawer.waitFor({ state: 'detached' });
    };

    // 1. Both phone + email: phone is primary, email also available, note is separate
    {
      const drawer = await openCard(cases.both);
      const next = drawer.locator('.case-next');
      await next.getByRole('heading', { name: 'Skontaktuj się' }).waitFor();
      assert.ok(await next.getByText('+48 500 100 201').isVisible(), `Phone must be visible (${label})`);
      const call = next.locator('a.case-contact-primary');
      assert.equal(await call.textContent(), 'Zadzwoń');
      assert.equal(await call.getAttribute('href'), 'tel:+48500100201');
      assert.ok(await next.getByText('oba@example.invalid').isVisible(), `Email must also be visible (${label})`);
      const emailBtn = next.getByRole('button', { name: 'Napisz e-mail' });
      assert.ok(await emailBtn.isVisible());
      assert.ok(await next.getByRole('button', { name: 'Zapisz notatkę z rozmowy' }).isVisible());
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `No overflow both (${label})`);

      // Clicking tel: (preventing OS launch in browser test) must NOT open note and must NOT change status
      await call.evaluate(el => el.addEventListener('click', e => e.preventDefault(), { once: true }));
      await call.click();
      assert.equal(await drawer.locator('.case-page:visible').count(), 0, 'Clicking Zadzwoń must not open note');
      assert.equal(await readStatus(cases.both.id), 'Do kontaktu', 'Clicking Zadzwoń must not change status');

      // Clicking "Napisz e-mail" opens message view without changing status or opening conversation note
      await emailBtn.click();
      await drawer.locator('.case-page').waitFor({ state: 'visible' });
      assert.equal(await drawer.locator('.case-page h2').textContent() !== 'Rozmowa', true, 'Napisz e-mail must not open Rozmowa note');
      assert.equal(await readStatus(cases.both.id), 'Do kontaktu');
      await drawer.getByRole('button', { name: '← Wstecz' }).click();
      await closeCard(drawer);
    }

    // 2. Phone only: phone + Zadzwoń primary, no Napisz e-mail, separate note button
    {
      const drawer = await openCard(cases.phoneOnly);
      const next = drawer.locator('.case-next');
      assert.ok(await next.getByText('+48 500 100 202').isVisible());
      assert.equal(await next.locator('a.case-contact-primary').getAttribute('href'), 'tel:+48500100202');
      assert.equal(await next.getByRole('button', { name: 'Napisz e-mail' }).count(), 0);
      assert.ok(await next.getByRole('button', { name: 'Zapisz notatkę z rozmowy' }).isVisible());
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `No overflow phoneOnly (${label})`);
      await closeCard(drawer);
    }

    // 3. Email only: email + Napisz e-mail primary, no Zadzwoń, separate note button
    {
      const drawer = await openCard(cases.emailOnly);
      const next = drawer.locator('.case-next');
      assert.ok(await next.getByText('tylko@example.invalid').isVisible());
      assert.equal(await next.locator('a[href^="tel:"]').count(), 0);
      const emailPrimary = next.locator('button.case-contact-primary');
      assert.equal(await emailPrimary.textContent(), 'Napisz e-mail');
      assert.ok(await next.getByRole('button', { name: 'Zapisz notatkę z rozmowy' }).isVisible());
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `No overflow emailOnly (${label})`);

      // Clicking "Zapisz notatkę z rozmowy" opens Rozmowa note drawer on demand
      await next.getByRole('button', { name: 'Zapisz notatkę z rozmowy' }).click();
      await drawer.getByRole('heading', { name: 'Rozmowa' }).waitFor();
      assert.equal(await readStatus(cases.emailOnly.id), 'Do kontaktu');
      await drawer.getByRole('button', { name: '← Wstecz' }).click();
      await closeCard(drawer);
    }

    // 4. Neither phone nor email: short clear message, no tel/email CTA, separate note button
    {
      const drawer = await openCard(cases.none);
      const next = drawer.locator('.case-next');
      await next.locator('.case-contact-missing').waitFor({ state: 'visible' });
      assert.equal(await next.locator('a[href^="tel:"]').count(), 0);
      assert.equal(await next.getByRole('button', { name: 'Napisz e-mail' }).count(), 0);
      assert.ok(await next.getByRole('button', { name: 'Zapisz notatkę z rozmowy' }).isVisible());
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `No overflow none (${label})`);
      await closeCard(drawer);
    }
  }

  console.log('OK qa-v2-case-contact (4 combinations x 320/390/1366 px, no auto-note, no auto-status)');
  await ctx.close();
} finally {
  await browser.close();
  server.kill();
  await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
}
