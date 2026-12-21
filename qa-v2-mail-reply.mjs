import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR4nGP4z8DAwMDAxAAABQAB/4S7+AAAAABJRU5ErkJggg==',
  'base64'
);

async function startMockResend() {
  const calls = [];
  let nextStatus = 200;
  let holdHook = null;
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', async () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      calls.push({
        method: req.method,
        url: req.url,
        auth: req.headers.authorization,
        idempotencyKey: req.headers['idempotency-key'],
        body
      });
      if (holdHook) {
        const fn = holdHook;
        holdHook = null;
        await fn();
      }
      const status = nextStatus;
      nextStatus = 200;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(status >= 200 && status < 300 ? { id: 're_mock_' + calls.length } : { message: 'Mock Resend ' + status }));
    });
  });
  await new Promise(resolve => srv.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + srv.address().port + '/emails';
  return {
    url,
    calls,
    setNextStatus: s => { nextStatus = s; },
    setHoldHook: fn => { holdHook = fn; },
    close: () => new Promise(resolve => srv.close(resolve))
  };
}

async function startStage(extraEnv = {}) {
  const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-mail-'));
  const password = 'QaMailPassword_' + randomUUID();
  const proc = spawn(process.execPath, [path.join(root, 'stage-local.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      VIKI_LOCAL_DATA_DIR: dataDir,
      VIKI_LOCAL_PASSWORD: password,
      VIKI_SHOW_LOCAL_PASSWORD: '0',
      VIKI_PORT: '0',
      ...extraEnv
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const base = await new Promise((resolve, reject) => {
    let out = '', err = '';
    const timer = setTimeout(() => reject(new Error('stage-local timeout: ' + out + err)), 15000);
    proc.stdout.on('data', chunk => {
      out += chunk.toString();
      const m = out.match(/READY (http:\/\/127\.0\.0\.1:\d+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.stderr.on('data', chunk => { err += chunk.toString(); });
    proc.on('exit', code => { clearTimeout(timer); reject(new Error('stage-local exited ' + code + ': ' + err)); });
  });
  return {
    base,
    password,
    close: async () => {
      proc.kill();
      await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
    }
  };
}

const mockResend = await startMockResend();
const allowedTestBox = 'dozwolona-test@example.invalid';
const replyToBox = 'odpowiedzi@example.invalid';

// Server 1: Explicitly enabled panel replies + TEST allowed mailbox + dedicated Reply-To
const configuredServer = await startStage({
  VIKI_PANEL_REPLY_ENABLED: 'true',
  RESEND_API_KEY: 're_test_mock_key_000',
  VIKI_INQUIRY_FROM: 'powiadomienia@example.invalid',
  VIKI_TEST_NOTIFICATION_TO: allowedTestBox,
  VIKI_REPLY_TO: replyToBox,
  VIKI_ADMIN_URL: 'https://test.example.invalid/admin/dashboard.html',
  VIKI_RESEND_URL: mockResend.url
});

// Server 2: Notifications FULLY configured, but VIKI_PANEL_REPLY_ENABLED is NOT set (default OFF!)
const switchOffServer = await startStage({
  VIKI_PANEL_REPLY_ENABLED: '',
  RESEND_API_KEY: 're_test_mock_key_000',
  VIKI_INQUIRY_FROM: 'powiadomienia@example.invalid',
  VIKI_TEST_NOTIFICATION_TO: allowedTestBox,
  VIKI_REPLY_TO: replyToBox,
  VIKI_ADMIN_URL: 'https://test.example.invalid/admin/dashboard.html',
  VIKI_RESEND_URL: mockResend.url
});

// Server 3: Configured with short local key-retention window to test deterministic expiry block in UI & API
const expiryServer = await startStage({
  VIKI_PANEL_REPLY_ENABLED: 'true',
  RESEND_API_KEY: 're_test_mock_key_000',
  VIKI_INQUIRY_FROM: 'powiadomienia@example.invalid',
  VIKI_TEST_NOTIFICATION_TO: allowedTestBox,
  VIKI_REPLY_TO: replyToBox,
  VIKI_ADMIN_URL: 'https://test.example.invalid/admin/dashboard.html',
  VIKI_RESEND_URL: mockResend.url,
  VIKI_REPLY_KEY_WINDOW_MS: '1100'
});

const browser = await chromium.launch({ channel: process.env.VIKI_CHROMIUM === '1' ? undefined : 'chrome' });

try {
  // === PART A: Configured TEST mode with explicit VIKI_PANEL_REPLY_ENABLED=true ===
  const adminCtx = await browser.newContext({ baseURL: configuredServer.base, serviceWorkers: 'block' });
  const guestCtx = await browser.newContext({ baseURL: configuredServer.base, serviceWorkers: 'block' });

  // 1. Guest receives 401 on reply-status and reply endpoints
  assert.equal((await guestCtx.request.get('/api/admin/inquiries-v2/reply-status')).status(), 401);
  assert.equal((await guestCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: { leadId: randomUUID(), requestId: randomUUID(), subject: 'Test', message: 'Test', expectedRecipient: allowedTestBox }
  })).status(), 401);

  // 2. Submit synthetic inquiry with card email + private attachment
  const leadReqId = randomUUID();
  const fd = new FormData();
  fd.set('name', 'Klient Mailowy');
  fd.set('email', 'klient-karta@example.invalid');
  fd.set('category', 'kuchnia');
  fd.set('town', 'Dębica');
  fd.set('message', 'Zapytanie syntetyczne do testu odpowiedzi e-mail z panelu.');
  fd.set('kind', 'project');
  fd.set('requestId', leadReqId);
  fd.append('photos', new Blob([PNG], { type: 'image/png' }), 'prywatny.png');
  assert.equal((await fetch(configuredServer.base + '/api/v2/inquiry', { method: 'POST', headers: { Origin: configuredServer.base }, body: fd })).status, 201);

  // 3. Login admin
  const page = await adminCtx.newPage();
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', configuredServer.password);
  await Promise.all([page.waitForURL('**/admin/dashboard.html**'), page.click('button[type=submit]')]);

  // 4. Open Klient Mailowy card -> Napisz e-mail -> verify actual TEST recipient, Reply-To, NO mailto
  await page.goto('/admin/dashboard.html#zgloszenia');
  await page.locator(`#inbox article[data-lead="${leadReqId}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Karta klienta' });
  await drawer.locator('.case-next').getByRole('button', { name: 'Napisz e-mail' }).click();
  await drawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();

  const sendBtn = drawer.locator('.case-mail-send');
  await page.waitForFunction(() => !document.querySelector('.case-mail-send')?.disabled);
  assert.equal(await drawer.locator('a[href^="mailto:"]').count(), 0);
  assert.ok(await drawer.locator('.case-page').getByText(allowedTestBox).isVisible());
  assert.ok(await drawer.locator('.case-page').getByText('klient-karta@example.invalid').isVisible());
  assert.ok(await drawer.locator('.case-page').getByText(replyToBox).isVisible());
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);

  // 5. Definite provider refusal (422) -> UI shows .is-rejected, keeps draft, NO uncertain checkbox lock
  await drawer.getByLabel('Temat').fill('Wycena kuchni na wymiar · test');
  await drawer.getByLabel('Treść odpowiedzi').fill('Dzień dobry, przesyłamy wstępne informacje do rozmowy.');
  mockResend.setNextStatus(422);
  await sendBtn.click();
  await drawer.locator('.case-mail-feedback.is-rejected[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(await drawer.locator('.case-mail-retry-check').isVisible(), false, 'Refusal must NOT show uncertain lock');
  assert.equal(await sendBtn.isDisabled(), false, 'Refusal allows editing/resending');
  assert.equal(await drawer.getByLabel('Temat').inputValue(), 'Wycena kuchni na wymiar · test');

  // 6. Uncertain result (500) -> UI shows .is-uncertain, disables blind retry until explicit confirmation, preserves exact same Idempotency-Key!
  mockResend.setNextStatus(500);
  await sendBtn.click();
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  const keyOnUncertain = mockResend.calls.at(-1).idempotencyKey;
  assert.equal(await sendBtn.isDisabled(), true, 'Blind retry MUST be disabled after uncertain outcome');
  const confirmBox = drawer.locator('.case-mail-retry-check input[type="checkbox"]');
  await confirmBox.waitFor({ state: 'visible' });
  assert.equal(await drawer.getByLabel('Temat').inputValue(), 'Wycena kuchni na wymiar · test');
  assert.equal(await drawer.getByLabel('Treść odpowiedzi').inputValue(), 'Dzień dobry, przesyłamy wstępne informacje do rozmowy.');

  // Explicitly confirm retry -> uses exact SAME Idempotency-Key and succeeds
  await confirmBox.check();
  assert.equal(await sendBtn.isDisabled(), false);
  await sendBtn.click();
  await drawer.getByText(/przyjęta przez dostawcę poczty/i).waitFor();
  const sentCall = mockResend.calls.at(-1);
  assert.equal(sentCall.idempotencyKey, keyOnUncertain, 'Confirmed retry for identical content must keep exact same Idempotency-Key');
  assert.deepEqual(sentCall.body.to, [allowedTestBox]);
  assert.equal(sentCall.body.reply_to, replyToBox);
  assert.equal(sentCall.body.attachments, undefined);

  // 7. History displays accepted reply (never says "doręczona")
  const history = drawer.getByRole('region', { name: 'Historia kontaktu' });
  await history.getByText(/E-mail przyjęty przez dostawcę · Wycena kuchni na wymiar · test/).waitFor();
  assert.equal(await history.getByText(/doręczon/i).count(), 0);

  // 8. Concurrent edit (status + note + call) during in-flight reply HTTP -> BOTH preserved!
  const [beforeConcurrent] = await (await adminCtx.request.get('/api/admin/inquiries-v2?lead=' + leadReqId)).json();
  mockResend.setHoldHook(async () => {
    const put = await adminCtx.request.put('/api/admin/inquiries-v2', {
      headers: { Origin: configuredServer.base },
      data: {
        id: leadReqId,
        revision: beforeConcurrent.revision || 0,
        status: 'W trakcie rozmowy',
        notes: 'Notatka zapisana równolegle z wysyłką',
        reminder: '',
        archived: false,
        meeting: { date: '', time: '', duration: 60, town: 'Dębica', address: '', description: '', state: '', buffer: 0 },
        meta: { quote: '6200', order: '', priority: '', reason: '', contact: 'Telefon w trakcie wysyłki', review: false }
      }
    });
    assert.equal(put.status(), 200, 'Concurrent saveWork must succeed');
  });
  const concurrentKey = randomUUID();
  const concurrentReply = await adminCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: {
      leadId: leadReqId,
      requestId: concurrentKey,
      subject: 'Wysyłka równoległa',
      message: 'Wiadomość wysłana podczas równoczesnej edycji sprawy.',
      expectedRecipient: allowedTestBox
    }
  });
  assert.equal(concurrentReply.status(), 200);
  const [afterConcurrent] = await (await adminCtx.request.get('/api/admin/inquiries-v2?lead=' + leadReqId)).json();
  assert.equal(afterConcurrent.status, 'W trakcie rozmowy');
  assert.equal(afterConcurrent.notes, 'Notatka zapisana równolegle z wysyłką');
  assert.equal(afterConcurrent.meta.quote, '6200');
  assert.ok(afterConcurrent.meta.calls.some(c => c.text === 'Telefon w trakcie wysyłki'));
  assert.ok(afterConcurrent.meta.replies.some(r => r.id === concurrentKey && r.state === 'sent'));

  // 9. Duplicate replay with same key & mismatched recipient rejected (409) & missing recipient rejected (400)
  const callsBeforeDup = mockResend.calls.length;
  const dupRes = await adminCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: { leadId: leadReqId, requestId: concurrentKey, subject: 'Wysyłka równoległa', message: 'Wiadomość wysłana podczas równoczesnej edycji sprawy.', expectedRecipient: allowedTestBox }
  });
  assert.equal(dupRes.status(), 200);
  assert.equal((await dupRes.json()).duplicate, true);
  assert.equal(mockResend.calls.length, callsBeforeDup);

  assert.equal((await adminCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: { leadId: leadReqId, requestId: randomUUID(), subject: 'Bez odbiorcy', message: 'Treść testowa' }
  })).status(), 400);

  assert.equal((await adminCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: { leadId: leadReqId, requestId: randomUUID(), subject: 'Niezgodny odbiorca', message: 'Treść testowa', expectedRecipient: 'klient-karta@example.invalid' }
  })).status(), 409);

  // 10. Connection cut AFTER provider accepted -> UI keeps uncertain lock + original key, confirmed retry & reload produce ZERO second email
  await drawer.locator('.case-links').getByRole('button', { name: 'Napisz' }).click();
  await drawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.case-mail-send')?.disabled);
  const droppedSubject = 'Połączenie przerwane po przyjęciu';
  const droppedBody = 'Treść wiadomości, której odpowiedź HTTP została utracona po przyjęciu u dostawcy.';
  await drawer.getByLabel('Temat').fill(droppedSubject);
  await drawer.getByLabel('Treść odpowiedzi').fill(droppedBody);
  const callsBeforeDrop = mockResend.calls.length;
  let dropOnce = true;
  await page.route('**/api/admin/inquiries-v2/reply', async route => {
    if (!dropOnce) return route.continue();
    dropOnce = false;
    // Let the server actually call mockResend and save state='sent', then cut the response to the browser!
    const upstream = await route.fetch();
    assert.equal(upstream.status(), 200);
    await route.abort('failed');
  });
  await drawer.locator('.case-mail-send').click();
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(mockResend.calls.length, callsBeforeDrop + 1, 'Provider accepted the first attempt');
  assert.equal(await drawer.locator('.case-mail-send').isDisabled(), true, 'Blind retry blocked after dropped response');
  // Confirmed retry reuses original key -> server detects already-sent -> ZERO second call to provider!
  await drawer.locator('.case-mail-retry-check input[type="checkbox"]').check();
  await drawer.locator('.case-mail-send').click();
  await drawer.getByText(/wcześniej przyjęta przez dostawcę/i).waitFor();
  assert.equal(mockResend.calls.length, callsBeforeDrop + 1, 'ZERO second email after lost-response retry');
  await page.unroute('**/api/admin/inquiries-v2/reply');

  // Reopen editor after reload for identical already-sent message -> UI blocks resend, ZERO second email
  await page.reload();
  await page.locator(`#inbox article[data-lead="${leadReqId}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.locator('.case-links').getByRole('button', { name: 'Napisz' }).click();
  await drawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await page.waitForFunction(box => document.querySelector('.case-mail-meta')?.textContent?.includes(box), allowedTestBox);
  await drawer.getByLabel('Temat').fill(droppedSubject);
  await drawer.getByLabel('Treść odpowiedzi').fill(droppedBody);
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(await drawer.locator('.case-mail-send').isDisabled(), true, 'Already-sent identical message blocked after reload');
  assert.equal(mockResend.calls.length, callsBeforeDrop + 1);

  // 11. Fast retry while request is still in-flight -> 409 is treated as UNCERTAIN (NOT rejected), original key kept, ZERO duplicate
  const inFlightSubject = 'Powtórzenie przy trwającym żądaniu';
  const inFlightBody = 'Treść wiadomości testującej próbę w toku i brak rotacji klucza.';
  const inFlightKey = randomUUID();
  const callsBeforeFlight = mockResend.calls.length;
  let releaseFlight, flightEntered;
  const flightEnteredPromise = new Promise(r => { flightEntered = r; });
  const flightGate = new Promise(r => { releaseFlight = r; });
  mockResend.setHoldHook(async () => { flightEntered(); await flightGate; });
  const flightReq = adminCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: configuredServer.base },
    data: { leadId: leadReqId, requestId: inFlightKey, subject: inFlightSubject, message: inFlightBody, expectedRecipient: allowedTestBox }
  });
  await flightEnteredPromise;
  // Submit identical content from browser while request 1 is still in-flight -> server returns 409 uncertain + original key
  await drawer.getByLabel('Temat').fill(inFlightSubject);
  await drawer.getByLabel('Treść odpowiedzi').fill(inFlightBody);
  await page.waitForFunction(() => !document.querySelector('.case-mail-send')?.disabled);
  await drawer.locator('.case-mail-send').click();
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(await drawer.locator('.case-mail-feedback.is-rejected').count(), 0, '409 in-progress MUST NOT be treated as refusal');
  assert.equal(await drawer.locator('.case-mail-send').isDisabled(), true, 'In-progress uncertain state disables blind retry');
  releaseFlight();
  assert.equal((await flightReq).status(), 200);
  // After request 1 completes, confirmed retry from browser sends original inFlightKey -> duplicate=true -> ZERO second email!
  await drawer.locator('.case-mail-retry-check input[type="checkbox"]').check();
  await drawer.locator('.case-mail-send').click();
  await drawer.getByText(/wcześniej przyjęta przez dostawcę/i).waitFor();
  assert.equal(mockResend.calls.length, callsBeforeFlight + 1, 'ZERO duplicate email after in-flight 409');

  // 12. Refresh/reopen editor during uncertain state restores original key WITHOUT localStorage private content
  await drawer.locator('.case-links').getByRole('button', { name: 'Napisz' }).click();
  await drawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.case-mail-send')?.disabled);
  const reloadSubject = 'Odświeżenie po niepewnym wyniku';
  const reloadBody = 'Prywatna treść testowa — nigdy nie może trafić do localStorage.';
  await drawer.getByLabel('Temat').fill(reloadSubject);
  await drawer.getByLabel('Treść odpowiedzi').fill(reloadBody);
  mockResend.setNextStatus(500);
  await drawer.locator('.case-mail-send').click();
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  const keyBeforeReload = mockResend.calls.at(-1).idempotencyKey;
  const lsDump = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  assert.equal(lsDump.includes(reloadBody), false, 'Private reply body MUST NOT be stored in localStorage');
  assert.equal(lsDump.includes(reloadSubject), false, 'Private reply subject MUST NOT be stored in localStorage');

  // Reload page completely and reopen editor with identical content -> restores uncertain lock + exact same Idempotency-Key!
  await page.reload();
  await page.locator(`#inbox article[data-lead="${leadReqId}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.locator('.case-links').getByRole('button', { name: 'Napisz' }).click();
  await drawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await page.waitForFunction(box => document.querySelector('.case-mail-meta')?.textContent?.includes(box), allowedTestBox);
  await drawer.getByLabel('Temat').fill(reloadSubject);
  await drawer.getByLabel('Treść odpowiedzi').fill(reloadBody);
  await drawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(await drawer.locator('.case-mail-send').isDisabled(), true, 'Reloaded uncertain message MUST block blind retry');
  await drawer.locator('.case-mail-retry-check input[type="checkbox"]').check();
  await drawer.locator('.case-mail-send').click();
  await drawer.getByText(/przyjęta przez dostawcę poczty/i).waitFor();
  assert.equal(mockResend.calls.at(-1).idempotencyKey, keyBeforeReload, 'Retry after page reload MUST reuse exact original Idempotency-Key');

  await adminCtx.close();
  await guestCtx.close();

  // === PART C: Safe provider key-retention window expiry blocks replay in UI and API ===
  const expCtx = await browser.newContext({ baseURL: expiryServer.base, serviceWorkers: 'block' });
  const expLead = randomUUID();
  const fdExp = new FormData();
  fdExp.set('name', 'Klient Wygasanie');
  fdExp.set('email', 'wygasanie@example.invalid');
  fdExp.set('message', 'Zapytanie do testu upłynięcia bezpiecznego okna klucza wysyłki.');
  fdExp.set('requestId', expLead);
  assert.equal((await fetch(expiryServer.base + '/api/v2/inquiry', { method: 'POST', headers: { Origin: expiryServer.base }, body: fdExp })).status, 201);
  const epage = await expCtx.newPage();
  await epage.setViewportSize({ width: 390, height: 844 });
  await epage.goto('/login');
  await epage.fill('input[name=username]', 'admin');
  await epage.fill('input[name=password]', expiryServer.password);
  await Promise.all([epage.waitForURL('**/admin/dashboard.html**'), epage.click('button[type=submit]')]);
  await epage.goto('/admin/dashboard.html#zgloszenia');
  await epage.locator(`#inbox article[data-lead="${expLead}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  const edrawer = epage.getByRole('dialog', { name: 'Karta klienta' });
  await edrawer.locator('.case-next').getByRole('button', { name: 'Napisz e-mail' }).click();
  await edrawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await epage.waitForFunction(() => !document.querySelector('.case-mail-send')?.disabled);
  const expSubject = 'Wiadomość po upływie okna klucza';
  const expBody = 'Treść wiadomości, której klucz idempotencji wygasł u dostawcy.';
  await edrawer.getByLabel('Temat').fill(expSubject);
  await edrawer.getByLabel('Treść odpowiedzi').fill(expBody);
  mockResend.setNextStatus(500);
  const callsBeforeExp = mockResend.calls.length;
  await edrawer.locator('.case-mail-send').click();
  await edrawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(mockResend.calls.length, callsBeforeExp + 1);
  // Wait past VIKI_REPLY_KEY_WINDOW_MS (1100 ms)
  await new Promise(r => setTimeout(r, 1250));
  await epage.reload();
  await epage.locator(`#inbox article[data-lead="${expLead}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await edrawer.locator('.case-next').getByRole('button', { name: 'Napisz e-mail' }).click();
  await edrawer.getByRole('heading', { name: 'Napisz e-mail' }).waitFor();
  await epage.waitForFunction(box => document.querySelector('.case-mail-meta')?.textContent?.includes(box), allowedTestBox);
  await edrawer.getByLabel('Temat').fill(expSubject);
  await edrawer.getByLabel('Treść odpowiedzi').fill(expBody);
  await edrawer.locator('.case-mail-feedback.is-uncertain[role="alert"]').waitFor({ state: 'visible' });
  assert.equal(await edrawer.locator('.case-mail-send').isDisabled(), true, 'Expired uncertain key MUST block resend in UI');
  assert.equal(await edrawer.locator('.case-mail-retry-check').isVisible(), false, 'Expired key MUST NOT offer retry checkbox');
  // Direct API retry with fresh key for identical content MUST also return 409 blocked/expired with ZERO Resend call
  const apiExpired = await expCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: expiryServer.base },
    data: { leadId: expLead, requestId: randomUUID(), subject: expSubject, message: expBody, expectedRecipient: allowedTestBox }
  });
  assert.equal(apiExpired.status(), 409);
  const apiExpiredJson = await apiExpired.json();
  assert.equal(apiExpiredJson.outcome, 'blocked');
  assert.equal(apiExpiredJson.expired, true);
  assert.equal(mockResend.calls.length, callsBeforeExp + 1, 'Expired key MUST NOT trigger another provider call');
  await expCtx.close();

  // === PART B: Notifications ACTIVE, but VIKI_PANEL_REPLY_ENABLED is OFF -> replies MUST stay blocked! ===
  const offCtx = await browser.newContext({ baseURL: switchOffServer.base, serviceWorkers: 'block' });
  const opage = await offCtx.newPage();
  await opage.setViewportSize({ width: 1366, height: 768 });
  await opage.goto('/login');
  await opage.fill('input[name=username]', 'admin');
  await opage.fill('input[name=password]', switchOffServer.password);
  await Promise.all([opage.waitForURL('**/admin/dashboard.html**'), opage.click('button[type=submit]')]);

  // Configure notificationEmail = allowedTestBox so inquiry notifications ARE active
  const s = await (await offCtx.request.get('/api/admin/settings')).json();
  assert.equal((await offCtx.request.put('/api/admin/settings', {
    headers: { Origin: switchOffServer.base },
    data: { revision: s.revision, settings: { ...s.settings, notificationEmail: allowedTestBox } }
  })).status(), 200);

  // Submit inquiry -> notification fires via Resend, proving notifications ARE active
  const notifBefore = mockResend.calls.length;
  const offLead = randomUUID();
  const fdOff = new FormData();
  fdOff.set('name', 'Klient Przełącznik');
  fdOff.set('email', 'klient@example.invalid');
  fdOff.set('message', 'Zapytanie testowe przy aktywnych powiadomieniach i wyłączonych odpowiedziach.');
  fdOff.set('requestId', offLead);
  assert.equal((await fetch(switchOffServer.base + '/api/v2/inquiry', { method: 'POST', headers: { Origin: switchOffServer.base }, body: fdOff })).status, 201);
  assert.equal(mockResend.calls.length, notifBefore + 1, 'Inquiry notification MUST still work when reply switch is off');

  // Studio reports notifications configured=true, replies enabled=false / ready=false
  const studio = await (await offCtx.request.get('/api/admin/studio')).json();
  assert.equal(studio.mail.notifications.configured, true);
  assert.equal(studio.mail.replies.enabled, false);
  assert.equal(studio.mail.replies.ready, false);

  // UI blocks panel reply with clear message and disabled Wyślij
  await opage.goto('/admin/dashboard.html#zgloszenia');
  await opage.locator(`#inbox article[data-lead="${offLead}"]`).getByRole('button', { name: /Otwórz sprawę/ }).click();
  const odrawer = opage.getByRole('dialog', { name: 'Karta klienta' });
  await odrawer.locator('.case-next').getByRole('button', { name: 'Napisz e-mail' }).click();
  await odrawer.locator('.case-mail-blocked[role="alert"]').waitFor({ state: 'visible' });
  assert.ok(await odrawer.locator('.case-mail-send').isDisabled());

  // Direct API POST also returns 503
  assert.equal((await offCtx.request.post('/api/admin/inquiries-v2/reply', {
    headers: { Origin: switchOffServer.base },
    data: { leadId: offLead, requestId: randomUUID(), subject: 'Próba', message: 'Zablokowana', expectedRecipient: allowedTestBox }
  })).status(), 503);

  await offCtx.close();
  console.log('OK qa-v2-mail-reply (opt-in switch, strict recipient, concurrent edit+reply, dropped-after-accept, in-flight 409 uncertain, reload key recovery without localStorage, expiry block, guest 401)');
} finally {
  await browser.close();
  await configuredServer.close();
  await switchOffServer.close();
  await expiryServer.close();
  await mockResend.close();
}
