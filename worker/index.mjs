import policy from "./policy.json" with { type: "json" };

const email = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  /^[a-z0-9_%+-]+(?:\.[a-z0-9_%+-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
    value,
  ) &&
  value.split("@")[0].length <= 64;
const cap = 16384;
async function read(request) {
  if (+request.headers.get("content-length") > cap) throw RangeError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "",
    size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(raw + decoder.decode());
    if ((size += value.length) > cap) {
      void reader.cancel();
      throw RangeError();
    }
    raw += decoder.decode(value, { stream: true });
  }
}
async function timed(work, ms) {
  let timer;
  try {
    return await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new DOMException("Deadline", "TimeoutError")),
          ms,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export async function handle(request, env, verify = fetch, ms = 5000) {
  const origin = request.headers.get("origin");
  if (
    origin !== "https://" + policy.host &&
    origin !== "https://www." + policy.host
  )
    return new Response(null, { status: 403 });
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST",
    Vary: "Origin",
    "Cache-Control": "no-store",
  };
  const reply = (status) =>
    Response.json({ accepted: status === 202 }, { status, headers });
  if (new URL(request.url).pathname !== "/contact") return reply(404);
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405);
  if (
    !/^application\/json(?:;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  )
    return reply(415);
  if (
    !env.SECRET ||
    env.SECRET.includes("00000000000000000000") ||
    !email(env.TO) ||
    !email(env.FROM) ||
    !env.EMAIL ||
    !env.RATE ||
    !env.ONCE
  )
    return reply(503);
  try {
    if (
      !(
        await env.RATE.limit({
          key: request.headers.get("cf-connecting-ip") || "unknown",
        })
      ).success
    )
      return reply(429);
    let body;
    try {
      body = await timed(read(request), ms);
    } catch (e) {
      return reply(
        e instanceof RangeError ? 413 : e.name === "TimeoutError" ? 408 : 400,
      );
    }
    const fields = policy.short
      ? ["email", "website", "token"]
      : ["email", "website", "token", "name", "message"];
    if (
      !body ||
      Object.keys(body).length !== fields.length ||
      fields.some((k) => typeof body[k] !== "string")
    )
      return reply(400);
    const { email: visitor, website, token, name, message } = body;
    if (!email(visitor) || website || !token.trim() || token.length > 2048)
      return reply(400);
    if (
      !policy.short &&
      (!name.trim() ||
        name.length > 100 ||
        /[\r\n\0]/.test(name) ||
        !message.trim() ||
        message.length > 3000 ||
        message.includes("\0"))
    )
      return reply(400);
    const check = await verify(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({ secret: env.SECRET, response: token }),
        signal: AbortSignal.timeout(ms),
      },
    );
    if (!check.ok) return reply(502);
    const result = await check.json();
    if (
      result.success !== true ||
      result.hostname !== new URL(origin).hostname ||
      result.action !== policy.action
    )
      return reply(403);
    const key = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify([visitor, name, message])),
    );
    if (
      !(
        await env.ONCE.limit({ key: Array.from(new Uint8Array(key)).join("-") })
      ).success
    )
      return reply(409);
    const receipt = await timed(
      env.EMAIL.send({
        to: env.TO,
        from: env.FROM,
        replyTo: visitor,
        subject: "Contacto web · " + policy.host,
        text: policy.short
          ? "Solicitud de contacto: " + visitor
          : "Nombre: " + name + "\nCorreo: " + visitor + "\n\n" + message,
      }),
      ms,
    );
    return reply(receipt?.messageId ? 202 : 502);
  } catch (error) {
    return reply(error?.name === "TimeoutError" ? 504 : 502);
  }
}
export default { fetch: (request, env) => handle(request, env) };
