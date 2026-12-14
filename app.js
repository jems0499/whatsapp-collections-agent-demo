import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { handleInbound } from './flow.js';
import { canSendTemplate, TEMPLATES } from './rules.js';
import * as store from './store.js';
import { sendMessage, sign, validSignature, VERIFY_TOKEN } from './whatsapp.js';

const json = (res, code, body) =>
  res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));

async function body(req) {
  const chunks = []; let size = 0;
  for await (const c of req) {
    if ((size += c.length) > 1e6) throw new Error('payload too large');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString();
}

async function processWebhook(payload) {
  const messages = payload.entry?.flatMap(e => e.changes ?? [])
    .flatMap(c => c.value?.messages ?? []) ?? [];
  for (const m of messages) {
    if (m.type !== 'text' || store.seen.has(m.id)) continue; // Meta may redeliver
    store.seen.add(m.id);
    await handleInbound({ phone: m.from, text: m.text.body.slice(0, 500) });
  }
}

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const route = `${req.method} ${url.pathname}`;
    if (route === 'GET /webhook') {
      const q = url.searchParams;
      return q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === VERIFY_TOKEN
        ? res.end(q.get('hub.challenge')) : json(res, 403, { error: 'bad token' });
    }
    if (route === 'POST /webhook') {
      const raw = await body(req);
      if (!validSignature(raw, req.headers['x-hub-signature-256']))
        return json(res, 401, { error: 'bad signature' });
      await processWebhook(JSON.parse(raw));
      return json(res, 200, { ok: true });
    }
    // Simulator-only endpoints below. JSON content type required (blocks cross-site form posts).
    if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json'))
      return json(res, 415, { error: 'json only' });
    if (route === 'POST /sim/message') {
      const { phone, text } = JSON.parse(await body(req));
      const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [
        { id: `sim-${crypto.randomUUID()}`, from: phone, type: 'text', text: { body: text } },
      ] } }] }] });
      // Goes through the real signed webhook, same as an external call would.
      const r = await fetch(`http://127.0.0.1:${server.address().port}/webhook`, {
        method: 'POST', headers: { 'x-hub-signature-256': sign(raw) }, body: raw,
      });
      return json(res, r.status, await r.json());
    }
    if (route === 'POST /sim/campaign') {
      const { hour } = JSON.parse(await body(req));
      const h = Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : 10;
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
      const now = new Date(`${day}T${String(h).padStart(2, '0')}:00:00-06:00`);
      const results = [];
      for (const c of store.contacts) {
        const check = canSendTemplate(c, now);
        if (check.ok) { c.lastTemplateAt = now; await sendMessage(c.phone, TEMPLATES.reminder(c)); }
        results.push({ name: c.name, ...check });
      }
      return json(res, 200, results);
    }
    if (route === 'POST /sim/reset') { store.reset(); return json(res, 200, { ok: true }); }
    if (route === 'GET /state') return json(res, 200, { contacts: store.contacts, log: store.log });
    if (route === 'GET /')
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(await readFile(new URL('./index.html', import.meta.url)));
    json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(e.message);
    json(res, 400, { error: 'bad request' });
  }
});
