// Deterministic compliance rules. The LLM never decides whether, when or what we send.
export const WINDOW = { start: 8, end: 21, timeZone: 'America/Mexico_City' };
const DAY = 24 * 60 * 60 * 1000;

export function canSendTemplate(contact, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', hourCycle: 'h23', timeZone: WINDOW.timeZone,
  }).format(now));
  if (contact.optedOut) return { ok: false, reason: 'opted out' };
  if (contact.handedOff) return { ok: false, reason: 'handled by a human' };
  if (hour < WINDOW.start || hour >= WINDOW.end) return { ok: false, reason: 'outside contact hours' };
  if (contact.lastTemplateAt && now - contact.lastTemplateAt < DAY)
    return { ok: false, reason: 'already contacted in the last 24h' };
  return { ok: true };
}

const money = n => `$${n.toLocaleString('en-US')} MXN`;

// Fixed, pre-approved texts: amounts come from the database, never from the model.
export const TEMPLATES = {
  reminder: c => `Hi ${c.name}, this is a reminder about your account: balance ${money(c.balance)}, ${c.daysPastDue} days past due. Reply BALANCE, PAY, AGENT or STOP.`,
  balance: c => `Your current balance is ${money(c.balance)} (${c.daysPastDue} days past due).`,
  promise: () => 'Thanks. We noted your intention to pay. An agent will confirm the date and method.',
  paid: () => 'Thanks. An agent will verify your payment.',
  human: () => 'Understood. A person from our team will follow up with you.',
  opt_out: () => 'You will not receive more messages from us.',
  unknown: () => 'You can reply BALANCE, PAY, AGENT or STOP.',
};
