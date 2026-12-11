// SERV Graph client. OpenServ exposes an OpenAI-compatible endpoint;
// a graph is addressed as the `model` (gr_...). Without SERV_API_KEY /
// SERV_GRAPH_ID the client runs in MOCK mode and never touches the network.

const ENDPOINT = 'https://inference-api.openserv.ai/v1/chat/completions';

export function createServClient(env = process.env) {
  const apiKey = env.SERV_API_KEY || null;
  const graphId = env.SERV_GRAPH_ID || null;
  const live = Boolean(apiKey && graphId);
  return {
    mode: live ? 'live' : 'mock',
    async verdict(payment) {
      if (!live) return mockVerdict(payment);
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: graphId,
          messages: [
            {
              role: 'system',
              content:
                'You are a payment safety gate. Reply with strict JSON: ' +
                '{"verdict":"ALLOW"|"BLOCK"|"UNCERTAIN","reason":"one line"}',
            },
            { role: 'user', content: JSON.stringify(payment) },
          ],
        }),
      });
      if (!res.ok) return { verdict: 'UNCERTAIN', reason: `SERV HTTP ${res.status}` };
      const data = await res.json();
      return parseVerdict(data?.choices?.[0]?.message?.content);
    },
  };
}

export function parseVerdict(text) {
  try {
    const obj = JSON.parse(text);
    if (['ALLOW', 'BLOCK', 'UNCERTAIN'].includes(obj.verdict)) {
      return { verdict: obj.verdict, reason: String(obj.reason || '') };
    }
  } catch { /* fall through */ }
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
