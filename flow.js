import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import { classify } from './intent.js';
import { TEMPLATES } from './rules.js';
import { find, record } from './store.js';
import { sendMessage } from './whatsapp.js';

const message = z.object({ phone: z.string(), text: z.string() });
const classified = message.extend({ intent: z.string(), source: z.string() });

const understand = createStep({
  id: 'understand',
  inputSchema: message,
  outputSchema: classified,
  execute: async ({ inputData }) => ({ ...inputData, ...(await classify(inputData.text)) }),
});

const act = createStep({
  id: 'act',
  inputSchema: classified,
  outputSchema: z.object({ intent: z.string(), reply: z.string().nullable() }),
  execute: async ({ inputData: { phone, text, intent, source } }) => {
    const contact = find(phone);
    record(phone, 'in', text, { intent, source });
    // Silent if unknown number, or already opted out / with a human (opt-out is still honored).
    if (!contact || contact.optedOut || (contact.handedOff && intent !== 'opt_out'))
      return { intent, reply: null };
    if (intent === 'opt_out') contact.optedOut = true;
    if (intent === 'human' || intent === 'paid') contact.handedOff = true;
    if (intent === 'promise') { contact.promise = true; contact.handedOff = true; }
    const reply = TEMPLATES[intent](contact);
    await sendMessage(phone, reply);
    return { intent, reply };
  },
});

export const inboundFlow = createWorkflow({
  id: 'inbound-message',
  inputSchema: message,
  outputSchema: act.outputSchema,
}).then(understand).then(act).commit();

export async function handleInbound(input) {
  const run = await inboundFlow.createRun();
  const res = await run.start({ inputData: input });
  if (res.status !== 'success') throw res.error ?? new Error('workflow failed');
  return res.result;
}
