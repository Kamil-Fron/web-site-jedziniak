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
const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-closed-'));
const password = 'QaClosedPassword_' + randomUUID();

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

const todayWarsaw = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date());
const yesterdayWarsaw = new Date(Date.parse(todayWarsaw) - 86400000).toISOString().slice(0, 10);

const ids = {
  quoteReject: randomUUID(),
  archiveOnly: randomUUID(),
  multiInstall: randomUUID(),
  alreadyClosed: randomUUID()
};

const db = new DatabaseSync(path.join(dataDir, 'test.sqlite'));
const now = Date.now();
const insertLead = (id, offset, name, email, phone, status, reminder, meeting, archived, history, meta) => {
  db.prepare("INSERT INTO lead_v2(id,created_at,name,email,town,category,message,notify_status) VALUES(?,?,?,?,?,'kuchnia',?,'not_configured')")
    .run(id, now - offset, name, email, 'Dębica', 'Syntetyczne zapytanie testowe dla ' + name);
  db.prepare("INSERT INTO lead_context(lead_id,phone,preference,requested,inspirations) VALUES(?,?,?,'','[]')")
    .run(id, phone, 'phone');
  db.prepare('INSERT INTO lead_work(lead_id,revision,status,notes,reminder,meeting,archived,history) VALUES(?,1,?,?,?,?,?,?)')
    .run(id, status, '', reminder, JSON.stringify(meeting), archived, JSON.stringify(history));
  db.prepare("INSERT INTO case_info(lead_id,customer,source,meta) VALUES(?,?,'Formularz',?)")
    .run(id, id, JSON.stringify(meta));
};

// 1. Quote case with overdue reminder so it is visibly active on Pulpit (Plan dnia + Tablica) and in Zgłoszenia -> Aktywne
insertLead(
  ids.quoteReject, 1000, 'Klient Wycena Rezygnacja', 'wycena@example.invalid', '+48 500 200 101',
  'Wysłana wycena', yesterdayWarsaw,
  { date: yesterdayWarsaw, time: '10:00', duration: 60, town: 'Dębica', address: 'ul. Testowa 1', description: '', state: 'Wykonany', buffer: 0, reminderTime: '09:00', installs: [] },
  0,
  [
    { status: 'Do kontaktu', time: now - 50000, reason: 'opened' },
    { status: 'Wysłana wycena', time: now - 10000 }
  ],
  { quote: '18500', order: '', priority: 'Zwykły', reason: '', calls: [{ at: now - 30000, text: 'Wysłano kosztorys wstępny' }], review: null }
);

// 2. Separate active case for independent manual archiving
insertLead(
  ids.archiveOnly, 2000, 'Klient Osobne Archiwum', 'arch@example.invalid', '+48 500 200 102',
  'W trakcie rozmowy', todayWarsaw,
  { date: '', time: '', duration: 60, town: 'Dębica', address: '', description: '', state: '', buffer: 0, installs: [] },
  0,
  [{ status: 'W trakcie rozmowy', time: now - 20000 }],
  { quote: '', order: '', priority: '', reason: '', calls: [], review: null }
);

// 3. Separate case in W realizacji with 2 installations for Zakończone + Podziękowanie i opinia
const fit1 = randomUUID(), fit2 = randomUUID();
insertLead(
  ids.multiInstall, 3000, 'Klient Wiele Montaży', 'montaz@example.invalid', '+48 500 200 103',
  'W realizacji', '',
  {
    date: yesterdayWarsaw, time: '11:00', duration: 60, town: 'Ropczyce', address: 'ul. Montażowa 5', description: '', state: 'Wykonany', buffer: 0,
    installs: [
      { id: fit1, date: '2027-09-10', time: '08:30', minutes: 240, address: 'ul. Montażowa 5', note: 'Dzień 1', state: '' },
      { id: fit2, date: '2027-09-11', time: '09:00', minutes: 180, address: 'ul. Montażowa 5', note: 'Dzień 2', state: '' }
    ]
  },
  0,
  [{ status: 'W realizacji', time: now - 40000 }],
  { quote: '24000', order: '24000', priority: 'Pilne', reason: '', calls: [], review: null }
);

