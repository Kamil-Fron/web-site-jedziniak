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
const dataDir = await fs.mkdtemp(path.join(tmpdir(), 'viki-qa-layout-'));
const password = 'QaLayoutPassword_' + randomUUID();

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
  // Generate synthetic local WebP image bytes
  const tmpPage = await browser.newPage();
  const webpBase64 = await tmpPage.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 960; c.height = 640;
    const g = c.getContext('2d');
    g.fillStyle = '#2b4739'; g.fillRect(0, 0, 960, 640);
    g.fillStyle = '#dfd4be'; g.fillRect(120, 120, 720, 400);
    return c.toDataURL('image/webp').split(',')[1];
  });
  await tmpPage.close();
  const imgBytes = Buffer.from(webpBase64, 'base64');

  // Seed 3 synthetic published projects: (A) 4 attributes, (B) long attributes, (C) empty attributes
  const db = new DatabaseSync(path.join(dataDir, 'test.sqlite'));
  const seedProject = (photoId, slug, title, details) => {
    const filename = randomUUID() + '.webp';
    db.prepare('INSERT INTO projects(id,category,slug,title,details,published) VALUES(?,?,?,?,?,1)')
      .run(slug, 'kuchnia', slug, title, JSON.stringify(details));
    db.prepare("INSERT INTO photos(id,filename,category,alt,mime) VALUES(?,?,?,'Zdjęcie testowe realizacji','image/webp')")
      .run(photoId, filename, 'kuchnia');
    db.prepare('INSERT INTO photo_bytes VALUES(?,?)').run(filename, imgBytes);
    db.prepare('INSERT INTO image_previews VALUES(?,?)').run(filename, imgBytes);
    db.prepare('INSERT INTO project_photos VALUES(?,?,0)').run(filename, slug);
  };

  seedProject(101, 'kuchnia-atrybuty-qa', 'Kuchnia z wyspą dębową', {
    summary: 'Krótkie wprowadzenie pod tytułem realizacji.',
    description: 'Pełny opis zabudowy kuchennej dopasowanej do otwartej strefy dziennej, z wysoką zabudową AGD i wygodną strefą roboczą przy oknie.',
    colors: 'Ciepły dąb i kaszmir mat',
    style: 'Nowoczesny, spokojny',
    layout: 'Litera L z wyspą',
    materials: 'Fornir dębowy, lakier mat, okucia Blum',
    featuredHome: true
  });

  seedProject(102, 'kuchnia-dlugie-atrybuty-qa', 'Kuchnia z bardzo długimi opisami', {
    summary: 'Krótki skrót testowy.',
    description: 'Długi opis realizacji weryfikujący zachowanie lewej kolumny oraz brak kolizji z długimi wartościami atrybutów po prawej stronie na desktopie i telefonie. '.repeat(3).trim(),
    colors: 'Kaszmir satynowy + dąb naturalny szczotkowany + ciepły beż kamienny z delikatnym użyleniem',
    style: 'Współczesny minimalistyczny stolarski bezuchwytowy z frezowanymi pochwytami',
    layout: 'Zabudowa jednorzędowa z wysokimi słupkami i wyspą wielofunkcyjną 280x105cm-bez-spacji-test-zawijania',
    materials: 'Płyta fornirowana olejowana, laminat HPL odporny na wilgoć, prowadnice pełnego wysuwu z cichym domykiem'
  });

  seedProject(103, 'kuchnia-bez-atrybutow-qa', 'Kuchnia bez listy atrybutów', {
    summary: 'Krótki skrót bez atrybutów.',
    description: 'Opis realizacji bez wypełnionych pól atrybutów — lewa kolumna powinna zająć pełną szerokość bez pustej prawej kolumny na desktopie.'
  });
  db.close();

  const ctx = await browser.newContext({ baseURL: base, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  // === PART 1: Single project page "O realizacji" at 390, 1366, 1920 px ===
  // 1A: 4 attributes (Kolory, Styl, Układ, Materiały)
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(vp);
    await page.goto('/realizacje/kuchnia-atrybuty-qa');
    await page.locator('.project-facts').waitFor();
    const geom = await page.evaluate(() => {
      const sec = document.querySelector('.project-facts');
      const h2 = sec.querySelector('h2');
      const p = sec.querySelector('p');
      const dl = sec.querySelector('dl');
      const items = [...dl.querySelectorAll(':scope > div')].map(d => d.getBoundingClientRect());
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        order: [...sec.children].map(c => c.tagName),
        sec: sec.getBoundingClientRect(),
        h2: h2.getBoundingClientRect(),
        p: p.getBoundingClientRect(),
        dl: dl.getBoundingClientRect(),
        items
      };
    });
    assert.ok(geom.overflow <= 1, `No overflow on project page at ${vp.width}px (got ${geom.overflow})`);
    assert.deepEqual(geom.order, ['H2', 'P', 'DL'], 'DOM reading order must remain H2 -> P -> DL');
    assert.equal(geom.items.length, 4);

    if (vp.width >= 1366) {
      // Desktop: H2 and P stacked tightly on the left; DL on the right in 2x2 grid
      assert.ok(Math.abs(geom.h2.left - geom.p.left) <= 2, `H2 and P aligned left at ${vp.width}px`);
      assert.ok(geom.p.top >= geom.h2.bottom - 1 && geom.p.top - geom.h2.bottom <= 36, `Tight gap between H2 and P at ${vp.width}px`);
      assert.ok(geom.dl.left > geom.h2.right + 16 && geom.dl.left > geom.p.right + 16, `Attributes strictly on the right at ${vp.width}px`);
      assert.ok(Math.abs(geom.dl.top - geom.h2.top) <= 8, `Attributes aligned at top with heading at ${vp.width}px`);
      // 2x2 grid verification
      assert.ok(Math.abs(geom.items[0].top - geom.items[1].top) <= 4, `Row 1 has 2 columns at ${vp.width}px`);
      assert.ok(geom.items[1].left > geom.items[0].right + 8, `Col 2 is right of Col 1 at ${vp.width}px`);
      assert.ok(geom.items[2].top >= geom.items[0].bottom + 8, `Row 2 is below Row 1 at ${vp.width}px`);
      assert.ok(Math.abs(geom.items[2].top - geom.items[3].top) <= 4, `Row 2 has 2 columns at ${vp.width}px`);
      assert.ok(geom.items[3].left > geom.items[2].right + 8, `Row 2 Col 2 is right of Col 1 at ${vp.width}px`);
    } else {
      // Mobile 390px: stacked single column
      assert.ok(geom.p.top >= geom.h2.bottom - 1, 'Mobile: P below H2');
      assert.ok(geom.dl.top >= geom.p.bottom - 1, 'Mobile: DL below P');
      assert.ok(Math.abs(geom.dl.left - geom.h2.left) <= 2, 'Mobile: single column left edge');
    }
  }

  // 1B: Long attributes at 390, 1366, 1920 px — zero overflow and no column collision
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(vp);
    await page.goto('/realizacje/kuchnia-dlugie-atrybuty-qa');
    await page.locator('.project-facts dl').waitFor();
    const res = await page.evaluate(() => {
      const sec = document.querySelector('.project-facts');
      const p = sec.querySelector('p').getBoundingClientRect();
      const dl = sec.querySelector('dl').getBoundingClientRect();
      const maxDdRight = Math.max(...[...sec.querySelectorAll('dd')].map(el => el.getBoundingClientRect().right));
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        secRight: sec.getBoundingClientRect().right,
        pRight: p.right,
        dlLeft: dl.left,
        maxDdRight
      };
    });
    assert.ok(res.overflow <= 1, `Long attributes have zero overflow at ${vp.width}px`);
    assert.ok(res.maxDdRight <= res.secRight + 2, `Long dd stays inside section at ${vp.width}px`);
    if (vp.width >= 1366) {
      assert.ok(res.dlLeft >= res.pRight + 16, `Long attributes never collide with description at ${vp.width}px`);
    }
  }

  // 1C: Empty attributes — NO empty right column on desktop!
  for (const vp of [{ width: 1366, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(vp);
    await page.goto('/realizacje/kuchnia-bez-atrybutow-qa');
    await page.locator('.project-facts').waitFor();
    assert.equal(await page.locator('.project-facts dl').count(), 0);
    const emptyFacts = await page.evaluate(() => {
      const sec = document.querySelector('.project-facts');
      const p = sec.querySelector('p');
      return {
        display: getComputedStyle(sec).display,
        secWidth: sec.getBoundingClientRect().width,
        pWidth: p.getBoundingClientRect().width
      };
    });
    assert.equal(emptyFacts.display, 'block', `No empty 2-column grid when attributes are absent at ${vp.width}px`);
    assert.ok(emptyFacts.pWidth > 600, `Description uses full comfortable width without empty column at ${vp.width}px`);
  }

  // === PART 2 & 3A: Home page WITHOUT published reviews — Oferta full-bleed bg + constrained content, Hero/Kontakt untouched, Opinie hidden right after Materiały ===
  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 1536, height: 864 }]) {
    await page.setViewportSize(vp);
    await page.goto('/');
    await page.locator('#home-projects:not([hidden])').waitFor();
    await page.locator('#offer .of-tour').waitFor();
    const home = await page.evaluate(() => {
      const hero = document.querySelector('.vm-hero').getBoundingClientRect();
      const tourEl = document.querySelector('#offer .of-tour');
      const tour = tourEl.getBoundingClientRect();
      const layer = document.querySelector('#offer .of-layer[data-on="true"]').getBoundingClientRect();
      const photoEl = document.querySelector('#offer .of-layer[data-on="true"] .of-photo');
      const photo = photoEl.getBoundingClientRect();
      const h2 = document.querySelector('#offer .of-lead [data-slide="0"] h2').getBoundingClientRect();
      const p = document.querySelector('#offer .of-lead [data-slide="0"] p').getBoundingClientRect();
      const cta = document.querySelector('#offer .of-lead [data-slide="0"] a').getBoundingClientRect();
      const controls = document.querySelector('#offer .of-controls').getBoundingClientRect();
      const tabs = document.querySelector('#offer .of-tabs').getBoundingClientRect();
      const foot = document.querySelector('#offer .of-foot').getBoundingClientRect();
      const portfolio = document.querySelector('#home-projects').getBoundingClientRect();
      const contact = document.querySelector('#contact').getBoundingClientRect();
      const mat = document.getElementById('materialy-viki');
      const rev = document.getElementById('testimonials');
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        innerWidth: window.innerWidth,
        hero, tour, layer, photo,
        photoFit: getComputedStyle(photoEl).objectFit,
        scrim: getComputedStyle(tourEl, '::after').backgroundImage,
        h2, p, cta, controls, tabs, foot, portfolio, contact,
        nextAfterMat: mat?.nextElementSibling?.id,
        nextAfterRev: rev?.nextElementSibling?.id,
        revHidden: rev?.hidden
      };
    });
    assert.ok(home.overflow <= 1, `No horizontal overflow on / at ${vp.width}px`);
    assert.equal(home.nextAfterMat, 'testimonials', 'Opinie must be placed directly after Materiały i detale in DOM');
    assert.equal(home.nextAfterRev, 'contact', 'Kontakt must follow Opinie directly');
    assert.equal(home.revHidden, true, 'Opinie must remain hidden when no published reviews exist');
    // Hero, Kontakt, and Oferta background all stay full-bleed edge-to-edge without distortion
    assert.ok(home.hero.left <= 1 && Math.abs(home.hero.width - home.innerWidth) <= 2, `Hero stays full-bleed at ${vp.width}px`);
    assert.ok(home.contact.left <= 1 && Math.abs(home.contact.width - home.innerWidth) <= 2, `Kontakt stays full-bleed at ${vp.width}px`);
    assert.ok(home.tour.left <= 1 && Math.abs(home.tour.width - home.innerWidth) <= 2, `Oferta tour bg is full-bleed at ${vp.width}px (got left=${home.tour.left}, w=${home.tour.width})`);
    assert.ok(home.layer.left <= 1 && Math.abs(home.layer.width - home.innerWidth) <= 2, `Oferta image layer is full-bleed at ${vp.width}px`);
    assert.ok(home.photo.left <= 1 && Math.abs(home.photo.width - home.innerWidth) <= 2, `Oferta photo is full-bleed at ${vp.width}px`);
    assert.equal(home.photoFit, 'cover', `Oferta photo uses object-fit: cover at ${vp.width}px`);
    assert.match(home.scrim, /linear-gradient/, `Oferta keeps dark gradient overlay at ${vp.width}px`);

    if (vp.width >= 1366) {
      // Desktop & wide screens: background is full-bleed, while heading, copy, CTA, controls, tabs & footer stay strictly constrained and centered!
      assert.ok(home.h2.left > home.portfolio.left + 20, `Oferta heading stays inset inside Portfolio bounds at ${vp.width}px`);
      assert.ok(Math.abs(home.h2.left - home.p.left) <= 1.5 && Math.abs(home.h2.left - home.cta.left) <= 1.5 && Math.abs(home.h2.left - home.tabs.left) <= 1.5, `Oferta left content column stays aligned at ${vp.width}px`);
      assert.ok(Math.abs(home.controls.right - home.tabs.right) <= 1.5, `Oferta controls right edge aligns with tabs at ${vp.width}px`);
      const leftMargin = home.tabs.left;
      const rightMargin = home.innerWidth - home.tabs.right;
      assert.ok(Math.abs(leftMargin - rightMargin) <= 2, `Oferta inner content is centered symmetrically at ${vp.width}px (L=${leftMargin}, R=${rightMargin})`);
      assert.ok(home.tabs.width <= 1374, `Oferta tabs never stretch beyond constrained width at ${vp.width}px (got ${home.tabs.width})`);
      assert.ok(home.p.width <= 420, `Oferta description measure stays compact at ${vp.width}px (got ${home.p.width})`);
      assert.ok(Math.abs(home.foot.left - home.portfolio.left) <= 1.5, `Oferta foot left (${home.foot.left}) matches Portfolio left (${home.portfolio.left}) at ${vp.width}px`);
      assert.ok(Math.abs(home.foot.right - home.portfolio.right) <= 1.5, `Oferta foot right (${home.foot.right}) matches Portfolio right (${home.portfolio.right}) at ${vp.width}px`);
    }
  }

  // Interactive check on Oferta carousel (desktop 1366 px): buttons, tabs, keyboard arrows/Home/End, pause/play, reduced motion
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/');
  const offer = page.locator('#offer');
  await offer.locator('.of-tour').scrollIntoViewIfNeeded();
  const playBtn = offer.locator('[data-of-play]');
  await playBtn.waitFor({ state: 'visible' });
  await offer.getByRole('button', { name: 'Następna kategoria' }).click();
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Szafy i garderoby');
  assert.equal(await playBtn.getAttribute('data-playing'), 'false');
  await offer.getByRole('button', { name: /Salon/ }).click();
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Salon');
  // Keyboard navigation on tabs
  const salonTab = offer.locator('.of-tabs button[aria-pressed="true"]');
  await salonTab.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Łazienki');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Salon');
  await page.keyboard.press('End');
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Inne zabudowy');
  await page.keyboard.press('Home');
  assert.equal(await offer.locator('.of-lead h2:visible').textContent(), 'Kuchnie');
  await playBtn.click();
  assert.equal(await playBtn.getAttribute('data-playing'), 'true');
  await playBtn.click();
  assert.equal(await playBtn.getAttribute('data-playing'), 'false');

  // Touch swipe check on mobile 390 px
  const touchCtx = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const touchPage = await touchCtx.newPage();
  await touchPage.goto('/');
  await touchPage.locator('#offer .of-tour').waitFor();
  await touchPage.locator('#offer .of-tour').evaluate(el => {
    const t0 = new Touch({ identifier: 1, target: el, clientX: 300, clientY: 300 });
    const t1 = new Touch({ identifier: 1, target: el, clientX: 120, clientY: 305 });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t0], changedTouches: [t0], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t1], bubbles: true }));
  });
  assert.equal(await touchPage.locator('#offer .of-lead h2:visible').textContent(), 'Szafy i garderoby', 'Touch swipe left advances Oferta slide');
  await touchPage.locator('#offer .of-tour').evaluate(el => {
    const t0 = new Touch({ identifier: 2, target: el, clientX: 120, clientY: 300 });
    const t1 = new Touch({ identifier: 2, target: el, clientX: 300, clientY: 302 });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t0], changedTouches: [t0], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t1], bubbles: true }));
  });
  assert.equal(await touchPage.locator('#offer .of-lead h2:visible').textContent(), 'Kuchnie', 'Touch swipe right returns Oferta slide');
  await touchCtx.close();

  // Reduced motion check
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  assert.equal(await playBtn.getAttribute('data-playing'), 'false');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // === PART 3B: Home page WITH published review — Opinie visible directly below Materiały i detale at 390, 1366, 1920 px ===
  const dbRev = new DatabaseSync(path.join(dataDir, 'test.sqlite'));
  dbRev.prepare("INSERT INTO reviews(author,quote,rating,published,sort_order) VALUES('Klient Testowy','Świetna zabudowa kuchenna i terminowy montaż.',5,1,1)").run();
  dbRev.close();

  for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(vp);
    await page.goto('/');
    await page.locator('#testimonials:not([hidden])').waitFor();
    await page.locator('#home-reviews .testimonial-card').waitFor();
    const orderCheck = await page.evaluate(() => {
      const about = document.getElementById('about').getBoundingClientRect();
      const mat = document.getElementById('materialy-viki').getBoundingClientRect();
      const rev = document.getElementById('testimonials').getBoundingClientRect();
      const contact = document.getElementById('contact').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        text: document.getElementById('testimonials').textContent,
        aboutBottom: about.bottom,
        matTop: mat.top,
        matBottom: mat.bottom,
        revTop: rev.top,
        revBottom: rev.bottom,
        contactTop: contact.top
      };
    });
    assert.ok(orderCheck.overflow <= 1, `No overflow with published review at ${vp.width}px`);
    assert.match(orderCheck.text, /Świetna zabudowa kuchenna/);
    assert.ok(orderCheck.matTop >= orderCheck.aboutBottom - 2, `Materiały below O pracowni at ${vp.width}px`);
    assert.ok(orderCheck.revTop >= orderCheck.matBottom - 2, `Opinie directly below Materiały at ${vp.width}px`);
    assert.ok(orderCheck.contactTop >= orderCheck.revBottom - 2, `Kontakt directly below Opinie at ${vp.width}px`);
  }

  assert.deepEqual(errors, [], 'Zero page errors expected');
  await ctx.close();
  console.log('OK qa-v2-desktop-layout (O realizacji 2-col/2x2/long/empty, Oferta full-bleed bg + constrained content + keyboard/touch, Opinie under Materiały, 390/1366/1536/1920/2560 px)');
} finally {
  await browser.close();
  server.kill();
  await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
}
