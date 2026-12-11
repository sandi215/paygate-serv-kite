// Kite payment adapter. Default mode is MOCK: no network, no funds.
// KITE_PAY_MODE=testnet targets Kite testnet (chain 2368, PIEUSD) through
// Kite Agent Passport; the actual Passport session approval is a human
// passkey step, so testnet execution is wired behind an injected executor
// (kpass CLI) and fails closed when it is absent.

export function createKiteAdapter(env = process.env, executor = null) {
  const mode = env.KITE_PAY_MODE || 'mock';
  return {
    mode,
    async execute(payment) {
      if (mode === 'mock') {
        return { ok: true, mode, txRef: `mock:${digest(payment)}`, amountUsd: payment.amountUsd };
      }
      if (mode === 'testnet') {
        if (!executor) {
          return { ok: false, mode, error: 'no Passport executor configured (kpass session required)' };
        }
        return executor(payment);
      }
      return { ok: false, mode, error: `unknown KITE_PAY_MODE: ${mode}` };
    },
  };
}

export function digest(payment) {
  const s = `${payment.recipient}|${payment.amountUsd}|${payment.purpose}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}