// 4. Separate closed case for testing manual archiving of a closed case independently
insertLead(
  ids.alreadyClosed, 4000, 'Klient Zamknięty Do Archiwum', 'zamk@example.invalid', '+48 500 200 104',
  'Zamknięte', todayWarsaw,
  { date: '', time: '', duration: 60, town: 'Dębica', address: '', description: '', state: '', buffer: 0, installs: [] },
  0,
  [{ status: 'Zamknięte', time: now - 60000, closureReason: 'klient wybrał inne terminy' }],
  { quote: '12000', order: '', priority: '', reason: 'klient wybrał inne terminy', calls: [], review: null }
);
db.close();

const browser = await chromium.launch({ channel: process.env.VIKI_CHROMIUM === '1' ? undefined : 'chrome' });

try {
  const ctx = await browser.newContext({ baseURL: base, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const readLead = async id => (await (await ctx.request.get('/api/admin/inquiries-v2?lead=' + id)).json())[0];

  // Login at desktop 1366 px
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto('/login');
  await page.fill('input[name=username]', 'admin');
  await page.fill('input[name=password]', password);
  await Promise.all([page.waitForURL('**/admin/dashboard.html**'), page.click('button[type=submit]')]);

  // Verify initial state on Pulpit: quoteReject IS visible on Plan dnia & Tablica; alreadyClosed is NOT on operational Pulpit!
  await page.goto('/admin/dashboard.html#pulpit');
  await page.locator('#overview .desk-columns').waitFor();
  assert.ok(await page.locator('#overview .desk-columns').getByText('Klient Wycena Rezygnacja').isVisible(), 'Active quote case must appear on Plan dnia');
  assert.equal(await page.locator('#overview').getByText('Klient Zamknięty Do Archiwum').count(), 0, 'Closed case must NOT appear on operational Plan dnia even with reminder');
  await page.getByRole('button', { name: 'Tablica', exact: true }).click();
  assert.ok(await page.locator('.command-card').filter({ hasText: 'Klient Wycena Rezygnacja' }).isVisible());
  assert.equal(await page.locator('.command-card').filter({ hasText: 'Klient Zamknięty Do Archiwum' }).count(), 0);
  // Kalendarz + Termin planner MUST NOT offer Zamknięte even for Przypomnienie
  await page.getByRole('button', { name: 'Kalendarz', exact: true }).click();
  await page.getByRole('button', { name: '+ Termin', exact: true }).click();
  await page.getByLabel('Rodzaj terminu').selectOption({ label: 'Przypomnienie' });
  const plannerOptions = await page.locator('#calendar-term-planner select').nth(1).locator('option').allTextContents();
  assert.equal(plannerOptions.some(t => t.includes('Klient Zamknięty Do Archiwum')), false, 'Closed case must NOT appear in calendar reminder planner');

  // === FLOW 1: Wycena -> Rezygnacja "za wysoka wycena" -> znika od razu z Aktywnych i Pulpitu + po odświeżeniu ===
  await page.goto('/admin/dashboard.html#zgloszenia');
  const quick = page.getByRole('group', { name: 'Szybkie filtry zapytań' });
  const filterBtn = name => quick.getByRole('button', { name, exact: true });
  const rowOf = id => page.locator(`#inbox article[data-lead="${id}"]`);
  const search = page.getByRole('searchbox', { name: 'Szukaj w zgłoszeniach' });
  async function waitForRowToLeaveFilter(id, filter) {
    // Closing the modal does not await the fresh inquiry GET or list update.
    await rowOf(id).waitFor({ state: 'hidden' });
    await search.and(page.locator(':focus')).waitFor();
    assert.equal(await filterBtn(filter).getAttribute('aria-pressed'), 'true');
  }

  assert.equal(await filterBtn('Aktywne').getAttribute('aria-pressed'), 'true');
  assert.ok(await rowOf(ids.quoteReject).isVisible(), 'Quote case starts visible in Aktywne');
  assert.ok(await rowOf(ids.alreadyClosed).isHidden(), 'Already-closed case starts hidden in Aktywne');

  // Open Klient Wycena Rezygnacja -> Zapisz decyzję -> Rezygnacja + "za wysoka wycena"
  await rowOf(ids.quoteReject).getByRole('button', { name: /Otwórz sprawę/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Karta klienta' });
  await drawer.getByRole('button', { name: 'Zapisz decyzję', exact: true }).click();
  await drawer.getByLabel('Decyzja klienta').selectOption('Zamknięte');
  await drawer.getByLabel('Powód zamknięcia').fill('za wysoka wycena');
  const saveCloseReq = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/inquiries-v2'));
  await drawer.getByRole('button', { name: 'Zapisz wycenę', exact: true }).click();
  assert.equal((await saveCloseReq).status(), 200);
  await drawer.getByText('Zapisano zmiany.').waitFor();

  // Immediately verify inside drawer: status Zamknięte, reason shown, history shown, AND row behind drawer ALREADY hidden from Aktywne!
  assert.equal(await drawer.locator('[name=status]').inputValue(), 'Zamknięte');
  assert.ok(await drawer.locator('.case-closed-reason').getByText('za wysoka wycena').isVisible());
  assert.ok(await drawer.getByRole('region', { name: 'Historia kontaktu' }).getByText('Status · Zamknięte', { exact: true }).isVisible());
  assert.ok(await drawer.getByRole('region', { name: 'Historia kontaktu' }).getByText('Powód: za wysoka wycena').isVisible());
  await rowOf(ids.quoteReject).waitFor({ state: 'hidden' });

  // Close drawer -> still hidden in Aktywne, NOT archived in DB!
  await drawer.getByRole('button', { name: 'Zamknij ×' }).click();
  await drawer.waitFor({ state: 'detached' });
  assert.ok(await rowOf(ids.quoteReject).isHidden(), 'Closed case disappeared immediately from Aktywne');
  const closedLead = await readLead(ids.quoteReject);
  assert.equal(closedLead.status, 'Zamknięte');
  assert.equal(closedLead.archived, 0, 'Closed case MUST NOT be auto-archived');
  assert.equal(closedLead.meta.reason, 'za wysoka wycena');

  // Verify NOT in Archiwum
  await filterBtn('Archiwum').click();
  assert.ok(await rowOf(ids.quoteReject).isHidden(), 'Closed case MUST NOT appear in Archiwum');

  // Verify disappeared immediately from operational Pulpit (Plan dnia & Tablica)
  await page.goto('/admin/dashboard.html#pulpit');
  await page.getByRole('button', { name: 'Plan dnia', exact: true }).click();
  await page.locator('#overview .desk-columns').waitFor();
  assert.equal(await page.locator('#overview').getByText('Klient Wycena Rezygnacja').count(), 0, 'Closed case must vanish from Plan dnia');
  await page.getByRole('button', { name: 'Tablica', exact: true }).click();
  assert.equal(await page.locator('.command-card').filter({ hasText: 'Klient Wycena Rezygnacja' }).count(), 0, 'Closed case must vanish from Tablica W toku');

  // Full page reload -> STILL gone from Pulpit and Aktywne!
  await page.reload();
  await page.locator('#overview .desk-columns').waitFor();
  assert.equal(await page.locator('#overview').getByText('Klient Wycena Rezygnacja').count(), 0, 'Closed case stays gone from Pulpit after reload');
  await page.goto('/admin/dashboard.html#zgloszenia');
  await rowOf(ids.archiveOnly).waitFor({ state: 'visible' });
  assert.ok(await rowOf(ids.quoteReject).isHidden(), 'Closed case stays gone from Aktywne after reload');

  // === FLOW 2: Access via explicit "Zamknięte" filter (desktop 1366 px & mobile 390 px), verify reason, history, NO accidental reopen ===
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 850 }]) {
    await page.setViewportSize(vp);
    await filterBtn('Zamknięte').click();
    assert.equal(await filterBtn('Zamknięte').getAttribute('aria-pressed'), 'true');
    assert.ok(await rowOf(ids.quoteReject).isVisible(), `Closed case visible under Zamknięte at ${vp.width}px`);
    assert.ok(await rowOf(ids.quoteReject).getByText(/Powód: za wysoka wycena/).isVisible(), `Reason shown on row at ${vp.width}px`);
    assert.ok(await rowOf(ids.archiveOnly).isHidden(), 'Active case hidden under Zamknięte');
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, `No horizontal overflow in Zamknięte at ${vp.width}px`);
    for (const label of ['Aktywne', 'Nowe', 'Do kontaktu', 'Zamknięte', 'Archiwum']) {
      const box = await filterBtn(label).boundingBox();
      assert.ok(box && box.height >= 40, `Quick filter "${label}" readable & tappable at ${vp.width}px`);
    }
  }

  // Test mobile 390 px drawer: view reason, add private note (NO accidental reopen!), open reopen & cancel (NO accidental reopen!), then confirm reopen!
  await page.setViewportSize({ width: 390, height: 844 });
  await rowOf(ids.quoteReject).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.locator('.case-closed-reason').getByText('za wysoka wycena').waitFor();
  assert.ok((await drawer.evaluate(d => d.scrollWidth - d.clientWidth)) <= 1, 'Closed drawer fits 390px cleanly');

  // Adding a private note MUST NOT accidentally reopen or alter reason
  await drawer.getByRole('button', { name: 'Notatka', exact: true }).click();
  await drawer.locator('[name=notes]').fill('Klient prosił o kontakt przy promocji jesienią.');
  await drawer.getByRole('button', { name: 'Zapisz notatkę', exact: true }).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  let checkClosed = await readLead(ids.quoteReject);
  assert.equal(checkClosed.status, 'Zamknięte', 'Saving note MUST NOT accidentally reopen closed case');
  assert.equal(checkClosed.meta.reason, 'za wysoka wycena', 'Saving note MUST preserve cancellation reason');
  assert.equal(checkClosed.archived, 0);

  // Opening "Otwórz sprawę ponownie" and cancelling with ← Wstecz MUST NOT accidentally reopen!
  const revBeforeCancel = checkClosed.revision;
  await drawer.getByRole('button', { name: 'Otwórz sprawę ponownie', exact: true }).click();
  await drawer.getByRole('heading', { name: 'Ponowne otwarcie sprawy' }).waitFor();
  assert.equal(await drawer.getByLabel('Etap po ponownym otwarciu').inputValue(), 'Wysłana wycena', 'Defaults to prior active stage');
  assert.ok((await drawer.evaluate(d => d.scrollWidth - d.clientWidth)) <= 1, 'Reopen subpage fits 390px cleanly');
  await drawer.getByRole('button', { name: '← Wstecz' }).click();
  await drawer.locator('.case-closed-reason').waitFor();
  checkClosed = await readLead(ids.quoteReject);
  assert.equal(checkClosed.status, 'Zamknięte', 'Cancelling reopen MUST NOT change status');
  assert.equal(checkClosed.revision, revBeforeCancel, 'Cancelling reopen MUST NOT send PUT');

  // === FLOW 3: Confirm explicit reopen -> returns to Aktywne & operational Pulpit, preserving history, quote, note & reason ===
  await drawer.getByRole('button', { name: 'Otwórz sprawę ponownie', exact: true }).click();
  await drawer.getByRole('button', { name: 'Potwierdź ponowne otwarcie', exact: true }).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  assert.equal(await drawer.locator('[name=status]').inputValue(), 'Wysłana wycena');
  await drawer.getByRole('button', { name: 'Zamknij ×' }).click();
  await drawer.waitFor({ state: 'detached' });

  // Gone from Zamknięte, back in Aktywne
  await waitForRowToLeaveFilter(ids.quoteReject, 'Zamknięte');
  assert.ok(await rowOf(ids.quoteReject).isHidden(), 'Reopened case leaves Zamknięte filter');
  await filterBtn('Aktywne').click();
  assert.ok(await rowOf(ids.quoteReject).isVisible(), 'Reopened case returns to Aktywne');
  const reopened = await readLead(ids.quoteReject);
  assert.equal(reopened.status, 'Wysłana wycena');
  assert.equal(reopened.archived, 0);
  assert.equal(reopened.meta.quote, '18500');
  assert.equal(reopened.meta.reason, 'za wysoka wycena');
  assert.equal(reopened.notes, 'Klient prosił o kontakt przy promocji jesienią.');
  assert.ok(reopened.history.some(h => h.status === 'Zamknięte' && h.closureReason === 'za wysoka wycena'));
  assert.equal(reopened.history.at(-1).status, 'Wysłana wycena');

  // Returns to operational Pulpit after reload too
  await page.goto('/admin/dashboard.html#pulpit');
  await page.reload();
  await page.locator('#overview .desk-columns').waitFor();
  assert.ok(await page.locator('#overview .desk-columns').getByText('Klient Wycena Rezygnacja').isVisible(), 'Reopened case returns to operational Pulpit');

  // === FLOW 4: Independent manual archiving ("Archiwizuj sprawę" & Archiwum) ===
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto('/admin/dashboard.html#zgloszenia');
  await rowOf(ids.archiveOnly).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.getByRole('button', { name: 'Więcej działań' }).click();
  await drawer.getByRole('button', { name: 'Archiwizuj sprawę', exact: true }).click();
  await drawer.getByRole('button', { name: 'Potwierdź archiwizację', exact: true }).click();
  await drawer.waitFor({ state: 'detached' });
  await waitForRowToLeaveFilter(ids.archiveOnly, 'Aktywne');
  assert.ok(await rowOf(ids.archiveOnly).isHidden(), 'Archived case hidden in Aktywne');
  await filterBtn('Zamknięte').click();
  assert.ok(await rowOf(ids.archiveOnly).isHidden(), 'Archived active case MUST NOT appear in Zamknięte');
  await filterBtn('Archiwum').click();
  assert.ok(await rowOf(ids.archiveOnly).isVisible(), 'Manually archived case appears in Archiwum');
  const archivedLead = await readLead(ids.archiveOnly);
  assert.equal(archivedLead.archived, 1);
  assert.equal(archivedLead.status, 'W trakcie rozmowy', 'Manual archiving preserves original status');

  // Also archive a Zamknięte case manually -> moves from Zamknięte to Archiwum independently
  await filterBtn('Zamknięte').click();
  await rowOf(ids.alreadyClosed).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.getByRole('button', { name: 'Więcej działań' }).click();
  await drawer.getByRole('button', { name: 'Archiwizuj sprawę', exact: true }).click();
  await drawer.getByRole('button', { name: 'Potwierdź archiwizację', exact: true }).click();
  await drawer.waitFor({ state: 'detached' });
  await waitForRowToLeaveFilter(ids.alreadyClosed, 'Zamknięte');
  assert.ok(await rowOf(ids.alreadyClosed).isHidden(), 'Manually archived closed case leaves Zamknięte');
  await filterBtn('Archiwum').click();
  assert.ok(await rowOf(ids.alreadyClosed).isVisible(), 'Manually archived closed case appears in Archiwum');

  // === FLOW 5: "Zakończone" remains distinct — multi-installations + Podziękowanie i opinia ===
  await filterBtn('Aktywne').click();
  await rowOf(ids.multiInstall).getByRole('button', { name: /Otwórz sprawę/ }).click();
  await drawer.getByRole('heading', { name: 'Montaże · 2 zaplanowane' }).waitFor();
  await drawer.getByRole('button', { name: 'Zobacz terminy', exact: true }).click();
  // Complete first installation -> status MUST remain W realizacji (1 remaining)
  await drawer.locator('.case-install-list button.case-option').first().click();
  await drawer.locator('[name=installState]').selectOption('Wykonany');
  await drawer.getByRole('button', { name: 'Zapisz montaż', exact: true }).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  assert.equal(await drawer.locator('[name=status]').inputValue(), 'W realizacji', 'First of 2 installs keeps W realizacji');

  // Complete second (final) installation via "Zakończ montaż" -> status becomes Zakończone (NOT Zamknięte!)
  await drawer.getByRole('button', { name: 'Zakończ montaż', exact: true }).click();
  await drawer.getByRole('button', { name: 'Potwierdź zakończenie', exact: true }).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  assert.equal(await drawer.locator('[name=status]').inputValue(), 'Zakończone');
  await drawer.getByRole('heading', { name: 'Montaż zakończony' }).waitFor();

  // Podziękowanie i opinia flow works intact on Zakończone
  await drawer.getByRole('button', { name: 'Pokaż podziękowanie', exact: true }).click();
  await drawer.getByRole('heading', { name: 'Podziękowanie i opinia' }).waitFor();
  await drawer.getByLabel('Przygotowano prośbę o opinię').check();
  await drawer.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await drawer.getByText('Zapisano zmiany.').waitFor();
  await drawer.getByRole('button', { name: 'Zamknij ×' }).click();
  await drawer.waitFor({ state: 'detached' });

  const doneLead = await readLead(ids.multiInstall);
  assert.equal(doneLead.status, 'Zakończone');
  assert.equal(doneLead.archived, 0);
  assert.ok(doneLead.meta.review, 'Review flag saved on Zakończone');
  await filterBtn('Zamknięte').click();
  assert.ok(await rowOf(ids.multiInstall).isHidden(), 'Zakończone MUST NOT appear under Zamknięte filter');
  await filterBtn('Archiwum').click();
  assert.ok(await rowOf(ids.multiInstall).isHidden(), 'Zakończone MUST NOT be auto-archived');

  await ctx.close();
  console.log('OK qa-v2-closed-cases (quote->rezygnacja hides immediately & after reload, Zamknięte filter + reason + history + safe reopen, independent Archiwum, multi-install Zakończone + opinia, 390/1366 px)');
} finally {
  await browser.close();
  server.kill();
  await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
}
