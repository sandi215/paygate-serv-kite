// The gate: local policy -> SERV Graph verdict -> Kite execute -> audit.
// Fail closed at every step; an ALLOW verdict is single-use and bound to
// the exact payment digest.

import { checkPolicy, recordSpend } from './policy.js';
import { digest } from './kite.js';

export function createPayGate({ policy, serv, kite }) {
  const audit = [];
  const consumedVerdicts = new Set();

  async function pay(payment) {
    const entry = { at: new Date().toISOString(), payment, steps: [] };
    const finish = (result) => {
      entry.result = result;
      audit.push(entry);
      return result;
    };

    const policyCheck = checkPolicy(policy, payment);
    entry.steps.push({ step: 'policy', ...policyCheck });
    if (!policyCheck.ok) return finish({ paid: false, stage: 'policy', reasons: policyCheck.reasons });

    const verdict = await serv.verdict(payment);
    entry.steps.push({ step: 'serv', mode: serv.mode, ...verdict });
    if (verdict.verdict !== 'ALLOW') {
      return finish({ paid: false, stage: 'serv', verdict: verdict.verdict, reason: verdict.reason });
    }

    const key = digest(payment);
    if (consumedVerdicts.has(key)) {
      return finish({ paid: false, stage: 'replay', reason: 'verdict already consumed for this payment' });
    }
    consumedVerdicts.add(key);

    const exec = await kite.execute(payment);
    entry.steps.push({ step: 'kite', ...exec });
    if (!exec.ok) return finish({ paid: false, stage: 'kite', error: exec.error });

    recordSpend(policy, payment.amountUsd);
    return finish({ paid: true, txRef: exec.txRef, mode: exec.mode, amountUsd: payment.amountUsd });
  }

  return { pay, audit };
}
