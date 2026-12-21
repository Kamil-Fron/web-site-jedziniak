import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(fileURLToPath(import.meta.url));
const password = 'QaReviewsPassword_' + randomUUID();

const server = spawn(process.execPath, [path.join(root, 'stage-local.mjs'), '--qa-release'], {
  cwd: root,
  env: {
    ...process.env,
    VIKI_LOCAL_PASSWORD: password,
    VIKI_SHOW_LOCAL_PASSWORD: '0',
    VIKI_PORT: '0',
    VIKI_SITE_ORIGIN: 'https://vikimeble.example.invalid'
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

async function getAdminAuth(context) {
  const page = await context.newPage();
  const headers = { Origin: base };
  const loginRes = await context.request.post(base + '/api/login', {
    headers,
    data: { username: 'admin', password }
  });
  assert.equal(loginRes.status(), 200, 'Admin login failed');
  return { page, headers };
}

async function addReview(request, headers, payload) {
  const res = await request.post(base + '/api/admin/testimonials', { headers, data: payload });
  assert.equal(res.status(), 201, `Creating review "${payload.author}" failed with ${res.status()}`);
  return res.json();
}

async function inspectHome(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  return page.evaluate(() => {
    const section = document.getElementById('testimonials');
    const top = document.getElementById('home-reviews');
    const more = document.getElementById('home-reviews-more');
    const summary = more?.querySelector('summary');
    const topAuthors = [...(top?.querySelectorAll('.testimonial-card .testimonial-author') || [])].map(n => n.textContent.trim());
    const moreAuthors = [...(more?.querySelectorAll('.home-review-grid .testimonial-card .testimonial-author') || [])].map(n => n.textContent.trim());
    const topCards = [...(top?.querySelectorAll('.testimonial-card') || [])].map(n => {
      const r = n.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width) };
    });
    const summaryRect = summary ? summary.getBoundingClientRect() : null;
    return {
      sectionHidden: section.hidden,
      moreHidden: more.hidden,
      moreOpen: more.open,
      summaryText: summary?.textContent?.trim() || '',
      summaryHeight: summaryRect ? Math.round(summaryRect.height) : 0,
      topAuthors,
      moreAuthors,
      topCards,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      allText: section.textContent || ''
    };
  });
}

try {
  const adminCtx = await browser.newContext();
  const { page: adminPage, headers } = await getAdminAuth(adminCtx);
  const publicCtx = await browser.newContext();
  const page = await publicCtx.newPage();

  // 0 published real reviews + 1 draft + 1 DEMO published -> section must remain hidden
  await addReview(adminCtx.request, headers, {
    author: 'Szkic Klient',
    quote: 'Robocza opinia nie powinna być widoczna publicznie.',
    rating: 5,
    published: false,
    order: 1
  });
  await addReview(adminCtx.request, headers, {
    author: 'DEMO · Opinia Próbna',
    quote: 'Przykładowa opinia DEMO ukryta w produkcji.',
    rating: 5,
    published: true,
    order: 2,
    source: 'Próbna'
  });

  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
    const state0 = await inspectHome(page, vp);
    assert.equal(state0.sectionHidden, true, `0 real published reviews must hide #testimonials at ${vp.width}px`);
    assert.equal(state0.overflowX <= 1, true, `No horizontal overflow at 0 reviews (${vp.width}px)`);
  }

  // 1 published review -> shown immediately, no disclosure
  await addReview(adminCtx.request, headers, {
    author: 'Klient Drugi',
    quote: 'Bardzo sprawny pomiar i równy montaż szafy wnękowej.',
    rating: 5,
    published: true,
    order: 20,
    source: 'Google'
  });
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
    const state1 = await inspectHome(page, vp);
    assert.equal(state1.sectionHidden, false, `1 review must show #testimonials at ${vp.width}px`);
    assert.deepEqual(state1.topAuthors, ['Klient Drugi']);
    assert.equal(state1.moreHidden, true, `1 review must keep disclosure hidden at ${vp.width}px`);
    assert.equal(state1.overflowX <= 1, true);
  }

  // 2 published reviews (earlier order=10) -> both immediately visible in sort_order, no disclosure
  await addReview(adminCtx.request, headers, {
    author: 'Klient Pierwszy',
    quote: 'Kuchnia pod sufit dopasowana co do milimetra.',
    rating: 5,
    published: true,
    order: 10,
    source: 'Google'
  });
  const state2 = await inspectHome(page, { width: 1366, height: 900 });
  assert.equal(state2.sectionHidden, false);
  assert.deepEqual(state2.topAuthors, ['Klient Pierwszy', 'Klient Drugi']);
  assert.equal(state2.moreHidden, true, '2 reviews must keep disclosure hidden');

  // 3 published reviews (featured=true with order=30) -> all 3 visible immediately, featured goes FIRST, no disclosure
  await addReview(adminCtx.request, headers, {
    author: 'Klient Wyróżniony',
    quote: 'Świetny kontakt od pierwszej rozmowy aż po regulację frontów.',
    rating: 5,
    published: true,
    featured: true,
    order: 30,
    source: 'Polecenie'
  });
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
    const state3 = await inspectHome(page, vp);
    assert.equal(state3.sectionHidden, false);
    assert.deepEqual(state3.topAuthors, ['Klient Wyróżniony', 'Klient Pierwszy', 'Klient Drugi']);
    assert.equal(state3.moreHidden, true, `3 reviews must keep disclosure hidden at ${vp.width}px`);
    assert.equal(state3.overflowX <= 1, true, `No horizontal overflow for 3 reviews at ${vp.width}px`);
    if (vp.width === 1366) {
      assert.equal(state3.topCards.length, 3);
      assert.ok(state3.topCards[1].left > state3.topCards[0].left && state3.topCards[2].left > state3.topCards[1].left,
        '3 reviews should sit side-by-side in 3 columns on 1366px desktop');
    }
  }

  // 4 published reviews -> 3 visible immediately + disclosure "Pokaż 1 pozostałą opinię", keyboard expand/collapse
  await addReview(adminCtx.request, headers, {
    author: 'Klient Czwarty',
    quote: 'Garderoba wykorzystała całą trudną wnękę pod skosem.',
    rating: 5,
    published: true,
    order: 40
  });

  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
    const state4 = await inspectHome(page, vp);
    assert.equal(state4.sectionHidden, false);
    assert.deepEqual(state4.topAuthors, ['Klient Wyróżniony', 'Klient Pierwszy', 'Klient Drugi']);
    assert.equal(state4.moreHidden, false, `4 reviews must show disclosure at ${vp.width}px`);
    assert.equal(state4.moreOpen, false, `Disclosure must start collapsed at ${vp.width}px`);
    assert.equal(state4.summaryText, 'Pokaż 1 pozostałą opinię');
    assert.ok(state4.summaryHeight >= 44, `Disclosure summary touch target >= 44px (got ${state4.summaryHeight}) at ${vp.width}px`);
    assert.deepEqual(state4.moreAuthors, ['Klient Czwarty']);
    assert.equal(await page.locator('#home-reviews-more .testimonial-card').first().isVisible(), false);

    // Keyboard open with Enter and close with Space
    const summary = page.locator('#home-reviews-more > summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#home-reviews-more').evaluate(el => el.open), true, `Enter should open disclosure at ${vp.width}px`);
    assert.equal(await page.locator('#home-reviews-more .testimonial-card').first().isVisible(), true);
    const expandedOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(expandedOverflow <= 1, `No horizontal overflow when expanded at ${vp.width}px`);

    await summary.focus();
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#home-reviews-more').evaluate(el => el.open), false, `Space should close disclosure at ${vp.width}px`);
    assert.equal(await page.locator('#home-reviews-more .testimonial-card').first().isVisible(), false);
  }

  // 5 published reviews (2 remaining -> "Pokaż 2 pozostałe opinie")
  await addReview(adminCtx.request, headers, {
    author: 'Klient Piąty',
    quote: 'Terminowość i czystość po montażu na plus.',
    rating: 5,
    published: true,
    order: 50
  });
  const state5 = await inspectHome(page, { width: 1366, height: 900 });
  assert.equal(state5.summaryText, 'Pokaż 2 pozostałe opinie');
  assert.deepEqual(state5.moreAuthors, ['Klient Czwarty', 'Klient Piąty']);

  // 7 published reviews (4 remaining -> "Pokaż 4 pozostałe opinie")
  for (const [author, order] of [['Klient Szósty', 60], ['Klient Siódmy', 70]]) {
    await addReview(adminCtx.request, headers, {
      author,
      quote: 'Solidne okucia i staranne wykończenie krawędzi.',
      rating: 5,
      published: true,
      order
    });
  }
  const state7 = await inspectHome(page, { width: 1366, height: 900 });
  assert.equal(state7.summaryText, 'Pokaż 4 pozostałe opinie');
  assert.equal(state7.moreAuthors.length, 4);

  // 8 published reviews (5 remaining -> "Pokaż 5 pozostałych opinii") + confirm draft & DEMO stayed excluded
  await addReview(adminCtx.request, headers, {
    author: 'Klient Ósmy',
    quote: 'Zabudowa łazienkowa odporna na wilgoć i bardzo pojemna.',
    rating: 5,
    published: true,
    order: 80
  });
  const state8 = await inspectHome(page, { width: 390, height: 844 });
  assert.equal(state8.summaryText, 'Pokaż 5 pozostałych opinii');
  assert.equal(state8.topAuthors.length, 3);
  assert.equal(state8.moreAuthors.length, 5);
  assert.equal(state8.allText.includes('Szkic Klient'), false, 'Draft review must stay excluded');
  assert.equal(state8.allText.includes('DEMO · Opinia Próbna'), false, 'DEMO review must stay excluded in production');

  // 15 published reviews (12 remaining -> "Pokaż 12 pozostałych opinii" — Polish 12-14 rule)
  for (let i = 9; i <= 15; i++) {
    await addReview(adminCtx.request, headers, {
      author: `Klient ${i}`,
      quote: `Syntetyczna opinia testowa numer ${i} do sprawdzenia odmiany.`,
      rating: 5,
      published: true,
      order: i * 10
    });
  }
  const state15 = await inspectHome(page, { width: 1366, height: 900 });
  assert.equal(state15.summaryText, 'Pokaż 12 pozostałych opinii');
  assert.equal(state15.moreAuthors.length, 12);

  // Admin panel #opinie: verify clear visible hint on both mobile (390px) and desktop (1366px)
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
    await adminPage.setViewportSize(vp);
    await adminPage.goto(base + '/admin/dashboard.html#opinie', { waitUntil: 'networkidle' });
    await adminPage.locator('#opinie:not([hidden])').waitFor();
    const hint = adminPage.locator('#reviews-display-hint');
    assert.equal(await hint.isVisible(), true, `Admin review display hint must be visible at ${vp.width}px`);
    const hintText = (await hint.textContent() || '').trim();
    assert.match(hintText, /pierwsze 3/i);
    assert.match(hintText, /po rozwinięciu/i);
    const panelText = (await adminPage.locator('#opinie').textContent() || '');
    assert.ok(panelText.includes('Publikuj tylko potwierdzone opinie za zgodą autora.'),
      'Production release-profile replacement in #opinie must remain intact');
    const adminOverflow = await adminPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(adminOverflow <= 1, `No horizontal overflow in #opinie admin panel at ${vp.width}px (got ${adminOverflow})`);
  }

  console.log('OK qa-v2-reviews-display (0/1/2/3/4/5/7/8/15 reviews, Polish pluralization, keyboard Enter/Space, draft+DEMO filters, 390/1366 px, admin hint)');
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
