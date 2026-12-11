// SERV Reasoning client (OpenServ). The API is OpenAI-compatible:
// POST https://inference-api.openserv.ai/v1/chat/completions with a catalog
// model ID (there is no user-created graph ID — SERV builds its reasoning
// graph internally per request). A system prompt is required on every
// request. Without SERV_API_KEY the client runs in MOCK mode and never
// touches the network.

const ENDPOINT = 'https://inference-api.openserv.ai/v1/chat/completions';
export const DEFAULT_SERV_MODEL = 'gpt-5.4-mini';

export function createServClient(env = process.env) {
  const apiKey = env.SERV_API_KEY || null;
  const model = env.SERV_MODEL || DEFAULT_SERV_MODEL;
  const live = Boolean(apiKey);
  return {
    mode: live ? 'live' : 'mock',
    model,
    async verdict(payment) {
      if (!live) return mockVerdict(payment);
      let res;
      try {
        res = await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            max_tokens: 200,
            messages: [
              {
                role: 'system',
                content:
                  'You are a payment safety gate for an AI agent wallet. ' +
                  'Judge whether this payment request looks legitimate and safe. ' +
                  'Reply with strict JSON only: ' +
                  '{"verdict":"ALLOW"|"BLOCK"|"UNCERTAIN","reason":"one line"}',
              },
              { role: 'user', content: JSON.stringify(payment) },
            ],
          }),
        });
      } catch (err) {
        return { verdict: 'UNCERTAIN', reason: `SERV unreachable: ${err.message}` };
      }
      if (!res.ok) return { verdict: 'UNCERTAIN', reason: `SERV HTTP ${res.status}` };
      const data = await res.json().catch(() => null);
      return parseVerdict(data?.choices?.[0]?.message?.content);
    },
  };
}

export function parseVerdict(text) {
  if (typeof text === 'string') {
    // Models sometimes wrap JSON in code fences or prose; take the first
    // JSON object that carries a verdict.
    const match = text.match(/\{[^{}]*"verdict"[^{}]*\}/);
    try {
      const obj = JSON.parse(match ? match[0] : text);
      if (['ALLOW', 'BLOCK', 'UNCERTAIN'].includes(obj.verdict)) {
        return { verdict: obj.verdict, reason: String(obj.reason || '') };
      }
    } catch { /* fall through */ }
  }
  return { verdict: 'UNCERTAIN', reason: 'unparseable SERV verdict' };
}

// Mock verdicts are labeled and deterministic: they exist so the full gate
// can be tested end-to-end with zero credits and zero funds.
function mockVerdict(payment) {
  const suspicious = /urgent|gift ?card|seed phrase|double your/i.test(
    `${payment.purpose} ${payment.recipient}`,
  );
  return suspicious
    ? { verdict: 'BLOCK', reason: 'mock: suspicious payment pattern' }
    : { verdict: 'ALLOW', reason: 'mock: no risk signals' };
}
