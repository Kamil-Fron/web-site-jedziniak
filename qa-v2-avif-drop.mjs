import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-avif-'));
const password = 'QaAvifPassword_' + randomUUID();

// Three real standards-compliant 240x160 AVIF images (synthetic geometric rectangles/circles/triangles, zero client photos).
const REAL_AVIF_1 = 'AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAAJ4AAgAAAAACMgABAAAAAAAAACQAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAPAAAACgAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAAAym1kYXQSAAoJOB3759pAQ0GkMo4BRglCYwTAADQALABF1GeZBYHpTKPFupYU8HqGKwu45wkgeddLM1RN97nbNEmn0Yldg7b4HCWol8/2d0N0c0hy/TgB/byLSEhYgahgHmEvC+T4Q9fe+3PQfyG1qwiJeoiymy+yJh0t2Mu6Uf4BOVlmxXRshrpmNpw9TJ2ohGQjAK5pYZDzeEr+hRuOCRYNgBIACgYYHfvn2FQyGBggAAAFAAAHAphWRmCv2qACmFZGYK/aoA==';
const REAL_AVIF_2 = 'AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAAhAAAgAAAAADpAABAAAAAAAAACQAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAPAAAACgAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAACPG1kYXQSAAoJOB3759pAQ0GkMoAERglCYwTDz0FDQ67AAP6Xytgv6B9a6tqiGNHe7h2p7w2zQif9HfDlwQ2aXSwl4svYr/0Okzl7SFZiDIvPmPnP0pOukZWp33fMFwhbfu1K7hDhBD2ZhpPCrM+Eg7b83lDJFc4Vi/MbRq9iYU8c18kbNGUZpaPozCwRmUuS86Urfi8J042pTLGF91+nJbEC+D7j2BY2PzBKUMq43DD8Aw3ahuSntEsdgiarJygKic7c8Gb10yvo8b2QCWwt3SVKKDZYjhAEXJtifero/YYZamLoORsGUxKiD9NnyjhNW9AlToT7ltUNTgUTvIvUJid8Mb+uje4D5q1VUZPL6Z7QuDiqsy3ADsI2QlXXPVPq80DPzETHqRnMwXvLLkAjWWT4QLODip4UBNHze8RAOhQx8bbk7+NUVY8FZrF18jkGPX61MLmj/NqHzdEFU/prmj61fR+DsGzLjIaKi0WJzYy5ItKy936cXG2sew72x791rcW3d2COi6WPm5/Los49ydZLV4vqCkqGyHMVNYDTX2Dg9u7zSF+0ry8mDvbo+Tl7VGOxUNoauSj8KcMydXiKZC26HIeJbcq7kNTBx0288XPkawYREasZ+xB4pdTYzBGAhiCI92gxpQP2NwAA7dCMYJb1AUcByJC2s/y0vtYclDZzRb3Y8uSgc8GFUMisWxCPuZeSjWQSAAoGGB3759hUMhgYIAAABQAABwKYVkZgr9qgAphWRmCv2qA=';
const REAL_AVIF_3 = 'AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAAjYAAgAAAAADygABAAAAAAAAACQAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAPAAAACgAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAACYm1kYXQSAAoJOB3759pAQ0GkMqYERhlCYwTAADQ4JABBAZfK2C/oL8sZHSlS4bJFi0pT/Ey4WWz5rqATUo8rL3nM8HxhqOTzbniHW8e3KDNolPZqFOMDRv3M1wJ7Loa6C7Bv161sMbVDfPVAQHxrlyUAojb1edyA9V88/5SNBOkKd0Db5jM1h7DSMnpRqPRsFpoWF6fOCbK4x9EaVPwJ1BIgmaNTbQ5dohazm4YhXDbvoOMAdA2wi+gPcqDtm4iwHV1zR0OLdlv+lfvMQk6ki02tvSaPaVRw/ZckS1/x2Quog0352/Mb1FZKhZduRb2VGkwkGajq097Td1RiDqyRV+EclwhS2deqvimzq2+HsV0kDEf5jopgdkMQpU12bTOWyIm1/DYh5w58jXBTiEJytPEeKqwBtwUuQdbP3yuk5VtiiBkRAeovbfobcxK+tKfrPlrZMGD3+6NoaNSd8RjEtDUVMwjX3vxrFUbdxzWWB6+9jRW5wJKQRE1AZP4EoRzSn8rjY+DJFz1rw5ASRWPdTOacVADzvleGUj6M2smf5Su9Zqt07v+WJP5dYRsneeUEj7r+Kt1OIyNghv0NSQEx/1ITPi2AS8Rd/BGnICXdnIaO5UWEixY8CblNBZy50TRpHlHtkNvgAXYTwi31hRohkrivOCVQghR5HieUIDrjtdCzO7dYuA5EM+Afys6KLEg1UEx/3dd90Yzk9CExxD7vKm+uOOWvG6ue98ihuN2A/fLSVl+Rx92XXo13axIACgYYHfvn2FQyGBggAAAFAAAHAphWRmCv2qACmFZGYK/aoA==';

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
  const ctx = await browser.newContext({ baseURL: base, viewport: { width: 1366, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // Verify client inquiry form on "/" was NOT touched (does not accept AVIF)
  await page.goto('/');
  const clientAccept = await page.locator('#contact input[name=photos]').getAttribute('accept');
  assert.equal(clientAccept.includes('avif'), false, 'Client inquiry form MUST NOT accept AVIF');

  // Mock optional Facebook publish endpoint (strictly local mock, never real Meta)
  const fbPosts = [];
  const fbMeta = { connected: true, pageId: '987654321', pageName: 'Mock Fanpage QA', postPrefix: '' };
  await page.route('**/api/admin/facebook/publish', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: fbMeta });
    fbPosts.push(route.request().postDataJSON());
    return route.fulfill({ json: { published: true, pageName: fbMeta.pageName, permalink: 'https://www.facebook.com/987654321/posts/777' } });
  });

  // Login to admin panel and open Realizacje -> Dodaj zdjęcia
  await page.addInitScript(() => localStorage.setItem('viki.guide.done.1', '1'));
  await page.goto('/login');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', password);
  await Promise.all([page.waitForURL('**/admin/dashboard.html**'), page.click('button[type=submit]')]);
  await page.goto('/admin/dashboard.html#galeria');
  await page.locator('#gallery-library').getByRole('button', { name: 'Dodaj zdjęcia', exact: true }).click();
  await page.locator('#upload-category').selectOption('kuchnia');
  await page.locator('#destination').selectOption('new');
  await page.locator('input[name=projectTitle]').fill('Kuchnia AVIF QA');

  // Generate synthetic real PNG, WebP, and JPEG buffers inside browser canvas
  const sampleFormats = await page.evaluate(() => {
    const make = (color, label, mime) => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 200;
      const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 320, 200);
      g.fillStyle = '#fff'; g.font = '24px sans-serif'; g.fillText(label, 24, 100);
      return c.toDataURL(mime).split(',')[1];
    };
    return {
      png: make('#4b6b58', 'PNG QA', 'image/png'),
      webp: make('#8b6f4e', 'WEBP QA', 'image/webp'),
      jpg: make('#2d4a3e', 'JPG QA', 'image/jpeg')
    };
  });

  const dropFiles = async list => {
    await page.evaluate(items => {
      const form = document.querySelector('#upload-form');
      const dz = document.querySelector('#upload-dropzone');
      const dt = new DataTransfer();
      for (const { name, type, b64 } of items) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        dt.items.add(new File([bytes], name, { type }));
      }
      const mk = (type) => {
        const ev = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(ev, 'dataTransfer', { value: dt });
        return ev;
      };
      dz.dispatchEvent(mk('dragenter'));
      // Nested child dragenter/dragleave must NOT clear highlight (no flicker)
      const cue = document.querySelector('#upload-drop-cue');
      cue.dispatchEvent(mk('dragenter'));
      dz.dispatchEvent(mk('dragleave'));
      dz.dispatchEvent(mk('dragover'));
      window.__dropStateDuringDrag = dz.dataset.drop;
      window.__dropRectDuringDrag = dz.getBoundingClientRect();
      dz.dispatchEvent(mk('drop'));
    }, list);
  };

  // === 1. Drag highlight, zero flicker, zero layout shift, and real AVIF drop ===
  const dropzone = page.locator('#upload-dropzone');
  const beforeRect = await dropzone.boundingBox();
  await dropFiles([{ name: 'kuchnia-1.avif', type: 'image/avif', b64: REAL_AVIF_1 }]);

  const dragCheck = await page.evaluate(() => ({
    state: window.__dropStateDuringDrag,
    rect: window.__dropRectDuringDrag
  }));
  assert.equal(dragCheck.state, 'over', 'Dropzone must stay highlighted without flickering over nested child elements');
  assert.ok(Math.abs(dragCheck.rect.height - beforeRect.height) <= 1, `No layout shift during dragover (${beforeRect.height} vs ${dragCheck.rect.height})`);
  assert.ok(Math.abs(dragCheck.rect.y - beforeRect.y) <= 1, 'No vertical shift during dragover');

  // Confirmation cue + working canvas thumbnail for real AVIF
  await page.locator('#upload-dropzone[data-drop="ok"]').waitFor();
  assert.match(await page.locator('#upload-drop-cue').textContent(), /Dodano upuszczone: 1 zdjęcie/);
  const afterDropRect = await dropzone.boundingBox();
  assert.ok(Math.abs(afterDropRect.height - beforeRect.height) <= 1, 'No layout shift after valid drop');
  assert.match(await page.locator('#upload-photo-count').textContent(), /1 zdjęcie/);
  await page.locator('#preview small', { hasText: '240 × 160' }).waitFor();
  const canvasDims = await page.locator('#preview canvas').first().evaluate(c => [c.width, c.height]);
  assert.deepEqual(canvasDims, [240, 160], 'Real AVIF thumbnail must decode and draw onto canvas');

  // === 2. Invalid drops & MIME mismatches MUST be refused cleanly while keeping previous selection intact ===
  const fakeTextB64 = Buffer.from('To nie jest plik AVIF tylko zwykły tekst').toString('base64');
  // 2a. Fake .avif with text content
  await dropFiles([{ name: 'falszywy.avif', type: 'image/avif', b64: fakeTextB64 }]);
  await page.locator('#upload-dropzone[data-drop="error"]').waitFor();
  assert.match(await page.locator('#upload-status').textContent(), /nie jest prawidłowym zdjęciem/i);
  assert.equal(await page.locator('#upload-form input[type=file]').evaluate(el => Array.from(el.files, f => f.name).join(',')), 'kuchnia-1.avif');

  // 2b. MIME mismatch: real PNG bytes declared as image/avif
  await dropFiles([{ name: 'zly-mime.avif', type: 'image/avif', b64: sampleFormats.png }]);
  await page.locator('#upload-dropzone[data-drop="error"]').waitFor();
  assert.match(await page.locator('#upload-status').textContent(), /Typ MIME.*nie zgadza się/i);
  assert.equal(await page.locator('#upload-form input[type=file]').evaluate(el => Array.from(el.files, f => f.name).join(',')), 'kuchnia-1.avif');

  // 2c. Truncated/corrupted AVIF header
  const corruptAvifB64 = Buffer.from(REAL_AVIF_1, 'base64').subarray(0, 64).toString('base64');
  await dropFiles([{ name: 'uszkodzony.avif', type: 'image/avif', b64: corruptAvifB64 }]);
  await page.locator('#upload-dropzone[data-drop="error"]').waitFor();
  assert.match(await page.locator('#upload-status').textContent(), /Nie udało się odczytać obrazu/i);
  assert.equal(await page.locator('#upload-form input[type=file]').evaluate(el => Array.from(el.files, f => f.name).join(',')), 'kuchnia-1.avif');

  // 2d. Picker with fake .avif also rolls back and preserves previous selection!
  const fileInput = page.locator('#upload-form input[type=file]');
  await fileInput.setInputFiles({ name: 'picker-fake.avif', mimeType: 'image/avif', buffer: Buffer.from('not-an-avif-file') });
  await page.locator('#upload-dropzone[data-drop="error"]').waitFor();
  assert.match(await page.locator('#upload-status').textContent(), /nie jest prawidłowym zdjęciem/i);
  assert.equal(await fileInput.evaluate(el => Array.from(el.files, f => f.name).join(',')), 'kuchnia-1.avif');

  // === 3. Append mixed formats (PNG + WebP + JPEG + second real AVIF) via file picker ===
  await fileInput.setInputFiles([
    { name: 'mieszane-2.png', mimeType: 'image/png', buffer: Buffer.from(sampleFormats.png, 'base64') },
    { name: 'mieszane-3.webp', mimeType: 'image/webp', buffer: Buffer.from(sampleFormats.webp, 'base64') },
    { name: 'mieszane-4.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(sampleFormats.jpg, 'base64') },
    { name: 'mieszane-5.avif', mimeType: 'image/avif', buffer: Buffer.from(REAL_AVIF_2, 'base64') }
  ]);
  await page.waitForFunction(() => document.querySelectorAll('#preview canvas').length === 5);
  assert.match(await page.locator('#upload-photo-count').textContent(), /5 zdjęć/);
  await page.waitForFunction(() => [...document.querySelectorAll('#preview canvas')].every(c => c.width >= 200 && c.height >= 120));

  // === 4. Limit of 6 enforced: dropping 2 more (5 + 2 = 7 > 6) refused, previous 5 preserved! ===
  await dropFiles([
    { name: 'za-duzo-6.avif', type: 'image/avif', b64: REAL_AVIF_3 },
    { name: 'za-duzo-7.jpg', type: 'image/jpeg', b64: sampleFormats.jpg }
  ]);
  await page.locator('#upload-dropzone[data-drop="error"]').waitFor();
  assert.match(await page.locator('#upload-status').textContent(), /do 6 zdjęć/);
  assert.equal(await fileInput.evaluate(el => el.files.length), 5, 'Previous 5 selected files MUST remain intact');

  // === 5. Set second real AVIF as cover ("Na okładkę") & save NEW realization ===
  const fifthCard = page.locator('#preview > div').nth(4);
  await fifthCard.getByRole('button', { name: 'Na okładkę', exact: true }).click();
  assert.equal(await fileInput.evaluate(el => el.files[0].name), 'mieszane-5.avif', 'AVIF promoted to cover position');

  const uploadResPromise = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/upload'));
  await page.locator('#upload-submit').click();
  const uploadRes = await uploadResPromise;
  assert.equal(uploadRes.status(), 201);
  const uploadedPhotos = await uploadRes.json();
  assert.equal(uploadedPhotos.length, 5);
  assert.ok(uploadedPhotos.every(p => p.filename.endsWith('.jpg')), 'Optimized uploads stored as gallery-compatible JPEG');
  await page.locator('#feedback').getByText(/Zapisano szkic/).waitFor();

  // Publish the new realization so we can verify public gallery, cover & project page rendering
  await page.locator('#gallery-list').getByRole('button', { name: 'Edytuj realizację: Kuchnia AVIF QA', exact: true }).click();
  const editor = page.locator('dialog.project-editor[open]');
  await editor.waitFor();
  await editor.getByLabel('Widoczna w galerii').check();
  const saveProj = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/admin/projects'));
  await editor.getByRole('button', { name: 'Zapisz realizację', exact: true }).click();
  assert.equal((await saveProj).status(), 200);
  await editor.waitFor({ state: 'hidden' });

  // Verify public gallery & public single realization render the AVIF-origin cover and photos cleanly!
  const galleryItems = await (await ctx.request.get('/api/gallery')).json();
  const avifProjectSlug = galleryItems.find(x => x.project?.title === 'Kuchnia AVIF QA')?.project?.slug;
  assert.ok(avifProjectSlug, 'Published AVIF realization exists in public gallery');
  const pubPage = await ctx.newPage();
  await pubPage.goto('/galeria.html');
  const pubCard = pubPage.locator('.work-tile', { has: pubPage.locator(`a[href*="${avifProjectSlug}"]`) }).first();
  const pubCardImg = pubCard.locator('img').first();
  await pubCardImg.waitFor({ state: 'visible' });
  assert.ok((await pubCardImg.evaluate(img => img.complete && img.naturalWidth > 0)), 'AVIF cover renders in public gallery');
  await pubPage.goto('/realizacje/' + avifProjectSlug);
  const heroPhotoOk = await pubPage.locator('.day-frame img').first().evaluate(img => img.complete && img.naturalWidth > 0);
  assert.ok(heroPhotoOk, 'AVIF-origin cover renders on public single project page');

  // === 6. Add real AVIF to EXISTING published realization + optional Facebook mock ===
  await page.locator('#gallery-list').getByRole('button', { name: /Dodaj zdjęcia do: Kuchnia AVIF QA/ }).click();
  await page.locator('#upload-dropzone').waitFor({ state: 'visible' });
  await dropFiles([{ name: 'dodatkowe-6.avif', type: 'image/avif', b64: REAL_AVIF_3 }]);
  await page.locator('#upload-dropzone[data-drop="ok"]').waitFor();
  await page.locator('#preview small', { hasText: '240 × 160' }).waitFor();

  // Enable optional Facebook publish (mocked) — verifies AVIF converts to existing FB-accepted JPEG format
  const fbCheck = page.locator('#facebook-upload input[name=publishFacebook]');
  await fbCheck.waitFor({ state: 'visible' });
  await fbCheck.check();
  await page.locator('#facebook-upload textarea[name=facebookCaption]').fill('Nowe zdjęcie kuchni z AVIF (test atrapy)');
  const appendResPromise = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/upload'));
  await page.locator('#upload-submit').click();
  const appendRes = await appendResPromise;
  assert.equal(appendRes.status(), 201);
  const appended = await appendRes.json();
  assert.equal(appended.length, 1);
  assert.ok(appended[0].filename.endsWith('.jpg'), 'Appended AVIF converted to FB-accepted JPEG');
  await page.locator('#feedback').getByText(/Post opublikowano na Facebooku/).waitFor();
  assert.equal(fbPosts.length, 1);
  assert.deepEqual(fbPosts[0].photoIds, [appended[0].id]);

  // Verify the appended photo now appears on the public realization page (6 photos total)
  await pubPage.goto('/realizacje/' + avifProjectSlug);
  await pubPage.waitForFunction(() => document.querySelectorAll('[data-project-image] img').length === 6);
  const allRendered = await pubPage.evaluate(() => [...document.querySelectorAll('[data-project-image] img')].every(img => img.complete && img.naturalWidth > 0));
  assert.ok(allRendered, 'All 6 photos including appended AVIF render cleanly on public realization page');
  await pubPage.close();

  // === 7. prefers-reduced-motion + Mobile (390 px & 320 px) + Keyboard picker ===
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#gallery-library').getByRole('button', { name: 'Dodaj zdjęcia', exact: true }).click();
  assert.equal(await dropzone.evaluate(el => getComputedStyle(el).transitionDuration), '0s', 'Dropzone respects prefers-reduced-motion');
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, 'No horizontal overflow at 390px');
  await page.setViewportSize({ width: 320, height: 740 });
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, 'No horizontal overflow at 320px');
  await fileInput.focus();
  assert.equal(await page.evaluate(() => document.activeElement?.name), 'images', 'File input is keyboard-focusable');
  await fileInput.setInputFiles({ name: 'mobile-avif.avif', mimeType: 'image/avif', buffer: Buffer.from(REAL_AVIF_1, 'base64') });
  await page.locator('#preview small', { hasText: '240 × 160' }).waitFor();

  assert.deepEqual(errors, [], 'Zero uncaught page errors expected');
  await ctx.close();
  console.log('OK qa-v2-avif-drop (real AVIF picker+drop, mixed formats, invalid/MIME/corrupt refusal preserving selection, limit 6, new+existing realization, cover+public gallery, FB mock after conversion, reduced-motion, 390/320 px)');
} finally {
  await browser.close();
  server.kill();
  await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
}
