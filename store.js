// In-memory store with FICTIONAL data only.
const seed = () => [
  { phone: '5215500000001', name: 'Ana Demo', balance: 1250, daysPastDue: 95 },
  { phone: '5215500000002', name: 'Luis Sample', balance: 3480, daysPastDue: 120 },
  { phone: '5215500000003', name: 'Marta Test', balance: 890, daysPastDue: 101 },
].map(c => ({ ...c, optedOut: false, handedOff: false, lastTemplateAt: null, promise: false }));

export let contacts = seed();
export let log = [];
export const seen = new Set();
export const find = phone => contacts.find(c => c.phone === phone);
export const record = (phone, direction, text, meta = {}) =>
  log.push({ phone, direction, text, ...meta });
export function reset() { contacts = seed(); log = []; seen.clear(); }
