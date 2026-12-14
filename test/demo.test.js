import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../app.js';
import * as store from '../store.js';
import { sign } from '../whatsapp.js';

let base;
before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => server.close());
beforeEach(() => store.reset());

const ANA = '5215500000001';
const post = (path, body, headers = { 'content-type': 'application/json' }) =>
  fetch(base + path, { method: 'POST', headers, body: JSON.stringify(body) });
const say = text => post('/sim/message', { phone: ANA, text });
const outbound = () => store.log.filter(m => m.direction === 'out');
const campaign = hour => post('/sim/campaign', { hour }).then(r => r.json());

test('verification handshake', async () => {
  const r = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=demo-verify&hub.challenge=42`);
  assert.equal(await r.text(), '42');
});
test('rejects unsigned webhook', async () => {
  assert.equal((await post('/webhook', {})).status, 401);
});
test('redelivered message is processed once', async () => {
  const p = { entry: [{ changes: [{ value: { messages: [{ id: 'x', from: ANA, type: 'text', text: { body: 'balance' } }] } }] }] };
  for (let i = 0; i < 2; i++) await post('/webhook', p, { 'x-hub-signature-256': sign(JSON.stringify(p)) });
  assert.equal(outbound().length, 1);
  assert.match(outbound()[0].text, /1,250/);
});
test('contact hours and 24h cap', async () => {
  assert.ok((await campaign(23)).every(r => !r.ok));
  assert.ok((await campaign(10)).every(r => r.ok));
  assert.ok((await campaign(11)).every(r => !r.ok));
});
test('opt-out blocks further messages', async () => {
  await say('STOP'); await say('balance');
  assert.equal(outbound().length, 1);
  assert.equal((await campaign(10))[0].reason, 'opted out');
});
test('dispute goes to a human and the bot goes quiet', async () => {
  await say('this debt is not mine'); await say('balance');
  assert.equal(outbound().length, 1);
  assert.ok(store.find(ANA).handedOff);
});
test('"cannot pay" is not recorded as a promise', async () => {
  await say("I can't pay");
  assert.ok(store.find(ANA).handedOff);
  assert.equal(store.find(ANA).promise, false);
});
