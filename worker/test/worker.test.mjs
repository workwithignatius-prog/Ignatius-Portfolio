// Tests for the contact form's mail route. Resend and the lead sheet are replaced by stand-ins that
// record what they're sent. Run: node --test worker/test/*.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { handle } from "../src/index.js";
import { TOPICS, firstName, renderOwnerEmail, renderThankYouEmail } from "../src/email.js";

const here = new URL(".", import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, here), "utf8");

// The real settings: the [vars] in wrangler.toml, plus a stand-in Resend key.
const vars = Object.fromEntries(
  [...read("../wrangler.toml").split(/^\[vars\]$/m)[1].split(/^\[/m)[0].matchAll(/^(\w+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]]),
);
const env = { ...vars, RESEND_API_KEY: "re_test_key" };
const SHEET = "https://script.google.com/macros/s/test-deployment/exec";
const withSheet = { ...env, LEADS_SHEET_URL: SHEET };

let sent; // the emails "sent" in the current test
let reply; // how the stand-in Resend answers: (n) => [status, body] for the nth email
let saved; // the messages posted to the stand-in lead sheet
let sheetReply; // how the stand-in lead sheet answers: () => Response
let background; // work the Worker left running after it answered (ctx.waitUntil)
beforeEach(() => {
  sent = [];
  reply = (n) => [200, { id: `email-${n}` }];
  saved = [];
  sheetReply = () => Response.json({ ok: true });
  background = [];
  globalThis.fetch = async (url, init) => {
    if (url === SHEET) {
      saved.push({ headers: init.headers, ...JSON.parse(init.body) });
      return sheetReply();
    }
    assert.equal(url, "https://api.resend.com/emails");
    sent.push({ headers: init.headers, ...JSON.parse(init.body) });
    const [status, body] = reply(sent.length);
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
});

let ipCount = 0;
function post(body, { origin = "https://itsigni.com", ip = `203.0.113.${++ipCount}`, headers = {} } = {}) {
  return new Request("https://itsigni.com/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...(origin ? { Origin: origin } : {}), ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
const good = { name: "Priya Raman", email: "priya@example.com", link: "instagram.com/priya", topic: "A collaboration", message: "Hi!\n\nLoved the B-sides. Shall we make something?" };
// The emails as text a person reads: long words are split into inline blocks so they can wrap.
const joined = (html) => html.replace(/<span style="display:inline-block;[^"]*">([^<]*)<\/span>/g, "$1");
const ctx = { waitUntil: (task) => background.push(task) };
const call = async (request, settings = env, now) => {
  const res = await handle(request, settings, ctx, now);
  return { res, body: await res.json().catch(() => null) };
};

test("the form's topics match site/content.js", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("../../site/content.js"), sandbox);
  assert.deepEqual(TOPICS, [...sandbox.window.PORTFOLIO.contactTopics],
    "The topics in worker/src/email.js differ from contactTopics in site/content.js: update TOPICS in worker/src/email.js to match.");
});

test("a good message emails you, then thanks the visitor", async () => {
  const { res, body } = await call(post(good));
  assert.equal(res.status, 200);
  assert.deepEqual(body, { success: true, confirmation: true });
  assert.equal(sent.length, 2);

  const [owner, thanks] = sent;
  assert.equal(owner.headers.Authorization, "Bearer re_test_key");
  assert.equal(owner.from, "itsigni <no-reply@itsigni.com>");
  assert.deepEqual(owner.to, ["hello@itsigni.com"]);
  assert.equal(owner.reply_to, "priya@example.com");
  assert.equal(owner.subject, "New message from Priya Raman: A collaboration");
  assert.match(owner.html, /Loved the B-sides/);
  assert.match(owner.html, /href="https:\/\/instagram\.com\/priya"/);
  assert.match(owner.text, /From: Priya Raman <priya@example\.com>/);

  assert.equal(thanks.from, "itsigni <no-reply@itsigni.com>");
  assert.deepEqual(thanks.to, ["priya@example.com"]);
  assert.equal(thanks.reply_to, "hello@itsigni.com");
  assert.equal(thanks.subject, "Thanks for reaching out, Priya!");
  assert.match(thanks.html, /Thanks, Priya!/);
  assert.match(thanks.html, /A collaboration/);
  assert.match(thanks.text, /You wrote about: A collaboration/);
});

test("the thank-you never repeats the visitor's message or link", async () => {
  await call(post({ ...good, message: "Buy cheap things at spam.example now", link: "spam.example/deal" }));
  const thanks = sent[1];
  for (const part of [thanks.html, thanks.text, thanks.subject]) {
    assert.doesNotMatch(part, /spam\.example|cheap things/);
  }
});

test("names that aren't names aren't repeated back", async () => {
  await call(post({ ...good, name: "www.spam.example Deals" }));
  const thanks = sent[1];
  assert.equal(thanks.subject, "Thanks for reaching out!");
  assert.match(thanks.html, /Thanks for writing!/);
  assert.doesNotMatch(thanks.html + thanks.text, /spam\.example/);
  assert.equal(firstName("priya"), "Priya");
  assert.equal(firstName("O'Neil Smith"), "O'Neil");
  assert.equal(firstName("Zoë"), "Zoë");
  assert.equal(firstName("அருண் குமார்"), "அருண்");
  assert.equal(firstName("https://x.example"), "");
});

test("a topic that isn't one of the form's choices stays out of the thank-you", async () => {
  await call(post({ ...good, topic: "Visit spam.example" }));
  assert.match(sent[0].subject, /: Visit spam\.example$/);
  assert.doesNotMatch(sent[1].html + sent[1].text, /spam\.example|You wrote about/);
  assert.doesNotMatch(renderThankYouEmail({ name: "Priya", topic: "Nope" }).html, /You wrote about/);
});

test("line breaks can't sneak into the email headers", async () => {
  await call(post({ ...good, name: "Priya\r\nBcc: victim@example.com", topic: "Music\nX-Evil: 1" }));
  assert.equal(sent[0].subject, "New message from Priya Bcc: victim@example.com: Music X-Evil: 1");
  assert.doesNotMatch(sent[0].subject, /[\r\n]/);
});

test("the message is shown as text, never as HTML", async () => {
  await call(post({ ...good, message: `<script>alert(1)</script><img src=x onerror=alert(2)> "quoted" & more` }));
  const html = joined(sent[0].html);
  assert.doesNotMatch(html, /<script>|<img src=x/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&quot;quoted&quot; &amp; more/);
});

test("both emails hold their shape in strict email apps like Zoho", () => {
  const owner = renderOwnerEmail({ ...good, name: "Venkateshwaran Subramaniam", message: `My reel: https://www.behance.net/gallery/123456789/A-Very-Long-Project-Name-Here. Thoughts?` });
  const thanks = renderThankYouEmail({ name: "Venkateshwaran", topic: "Music" });
  for (const { html } of [owner, thanks]) {
    assert.doesNotMatch(html, /rgba\(|word-break|text-decoration-color/, "Zoho drops these");
  }
  // The Reply button keeps the @ as typed: Zoho breaks a mailto link whose @ is encoded.
  assert.match(owner.html, /href="mailto:priya@example\.com\?subject=Re%3A%20A%20collaboration"/);
  // A long link in the message is clickable and can break across lines.
  assert.match(owner.html, /<a href="https:\/\/www\.behance\.net\/gallery\/123456789\/A-Very-Long-Project-Name-Here" [^>]*><span style="display:inline-block;text-decoration:underline;">https:\/\/www\.<\/span><span style="display:inline-block;text-decoration:underline;">behance\.net\/<\/span>/);
  assert.match(joined(owner.html), />https:\/\/www\.behance\.net\/gallery\/123456789\/A-Very-Long-Project-Name-Here<\/a>/);
  assert.doesNotMatch(owner.html, /<wbr>|\u200b/, "Zoho strips <wbr>, and invisible characters would break a copied address");
  assert.match(joined(owner.html), /Here<\/a>\. Thoughts\?/, "the full stop after a link isn't part of it");
  // Long names get a smaller headline with soft hyphens.
  assert.match(thanks.html, /font:800 24px\/1\.05 [^>]*>Thanks, Venkates&shy;hwaran!<\/h1>/);
  assert.match(renderThankYouEmail({ name: "Priya", topic: "Music" }).html, /font:800 32px[^>]*>Thanks, Priya!</);
  assert.match(renderOwnerEmail({ ...good, name: "Priya Raman" }).html, /font:800 36px[^>]*>Priya Raman</);
});

test("a link that isn't a web address is shown but not linked", async () => {
  await call(post({ ...good, link: "javascript:alert(1)" }));
  assert.doesNotMatch(sent[0].html, /href="javascript:/);
  assert.match(joined(sent[0].html), /javascript:alert\(1\)/);
});

test("missing or bad fields are explained, and nothing is sent", async () => {
  const cases = [
    [{ ...good, name: "  " }, "name", /add your name/],
    [{ ...good, name: "x".repeat(81) }, "name", /under 80/],
    [{ ...good, email: "priya@" }, "email", /check your email/],
    [{ ...good, email: "priya@example" }, "email", /check your email/],
    [{ ...good, email: "pri..ya@example.com" }, "email", /check your email/],
    [{ ...good, email: "Priya <priya@example.com>" }, "email", /check your email/],
    [{ ...good, link: "x".repeat(201) }, "link", /shorten/],
    [{ ...good, message: " \n " }, "message", /short message/],
    [{ ...good, message: "x".repeat(5001) }, "message", /under 5,000/],
    [{ ...good, name: ["Priya"] }, "name", /add your name/],
  ];
  for (const [form, field, message] of cases) {
    const { res, body } = await call(post(form));
    assert.equal(res.status, 400, JSON.stringify(form).slice(0, 80));
    assert.equal(body.field, field);
    assert.match(body.message, message);
  }
  assert.equal(sent.length, 0);
});

test("a bot that fills the hidden field is told it worked, and nothing is sent", async () => {
  const { res, body } = await call(post({ ...good, _gotcha: "http://spam.example" }));
  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(sent.length, 0);
});

test("only itsigni.com pages can send the form", async () => {
  for (const origin of ["https://evil.example", "https://itsigni.com.evil.example", ""]) {
    const { res } = await call(post(good, { origin }));
    assert.equal(res.status, 403, origin || "(no origin)");
  }
  assert.equal((await call(post(good, { origin: "https://www.itsigni.com" }))).res.status, 200);
  const preflight = await handle(new Request("https://itsigni.com/api/contact", { method: "OPTIONS", headers: { Origin: "https://itsigni.com" } }), env);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "https://itsigni.com");
  const stranger = await handle(new Request("https://itsigni.com/api/contact", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }), env);
  assert.equal(stranger.status, 403);
});

test("other methods, unreadable bodies and huge bodies are turned away", async () => {
  const get = await handle(new Request("https://itsigni.com/api/contact", { headers: { Origin: "https://itsigni.com" } }), env);
  assert.equal(get.status, 405);
  assert.equal((await call(post("not json"))).res.status, 400);
  assert.equal((await call(post("[1,2]"))).res.status, 400);
  assert.equal((await call(post({ ...good, message: "x".repeat(40000) }))).res.status, 413);
  assert.equal(sent.length, 0);
});

test("without the Resend key it says so instead of failing quietly", async () => {
  const res = await handle(post(good), { ...env, RESEND_API_KEY: "" });
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "not_configured");
});

test("if Resend refuses your copy, the form is told it failed (so the site can use its backup)", async () => {
  reply = () => [403, { statusCode: 403, name: "validation_error", message: "The itsigni.com domain is not verified." }];
  const { res, body } = await call(post(good));
  assert.equal(res.status, 502);
  assert.deepEqual(body, { success: false, message: "Your message couldn't be sent just now.", code: "validation_error" });
  assert.equal(sent.length, 1, "no thank-you when your copy failed");
});

test("if only the thank-you fails, the message still counts as sent", async () => {
  reply = (n) => (n === 1 ? [200, { id: "ok" }] : [422, { name: "validation_error", message: "Invalid `to` field." }]);
  const { res, body } = await call(post(good));
  assert.equal(res.status, 200);
  assert.deepEqual(body, { success: true, confirmation: false });
});

test("a busy Resend gets one retry", async () => {
  reply = (n) => (n === 1 ? [429, { name: "rate_limit_exceeded" }] : [200, { id: `email-${n}` }]);
  const { body } = await call(post(good));
  assert.deepEqual(body, { success: true, confirmation: true });
  assert.equal(sent.length, 3);
});

test("one visitor can send 3 messages in 10 minutes", async () => {
  const ip = "198.51.100.7";
  for (let i = 0; i < 3; i++) assert.equal((await call(post(good, { ip }))).res.status, 200);
  const { res, body } = await call(post(good, { ip }));
  assert.equal(res.status, 429);
  assert.match(body.message, /wait a few minutes, or email hello@itsigni\.com/);
  assert.equal(res.headers.get("Retry-After"), "600");
  assert.equal((await call(post(good, { ip: "198.51.100.8" }))).res.status, 200, "other visitors aren't affected");
  const later = await handle(post(good, { ip }), env, ctx, Date.now() + 11 * 60 * 1000);
  assert.equal(later.status, 200, "the limit wears off");
});

/* ---------- The lead sheet ---------- */

test("with a lead sheet set up, each message is saved there too, in the background", async () => {
  const { res, body } = await call(post(good), withSheet, Date.UTC(2026, 11, 23, 10, 30));
  assert.equal(res.status, 200);
  assert.deepEqual(body, { success: true, confirmation: true });
  assert.equal(sent.length, 2, "both emails still go");
  assert.equal(background.length, 1);
  assert.equal(await background[0], true);
  const [{ headers, ...lead }] = saved;
  assert.equal(headers["Content-Type"], "application/json");
  assert.deepEqual(lead, {
    sentAt: "2026-12-23T10:30:00.000Z",
    name: "Priya Raman",
    email: "priya@example.com",
    link: "instagram.com/priya",
    topic: "A collaboration",
    message: "Hi!\n\nLoved the B-sides. Shall we make something?",
    linkUrl: "https://instagram.com/priya",
  });

  await call(post({ ...good, link: "javascript:alert(1)" }), withSheet);
  assert.equal(saved[1].link, "javascript:alert(1)");
  assert.equal(saved[1].linkUrl, "", "only web addresses become links");
});

test("the visitor's reply doesn't wait for the lead sheet", async () => {
  let answer;
  sheetReply = () => new Promise((resolve) => { answer = resolve; });
  const { res } = await call(post(good), withSheet);
  assert.equal(res.status, 200);
  assert.equal(saved.length, 1, "the sheet was already asked");
  answer(Response.json({ ok: true }));
  assert.equal(await background[0], true);
});

test("if the lead sheet fails, the form still works and the log says why, without the message", async () => {
  const signIn = () => {
    const res = new Response("<html>Sign in</html>", { headers: { "Content-Type": "text/html" } });
    Object.defineProperty(res, "url", { value: "https://accounts.google.com/v3/signin/identifier?continue=x" });
    return res;
  };
  const cases = [
    [() => Response.json({ ok: false, error: "not_set_up" }), { event: "sheet_error", status: 200, code: "not_set_up" }],
    [() => Response.json({ ok: false, error: "failed", detail: "Service Spreadsheets failed" }), { event: "sheet_error", status: 200, code: "failed", detail: "Service Spreadsheets failed" }],
    [signIn, { event: "sheet_error", status: 200, code: "sign_in_required" }],
    [() => new Response("<html>Oops</html>", { status: 500 }), { event: "sheet_error", status: 500, code: "unexpected_reply" }],
    [() => Response.json(null), { event: "sheet_error", status: 200, code: "unexpected_reply" }],
    [() => { throw new TypeError("fetch failed"); }, { event: "sheet_unreachable", error: "TypeError" }],
  ];
  const logs = [];
  const log = console.log;
  console.log = (line) => logs.push(line);
  try {
    for (const [answer, expected] of cases) {
      sheetReply = answer;
      background = [];
      const { res, body } = await call(post(good), withSheet);
      assert.equal(res.status, 200);
      assert.deepEqual(body, { success: true, confirmation: true });
      assert.equal(await background[0], false);
      assert.deepEqual(JSON.parse(logs.at(-1)), expected);
    }
  } finally {
    console.log = log;
  }
  assert.doesNotMatch(logs.join("\n"), /script\.google|test-deployment|Priya|priya@|B-sides|instagram/);
});

test("a message is saved even when your email fails, but never for bots, bad forms or floods", async () => {
  reply = () => [403, { name: "validation_error", message: "The itsigni.com domain is not verified." }];
  assert.equal((await call(post(good), withSheet)).res.status, 502, "the site then sends it through its backup");
  assert.equal(saved.length, 1);

  reply = (n) => [200, { id: `email-${n}` }];
  await call(post({ ...good, _gotcha: "http://spam.example" }), withSheet);
  await call(post({ ...good, email: "priya@" }), withSheet);
  const ip = "198.51.100.20";
  for (let i = 0; i < 4; i++) await call(post(good, { ip }), withSheet);
  assert.equal(saved.length, 1 + 3, "only the 3 messages the limit lets through");
});

test("without a lead sheet, messages only go to Resend", async () => {
  await call(post(good));
  assert.equal(sent.length, 2);
  assert.equal(saved.length, 0);
  assert.equal(background.length, 0);
});
