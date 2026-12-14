import crypto from 'node:crypto';
import { record } from './store.js';

export const APP_SECRET = process.env.APP_SECRET || 'demo-secret';
export const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'demo-verify';

export const sign = raw => 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');

export function validSignature(raw, header = '') {
  const a = Buffer.from(sign(raw)), b = Buffer.from(header);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// MOCK sender: nothing leaves this machine.
export async function sendMessage(phone, text) {
  record(phone, 'out', text);
}
