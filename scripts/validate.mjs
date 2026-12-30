import { readdirSync, readFileSync, existsSync } from "node:fs";
import { parse } from "parse5";
import assert from "node:assert/strict";
import policy from "../worker/policy.json" with { type: "json" };
const site = "https://" + policy.host;
const files = readdirSync("dist", { recursive: true });
const read = (path) => readFileSync("dist/" + path, "utf8");
const sitemap = read("sitemap.xml");
const links = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) =>
  m[1].replace(/\/$/, ""),
);
assert(read("robots.txt").includes(site + "/sitemap.xml"));
assert(files.includes("404.html"));
const walk = (node) => [node, ...(node.childNodes ?? []).flatMap(walk)];
let forms = 0,
  ready = 0;
const failures = new Set();
for (const path of files) {
  assert(
    !/(^|\/)(\.env|\.git|node_modules|worker\/|package-lock|AGENTS\.md|.*\.(?:bak|sql|pem|old\.pdf)$)/i.test(
      path,
    ),
    path,
  );
  if (!path.endsWith(".html"))
    continue;
  const html = read(path);
  const nodes = walk(parse(html));
  const attr = (n, k) => n.attrs?.find((a) => a.name === k)?.value;
  const url = site + "/" + path.replace(/index\.html$/, "");
  const check = (ok, why) => {
    if (!ok) failures.add(path + " " + why);
  };
  check(
    !/localhost|127\.0\.0\.1|formsubmit\.co/i.test(html),
    "local/provider URL",
  );
  if (path === "home/index.html" && html.includes('http-equiv="refresh"'))
    continue;
  check(nodes.filter((n) => n.tagName === "h1").length === 1, "h1");
  check(
    nodes.some((n) => n.tagName === "title" && n.childNodes.length),
    "title",
  );
  check(
    nodes.some((n) => attr(n, "name") === "description" && attr(n, "content")),
    "description",
  );
  const canonical = attr(
    nodes.find((n) => attr(n, "rel") === "canonical") || {},
    "href",
  );
  check(
    canonical?.startsWith(site + "/") &&
      (path === "404.html" || canonical === url),
    "canonical",
  );
  check(
    nodes.some(
      (n) =>
        attr(n, "property") === "og:url" && attr(n, "content") === canonical,
    ),
    "og:url",
  );
  const json = nodes.filter((n) => attr(n, "type") === "application/ld+json");
  check(json.length > 0, "JSON-LD");
  for (const n of json) JSON.parse(n.childNodes[0].value);
  if (!["404.html", "buscar/index.html"].includes(path))
    check(links.includes(url.replace(/\/$/, "")), "sitemap");
  for (const n of nodes) {
    if (n.tagName === "img") check(attr(n, "alt") !== undefined, "alt");
    if (attr(n, "data-challenge") !== undefined) {
      forms++;
      if (attr(n, "data-endpoint") && attr(n, "data-key")) ready++;
      check(attr(n.parentNode, "method") === "post", "form method");
    }
    for (const k of ["src", "href"]) {
      const v = attr(n, k);
      if (!v || v.startsWith("#") || attr(n, "rel") === "canonical") continue;
      check(!/^javascript:/i.test(v), "unsafe URL");
      const u = new URL(v, url);
      if (u.origin !== site) continue;
      const local = "dist" + decodeURIComponent(u.pathname);
      check(
        existsSync(local) || existsSync(local + ".html"),
        "missing " + u.pathname,
      );
    }
  }
}

assert(forms > 0);
console.log({ forms, ready });
if (forms !== ready) {
  console.warn(
    "Contacto desactivado. Configurar y verificar recepción antes del lanzamiento.",
  );
  if (process.env.REQUIRE_CONTACT === "1")
    failures.add("contact configuration");
}
assert.deepEqual([...failures], []);
