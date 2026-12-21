import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-attach-'));
const password = 'QaAttachPassword_' + randomUUID();

// Two distinct synthetic 2x2 PNG images (no real client photos).
const PNG_A = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR4nGP4z8DAwMDAxAAABQAB/4S7+AAAAABJRU5ErkJggg==',
  'base64'
);
const PNG_B = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGNgYPjPwMDAAQAD/wH/l8J09AAAAABJRU5ErkJggg==',
  'base64'
);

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

const browser = await chromium.launch({ channel: process.env.VIKI_CHROMIUM === '1' ? undefined : 'chrome' });

try {
  const adminCtx = await browser.newContext({ baseURL: base, serviceWorkers: 'block', acceptDownloads: true });
  const guestCtx = await browser.newContext({ baseURL: base, serviceWorkers: 'block' });

  // 1. Admin login + seed one public realization so inquiry also has a saved inspiration
  const adminPage = await adminCtx.newPage();
  adminPage.setDefaultTimeout(10000);
  await adminPage.goto('/login');
  await adminPage.fill('input[name=username]', 'admin');
  await adminPage.fill('input[name=password]', password);
  await Promise.all([
    adminPage.waitForURL('**/admin/dashboard.html**'),
    adminPage.click('button[type=submit]')
  ]);

  const inspirationId = await adminPage.evaluate(async b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const fd = new FormData();
    fd.set('category', 'kuchnia');
    fd.set('destination', 'new');
    fd.set('title', 'Syntetyczna inspiracja QA');
    fd.append('images', new Blob([bytes], { type: 'image/png' }), 'insp.png');
    const up = await fetch('/api/upload', { method: 'POST', body: fd });
    if (!up.ok) throw new Error('upload failed ' + up.status);
    const [photo] = await up.json();
    const gallery = await (await fetch('/api/gallery?mode=full')).json();
    const proj = gallery.find(x => x.id === photo.id)?.project;
    const save = await fetch('/api/admin/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: proj.id,
        revision: proj.revision || 1,
        title: 'Syntetyczna inspiracja QA',
        category: 'kuchnia',
        published: true,
        ids: [photo.id]
      })
    });
    if (!save.ok) throw new Error('project save failed ' + save.status);
    return photo.id;
  }, PNG_A.toString('base64'));

  // 2. Guest submits synthetic inquiry with 2 PNG attachments + 1 saved inspiration
  const form = new FormData();
  form.set('name', 'Syntetyczny Klient');
  form.set('email', 'klient@example.invalid');
  form.set('phone', '+48 500 100 200');
  form.set('category', 'kuchnia');
  form.set('town', 'Dębica');
  form.set('message', 'Syntetyczne zapytanie z dwoma zdjęciami załączonymi przez klienta.');
  form.set('kind', 'project');
  form.set('requestId', randomUUID());
  form.set('inspirations', JSON.stringify([{ id: inspirationId, whole: true, like: 'Fronty', requestNote: 'Notatka inspiracji' }]));
  form.append('photos', new Blob([PNG_A], { type: 'image/png' }), 'rzut-1.png');
  form.append('photos', new Blob([PNG_B], { type: 'image/png' }), 'rzut-2.png');

  const submitRes = await fetch(base + '/api/v2/inquiry', {
    method: 'POST',
    headers: { Origin: base },
    body: form
  });
  assert.equal(submitRes.status, 201, 'Inquiry creation must return 201');

  const leads = await (await adminCtx.request.get('/api/admin/inquiries-v2')).json();
  const lead = leads.find(x => x.name === 'Syntetyczny Klient');
  assert.ok(lead, 'Synthetic lead must exist');
  assert.equal(lead.files.length, 2, 'Lead must have 2 client attachments');
  assert.equal(lead.inspirations.length, 1, 'Lead must have 1 saved inspiration');

  const fileUrl1 = `/api/admin/inquiries-v2/${lead.id}/${lead.files[0]}`;
  const fileUrl2 = `/api/admin/inquiries-v2/${lead.id}/${lead.files[1]}`;

  // 3. Security checks: guest receives 401 for both preview-style and download-style requests
  for (const url of [fileUrl1, fileUrl2, fileUrl1 + '?download=1']) {
    const guestPreview = await guestCtx.request.get(url, { headers: { Accept: 'image/png,image/*;q=0.8' } });
    assert.equal(guestPreview.status(), 401, 'Guest preview request must be denied with 401: ' + url);
    const guestDownload = await guestCtx.request.get(url, { headers: { Accept: 'text/html,*/*;q=0.8' } });
    assert.equal(guestDownload.status(), 401, 'Guest download request must be denied with 401: ' + url);
  }

  // Admin headers check: allowed image MIME, private/no-store, nosniff, attachment disposition
  const adminFileRes = await adminCtx.request.get(fileUrl1);
  assert.equal(adminFileRes.status(), 200);
  assert.equal(adminFileRes.headers()['content-type'], 'image/png');
  assert.match(adminFileRes.headers()['cache-control'] || '', /private.*no-store/);
  assert.equal(adminFileRes.headers()['x-content-type-options'], 'nosniff');
  assert.match(adminFileRes.headers()['content-disposition'] || '', /^attachment; filename="zdjecie\.png"$/);

  // 4. Test UI across Desktop (1366), Mobile (390), Small Mobile (320)
  for (const [width, height, label] of [[1366, 768, 'desktop'], [390, 844, 'mobile-390'], [320, 680, 'mobile-320']]) {
    await adminPage.setViewportSize({ width, height });
    await adminPage.goto('/admin/dashboard.html#zgloszenia');
    const row = adminPage.locator(`#inbox article[data-lead="${lead.id}"]`);
    await row.getByRole('button', { name: /Otwórz sprawę/ }).click();
    const drawer = adminPage.getByRole('dialog', { name: 'Karta klienta' });
    await drawer.getByRole('button', { name: 'Zapytanie i materiały' }).click();

    // Inspirations stay separate from client attachments
    await drawer.getByRole('heading', { name: 'Dołączone inspiracje' }).waitFor();
    const attachSection = drawer.locator('.case-attachments-section');
    await attachSection.getByRole('heading', { name: 'Zdjęcia od klienta' }).waitFor();
    assert.equal(await attachSection.locator('.case-inspiration').count(), 0, 'Inspirations must not appear inside Zdjęcia od klienta');

    // Both thumbnails load and are visible
    const thumbs = attachSection.locator('button.case-attachment-thumb');
    assert.equal(await thumbs.count(), 2, 'Should show 2 attachment thumbnails');
    await adminPage.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('.case-attachment-thumb img')];
      return imgs.length === 2 && imgs.every(img => !img.hidden && img.complete && img.naturalWidth > 0);
    });

    // No horizontal overflow in materials view
    const drawerOverflow = await adminPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(drawerOverflow <= 0, `No horizontal overflow in materials view (${label}): ${drawerOverflow}px`);

    // Click/tap thumbnail 1 -> opens large preview modal WITHOUT triggering any download
    let downloadCount = 0;
    const onDownload = () => { downloadCount++; };
    adminPage.on('download', onDownload);

    await thumbs.nth(0).click();
    const modal = adminPage.getByRole('dialog', { name: 'Podgląd zdjęcia od klienta' });
    await modal.waitFor({ state: 'visible' });
    await adminPage.waitForFunction(() => {
      const img = document.querySelector('.case-photo-modal .case-photo-img');
      return img && !img.hidden && img.complete && img.naturalWidth > 0;
    });
    assert.equal(downloadCount, 0, `Opening preview must not trigger download (${label})`);
    assert.equal(await modal.locator('.case-photo-counter').textContent(), 'Zdjęcie 1 z 2');

    // No horizontal overflow while preview modal is open
    const modalOverflow = await adminPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(modalOverflow <= 0, `No horizontal overflow in photo modal (${label}): ${modalOverflow}px`);

    // Multi-photo switching: Next button -> photo 2, ArrowLeft -> photo 1, ArrowRight -> photo 2
    await modal.getByRole('button', { name: 'Następne zdjęcie' }).click();
    await modal.locator('.case-photo-counter', { hasText: 'Zdjęcie 2 z 2' }).waitFor();
    await adminPage.waitForFunction(() => {
      const img = document.querySelector('.case-photo-modal .case-photo-img');
      return img && !img.hidden && img.complete && img.naturalWidth > 0;
    });
    await adminPage.keyboard.press('ArrowLeft');
    await modal.locator('.case-photo-counter', { hasText: 'Zdjęcie 1 z 2' }).waitFor();
    await adminPage.keyboard.press('ArrowRight');
    await modal.locator('.case-photo-counter', { hasText: 'Zdjęcie 2 z 2' }).waitFor();
    assert.equal(downloadCount, 0, `Switching photos must not trigger download (${label})`);

    // Close via Escape -> only modal closes, drawer stays on Zapytanie i materiały, focus returns to opener thumbnail 1
    await adminPage.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    assert.ok(await drawer.isVisible(), `Client drawer must remain open after Escape (${label})`);
    await drawer.getByRole('heading', { name: 'Zapytanie i materiały' }).waitFor();
    const focused1 = await thumbs.nth(0).evaluate(el => document.activeElement === el);
    assert.ok(focused1, `Focus must return to opener thumbnail 1 after Escape (${label})`);

    // Open thumbnail 2 and close via button -> focus returns to thumbnail 2
    await thumbs.nth(1).click();
    await modal.waitFor({ state: 'visible' });
    await modal.locator('.case-photo-counter', { hasText: 'Zdjęcie 2 z 2' }).waitFor();
    await modal.getByRole('button', { name: 'Zamknij podgląd' }).click();
    await modal.waitFor({ state: 'hidden' });
    const focused2 = await thumbs.nth(1).evaluate(el => document.activeElement === el);
    assert.ok(focused2, `Focus must return to opener thumbnail 2 after close button (${label})`);

    // On desktop, verify backdrop click dismissal also works and returns focus
    if (label === 'desktop') {
      await thumbs.nth(0).click();
      await modal.waitFor({ state: 'visible' });
      await adminPage.mouse.click(4, 4);
      await modal.waitFor({ state: 'hidden' });
      const focusedBackdrop = await thumbs.nth(0).evaluate(el => document.activeElement === el);
      assert.ok(focusedBackdrop, 'Focus must return to opener thumbnail after backdrop click');
    }

    adminPage.off('download', onDownload);

    // Separate download link works and triggers actual file download
    const downloadLink = attachSection.getByRole('link', { name: 'Pobierz zdjęcie 1' });
    assert.equal(await downloadLink.getAttribute('href'), fileUrl1);
    const dlPromise = adminPage.waitForEvent('download');
    await downloadLink.click();
    const dl = await dlPromise;
    assert.equal(dl.suggestedFilename(), 'zdjecie.png', `Download filename must match (${label})`);
    const dlBytes = await fs.readFile(await dl.path());
    assert.ok(dlBytes.length > 0, 'Downloaded file must be non-empty');

    await drawer.getByRole('button', { name: 'Zamknij ×' }).click();
    await drawer.waitFor({ state: 'hidden' });
  }

  // 5. Clear error state and retry recovery when private endpoint fails temporarily
  await adminPage.setViewportSize({ width: 390, height: 844 });
  let failOnce = true;
  await adminPage.route(`**/api/admin/inquiries-v2/${lead.id}/${lead.files[0]}`, async route => {
    if (failOnce) {
      failOnce = false;
      return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Błąd testowy' }) });
    }
    return route.continue();
  });

  await adminPage.goto('/admin/dashboard.html#zgloszenia');
  await adminPage.locator(`#inbox article[data-lead="${lead.id}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  const errDrawer = adminPage.getByRole('dialog', { name: 'Karta klienta' });
  await errDrawer.getByRole('button', { name: 'Zapytanie i materiały' }).click();
  const errCard = errDrawer.locator('.case-attachment').nth(0);
  await errCard.locator('.case-attachment-state.is-error').waitFor({ state: 'visible' });

  // Also test error state + retry inside the large preview modal
  let failModalOnce = true;
  await adminPage.unroute(`**/api/admin/inquiries-v2/${lead.id}/${lead.files[0]}`);
  await adminPage.route(`**/api/admin/inquiries-v2/${lead.id}/${lead.files[0]}`, async route => {
    if (failModalOnce) {
      failModalOnce = false;
      return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Błąd testowy' }) });
    }
    return route.continue();
  });
  await errCard.locator('button.case-attachment-thumb').click();
  const errModal = adminPage.getByRole('dialog', { name: 'Podgląd zdjęcia od klienta' });
  await errModal.locator('.case-photo-error[role="alert"]').waitFor({ state: 'visible' });
  await errModal.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await adminPage.waitForFunction(() => {
    const img = document.querySelector('.case-photo-modal .case-photo-img');
    return img && !img.hidden && img.complete && img.naturalWidth > 0;
  });
  await errModal.getByRole('button', { name: 'Zamknij podgląd' }).click();
  await errModal.waitFor({ state: 'hidden' });

  console.log('OK qa-v2-admin-attachment-preview (desktop 1366, mobile 390, small 320, download, focus, error recovery, guest 401)');
  await guestCtx.close();
  await adminCtx.close();
} finally {
  await browser.close();
  server.kill();
  await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
}
