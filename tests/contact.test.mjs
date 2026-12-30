import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../worker/index.mjs";
import policy from "../worker/policy.json" with { type: "json" };
const origin = "https://" + policy.host;
const data = {
  email: "test@example.org",
  token: "fixture",
  website: "",
  ...(policy.short ? {} : { name: "Test", message: "Consulta" }),
};
const allow = { limit: async () => ({ success: true }) },
  deny = { limit: async () => ({ success: false }) };
const env = {
  SECRET: "fixture",
  FROM: "web@example.org",
  TO: "inbox@example.org",
  RATE: allow,
  ONCE: allow,
};
const verified = {
  success: true,
  hostname: policy.host,
  action: policy.action,
};
for (const [
  name,
  status,
  fields = {},
  config = {},
  result = {},
  source = origin,
] of [
  ["accepted", 202],
  ["missing", 400, { email: undefined }],
  ["format", 400, { email: "a@b" }],
  ["headers", 400, { email: "a@example.org\nb" }],
  ["trap", 400, { website: "spam" }],
  ["oversize", 413, { token: "a".repeat(17000) }],
  ["rate", 429, {}, { RATE: deny }],
  ["expired or replayed", 403, {}, {}, { success: false }],
  ["action", 403, {}, {}, { action: "other" }],
  ["hostname", 403, {}, {}, { hostname: "other.example" }],
  ["origin", 403, {}, {}, {}, "https://other.example"],
  ["config", 503, {}, { SECRET: "" }],
  ["provider", 502],
  ["timeout", 504],
  ["duplicate", 409, {}, { ONCE: deny }],
  ["relay", 400, { to: "someone@example.org" }],
  ["from", 400, { from: "someone@example.org" }],
  ...(policy.short
    ? []
    : [
        ["empty", 400, { message: " " }],
        ["long", 400, { message: "x".repeat(3001) }],
      ]),
])
  test(name, async () => {
    let sent = [];
    const request = new Request("https://worker.example/contact", {
      method: "POST",
      headers: { origin: source, "content-type": "application/json" },
      body: JSON.stringify({ ...data, ...fields }),
    });
    const response = await handle(
      request,
      {
        ...env,
        ...config,
        EMAIL: {
          async send(mail) {
            sent.push(mail);
            if (name === "provider") throw Error();
            if (name === "timeout") return new Promise(() => {});
            return { messageId: "fixture" };
          },
        },
      },
      async () => Response.json({ ...verified, ...result }),
      100,
    );
    assert.equal(response.status, status);
    assert.equal(sent.length, [202, 502, 504].includes(status) ? 1 : 0);
    if (sent.length) {
      assert.equal(sent[0].to, env.TO);
      assert.equal(sent[0].replyTo, data.email);
    }
  });
