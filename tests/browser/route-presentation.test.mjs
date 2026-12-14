import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// The standalone router does not install a browser runner. Use the website's
// Playwright and the sibling Core's production build for this cross-package check.
const playwright = process.env.KOPPAJS_PLAYWRIGHT_MODULE;
const coreBundle = process.env.KOPPAJS_CORE_BUNDLE;

for (const width of [390, 1440]) {
  test(
    `keeps the previous page through multiple Core render batches at ${width}px`,
    { timeout: 15_000 },
    async () => {
      assert.ok(playwright && coreBundle, "Set KOPPAJS_PLAYWRIGHT_MODULE and KOPPAJS_CORE_BUNDLE.");
      const [{ chromium }, core, router] = await Promise.all([
        import(pathToFileURL(resolve(playwright)).href),
        readFile(coreBundle, "utf8"),
        readFile(new URL("../../dist/index.js", import.meta.url), "utf8"),
      ]);
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const origin = "http://route-presentation.test";
        await page.route(`${origin}/**`, async (request) => {
          const path = new URL(request.request().url()).pathname;
          if (path === "/core.js" || path === "/router.js") {
            await request.fulfill({
              contentType: "text/javascript",
              body: path === "/core.js" ? core : router,
            });
          } else {
            await request.fulfill({
              contentType: "text/html",
              body: `<!doctype html><style>
              body { margin: 0 }
              main h1 { margin: 0; height: 240px }
              route-old, route-new { display: block }
            </style><main></main><footer>Footer</footer>`,
            });
          }
        });
        await page.goto(origin);
        const data = await page.evaluate(async () => {
          const [{ Core, whenComponentTreeReady }, { KoppajsRouter, KOPPAJS_ROUTE_CHANGE_EVENT }] =
            await Promise.all([import("/core.js"), import("/router.js")]);
          Core.take({ template: "<h1>Old</h1>", script: "{}", style: "" }, "route-old");
          const itemCount = 125;
          const template = `<h1>New</h1>${"<span>{{ label }}</span>".repeat(itemCount)}`;
          Core.take({ template, script: "{ state: { label: 'ready' } }", style: "" }, "route-new");
          Core();
          const outlet = document.querySelector("main");
          const footer = document.querySelector("footer");
          const route = (path, componentTag) => ({
            path,
            componentTag,
            title: path,
            description: path,
          });
          const instance = new KoppajsRouter({
            outlet,
            routes: [route("/", "route-old"), route("/new", "route-new")],
            presentation: { waitUntilReady: whenComponentTreeReady },
          });
          const nextRouteChange = () =>
            new Promise((resolve) =>
              window.addEventListener(KOPPAJS_ROUTE_CHANGE_EVENT, resolve, { once: true }),
            );
          const initial = nextRouteChange();
          instance.init();
          await initial;
          const old = outlet.firstElementChild;
          const sample = () => {
            const visible = [...outlet.children].filter(
              (element) => getComputedStyle(element).opacity !== "0",
            );
            return {
              page: visible.map((element) => element.querySelector("h1")?.textContent).join(","),
              oldConnected: old.isConnected,
              height: outlet.offsetHeight,
              footerTop: footer.getBoundingClientRect().top,
            };
          };
          const baseline = sample();
          const samples = [];
          let frameId;
          const presented = nextRouteChange();
          // Schedule observation ahead of the renderer's subsequent batch callbacks.
          frameId = requestAnimationFrame(function tick() {
            samples.push(sample());
            frameId = requestAnimationFrame(tick);
          });
          instance.navigate("/new", { scroll: false });
          const candidate = outlet.lastElementChild;
          await presented;
          cancelAnimationFrame(frameId);
          const final = sample();
          const renderedItems = [...candidate.querySelectorAll("span")].filter(
            (item) => item.textContent === "ready",
          ).length;
          return {
            baseline,
            samples,
            final,
            renderedItems,
            itemCount,
            sameHost: candidate === outlet.firstElementChild,
          };
        });
        assert.deepEqual(data.baseline, {
          page: "Old",
          oldConnected: true,
          height: 240,
          footerTop: 240,
        });
        assert.ok(
          data.samples.length >= 2,
          `Expected at least two batch frames, got ${data.samples.length}`,
        );
        for (const sample of data.samples) assert.deepEqual(sample, data.baseline);
        assert.equal(data.final.page, "New");
        assert.equal(data.final.oldConnected, false);
        assert.equal(data.renderedItems, data.itemCount);
        assert.equal(data.sameHost, true);
        console.log(
          `${width}px: ${data.samples.length} pending frames retained Old at 240px; ${data.renderedItems} items presented`,
        );
      } finally {
        await browser.close();
      }
    },
  );
}
