# WhatsApp collections agent (demo)

A Mastra workflow that handles inbound WhatsApp replies for a collections use case.
**Demo only:** all data is fictional, sending is mocked, and nothing is connected to Meta.

## Run (Node 22+)

    npm install
    npm start        # http://localhost:3000
    npm test

## How it works

    signed webhook -> dedupe -> [understand] -> [act] -> mock send
                                 Mastra workflow

- Webhook follows the WhatsApp Cloud API shape: verify token and `X-Hub-Signature-256`.
- Intent: keyword rules first; optionally an LLM for anything they miss. Without one, the demo is fully rule-based.
- The model only returns a label. Code decides what is sent, using fixed texts and database amounts.
- Guardrails: opt-out, human handoff, contact hours, one reminder per 24h.

## Optional local LLM (OpenAI-compatible, e.g. Ollama)

    LLM_URL=http://localhost:11434/v1 LLM_MODEL=qwen3 npm start

## Not production ready

In-memory storage, no real Meta sending or template approval, no queue or retries, simulator endpoints are unauthenticated (server binds to localhost only).
