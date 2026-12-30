import { chromium } from "playwright";
import { preview } from "astro";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import policy from "../worker/policy.json" with { type: "json" };
const executablePath =
  process.env.CHROME_BIN ||
  (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
const browser = await chromium.launch({ executablePath });
const server = await preview({ server: { host: "127.0.0.1", port: 4361 } });
const origin = "http://127.0.0.1:" + server.port;
try {
  for (const width of [1440, 390, 320, 640]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 640 ? 400 : 800 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(4500);
    let attempts = 0;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (
        url.origin === origin &&
        url.pathname === "/contact" &&
        req.method() === "POST"
      ) {
        attempts++;
        return route.fulfill({
          status: attempts === 1 ? 502 : 202,
          json: { accepted: attempts !== 1 },
        });
      }
      if (url.host === "challenges.cloudflare.com")
        return route.fulfill({
          contentType: "application/javascript",
          body: 'window.turnstile={render(el,p){this.cb=p.callback;this.cb("fixture");return "id"},reset(){this.cb("fixture2")}}',
        });
      if (url.origin !== origin || req.method() !== "GET") return route.abort();
      if (req.resourceType() !== "document") return route.continue();
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /data-endpoint(?:="[^"]*")? data-key(?:="[^"]*")?/,
        'data-endpoint="/contact" data-key="fixture"',
      );
      await route.fulfill({ response, body });
    });
    await page.goto(origin + "/");
    assert(await page.locator("h1").first().isVisible());
    await page.keyboard.press("Tab");
    assert(await page.evaluate(() => document.activeElement !== document.body));
    const menu = page.locator(".menu-toggle").first();
    if (await menu.isVisible()) {
      await menu.click();
      assert.equal(await menu.getAttribute("aria-expanded"), "true");
      await menu.click();
    }

    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    const form = page.locator("[data-contact]").first();
    if (await form.count()) {
      assert.equal(await form.evaluate((f) => f.checkValidity()), false);
      if (!policy.short) {
        await form.locator("[name=name]").fill("Prueba");
        await form.locator("textarea").fill("Contenido de prueba");
      }
      const mail = form.locator("[name=email]");
      await mail.fill("test@example.org");
      const send = form.locator("button[type=submit]");
      await send.click();
      await form.getByText(/proveedor/).waitFor();
      assert.equal(await mail.inputValue(), "test@example.org");
      if (!policy.short)
        assert.equal(
          await form.locator("textarea").inputValue(),
          "Contenido de prueba",
        );
      await send.click();
      await form.getByText(/Solicitud aceptada/).waitFor();
      assert.equal(await mail.inputValue(), "");
      assert.equal(attempts, 2);
    } else assert.fail("Falta formulario");
    assert.deepEqual(errors, []);
    await page.close();
  }
  const plain = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 800 },
  });
  await plain.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(origin + "/")
      ? r.continue()
      : r.abort(),
  );
  await plain.goto(origin);
  assert(await plain.locator("h1").first().isVisible());
  assert.equal(
    await plain.locator("form[data-contact]:not([method=post])").count(),
    0,
  );
  if (existsSync("tests/site.mjs")) {
    process.env.SITE_URL = origin;
    if (executablePath) process.env.CHROME_BIN = executablePath;
    await import("./site.mjs");
  }
  console.log("Navegación y contacto OK", policy.host);
} finally {
  await browser.close();
  await server.stop();
}
