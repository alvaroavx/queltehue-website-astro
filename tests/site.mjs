import assert from 'node:assert/strict';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { relative, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, devices } from 'playwright';

const origin = new URL(process.env.SITE_URL ?? 'http://127.0.0.1:4327');
const routes=(await readdir('src/pages')).filter(name=>name.endsWith('.astro')&&name!=='home.astro').map(name=>name==='404.astro'?'/404.html':name==='index.astro'?'/':'/'+name.slice(0,-6)+'/');
const screenshots = process.env.SCREENSHOT_DIR;
const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));
const publicFiles = (await readdir(publicDirectory, { recursive: true, withFileTypes: true }))
  .filter(file => file.isFile())
  .map(file => pathToFileURL('/' + relative(publicDirectory, join(file.parentPath, file.name))).pathname);
if (screenshots) await mkdir(screenshots, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
  for (const [device, options] of [
    ['escritorio', { viewport: { width: 1440, height: 900 } }],
    ['movil', devices['iPhone 13']],
  ]) {
    const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    const destinations = new Map();
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(origin.href) && response.status() >= 400 && !response.url().endsWith('/404.html')) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin.origin ? route.continue() : route.abort();
    });
    for (const route of routes) {
      const response = await page.goto(new URL(route, origin).href);
      assert(response && (response.ok() || route === '/404.html' && response.status() === 404), route);
      assert(await page.locator('main').isVisible(), route);
      const rendered = await page.evaluate(() => ({
        overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        broken: [...document.images].filter(img => img.offsetWidth && img.complete && !img.naturalWidth).map(img => img.getAttribute('src')),
        urls: [...document.querySelectorAll('a[href], img[src], [style*="background-image"]')].flatMap(node =>
          node instanceof HTMLAnchorElement ? [node.getAttribute('href')]
            : node instanceof HTMLImageElement ? [node.getAttribute('src')]
              : [...node.style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1])),
        ids: [...document.querySelectorAll('[id]')].map(node => node.id),
      }));
      assert(rendered.overflow <= 1, `${device} ${route} desborda ${rendered.overflow}px`);
      assert.deepEqual(rendered.broken, [], `${device} ${route} tiene imágenes rotas`);
      destinations.set(route, rendered);
      const home = await page.locator('#menu-principal a', { hasText: /^INICIO$/ }).getAttribute('href');
      for (const area of ['.site-header', '.site-footer']) {
        const logo = page.locator(area).getByRole('link', { name: 'Inicio de Fundación Queltehue' });
        assert.equal(await logo.getAttribute('href'), home, `${route} ${area}: logo e Inicio deben coincidir`);
      }
      if (route === '/') {
        const hero = page.locator('.carousel--background .slide:not([hidden]) img');
        const background = await hero.evaluate(img => ({ decoded: img.naturalWidth, height: img.getBoundingClientRect().height }));
        assert(background.decoded > 0 && background.height >= 100, `${device}: cabecera visible con foto`);
        assert(await page.evaluate(() => document.fonts.check('700 32px "Libre Franklin Variable"')));
        if (device === 'movil') {
          const overlaps = await page.locator('.site-header--home').evaluate(header => {
            const subtitle = header.querySelector('section:first-of-type .block-text');
            const stripe = header.querySelector('section:nth-of-type(2)');
            return subtitle.getBoundingClientRect().bottom > stripe.getBoundingClientRect().top;
          });
          assert.equal(overlaps, false, 'El separador no tapa el subtítulo móvil');
        }
        if (screenshots) await page.screenshot({ path: `${screenshots}/${device}-portada.png` });
      }
      if (screenshots && ['/', '/somos-queltehue/', '/servicios/', '/funciones-de-circo/', '/historia/'].includes(route)) {
        await page.screenshot({ path: `${screenshots}/${device}-${route === '/' ? 'inicio' : route.split('/')[1]}.png`, fullPage: true });
      }
    }
    await page.goto(new URL('/servicios/', origin).href);
    await page.locator('.site-header .block-imageframe a').click();
    await page.waitForURL(origin.href);
    const checked = new Set();
    for (const [route, rendered] of destinations) {
      for (const href of rendered.urls.filter(Boolean)) {
        const target = new URL(href, new URL(route, origin));
        if (target.origin !== origin.origin) continue;
        const samePage = destinations.get(target.pathname);
        if (samePage && target.hash && target.hash !== '#') {
          assert(samePage.ids.includes(decodeURIComponent(target.hash.slice(1))), `${route} → ${href}`);
        }
        if (checked.has(target.pathname) || samePage) continue;
        const response = await context.request.head(target.href);
        assert(response.ok(), `${route} → ${href}: ${response.status()}`);
        checked.add(target.pathname);
      }
    }
    for (const path of publicFiles) {
      if (checked.has(path)) continue;
      const response = await context.request.head(new URL(path, origin).href);
      assert(response.ok(), `${path}: ${response.status()}`);
      checked.add(path);
    }
    await page.goto(new URL('/', origin).href);
    const menu = page.getByRole('navigation', { name: 'Menú principal' });
    if (device === 'movil') {
      await menu.getByRole('button', { name: 'Abrir menú' }).click();
      assert.equal(await menu.locator('button').getAttribute('aria-expanded'), 'true');
    }
    await menu.getByRole('link', { name: 'QUELTEHUE', exact: true }).click();
    await page.waitForURL('**/somos-queltehue/');
    const mission = page.getByText('Misión', { exact: true });
    await mission.click();
    assert(await mission.locator('..').getAttribute('open') !== null);
    const profile = page.locator('[data-dialog]').first();
    await profile.click();
    const dialog = page.getByRole('dialog');
    assert(await dialog.isVisible());
    await dialog.getByRole('button', { name: 'Cerrar' }).click();
    assert.equal(await dialog.count(), 0);

    await page.goto(new URL('/funciones-de-circo/', origin).href);
    const carousel = page.locator('[data-carousel]').filter({ visible: true }).first();
    const before = await carousel.locator('.carousel-position').textContent();
    await carousel.getByRole('button', { name: 'Imagen siguiente' }).click();
    assert.notEqual(await carousel.locator('.carousel-position').textContent(), before);
    if (device === 'movil') {
      const start = await carousel.locator('.carousel-position').textContent();
      await carousel.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await carousel.boundingBox();
      const point = { x: x + width * .75, y: Math.max(20, Math.min(750, y + height / 2)) };
      const touch = await context.newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: point.x - 120 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await touch.detach();
      assert.notEqual(await carousel.locator('.carousel-position').textContent(), start);
    }

    await page.goto(new URL('/#contacto', origin).href);
    assert(await page.locator('#contacto').isVisible());
    const contact = page.locator('[data-contact]');
    assert.equal(await contact.evaluate(form => form.checkValidity()), false);
    await contact.getByLabel('Nombre').fill('Prueba de navegador');
    await contact.getByLabel('Correo').fill('prueba@example.com');
    await contact.getByLabel('Mensaje').fill('Mensaje de prueba');
    assert(await contact.evaluate(form => form.checkValidity()));

    await page.goto(new URL('/?s=circo', origin).href);
    await page.waitForURL('**/buscar/?s=circo');
    assert(await page.locator('[data-result]:visible').count() > 0);
    await page.goto(new URL('/home/', origin).href);
    await page.waitForURL(url => url.pathname === '/');
    assert.deepEqual(errors, []);
    console.log(`${device}: ${routes.length} páginas, ${checked.size} recursos o destinos adicionales e interacciones verificados`);
    await context.close();
  }
} finally {
  await browser.close();
}
