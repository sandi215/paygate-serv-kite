// Deterministic local policy rules. These run before the SERV Graph is
// consulted: cheap, free, and they reject obvious violations without
// spending reasoning credits.

export function createPolicy({
  maxPerTxUsd = 5,
  maxTotalUsd = 25,
  ttlMs = 15 * 60 * 1000,
  allowlist = null, // array of recipient addresses/hosts, or null = any
} = {}) {
  return { maxPerTxUsd, maxTotalUsd, ttlMs, allowlist, spentUsd: 0, startedAt: Date.now() };
}

export function checkPolicy(policy, payment, now = Date.now()) {
  const reasons = [];
  if (!payment || typeof payment !== 'object') reasons.push('missing payment');
  else {
    if (!(payment.amountUsd > 0)) reasons.push('amount must be positive');
    if (payment.amountUsd > policy.maxPerTxUsd) reasons.push('exceeds per-tx cap');
    if (policy.spentUsd + payment.amountUsd > policy.maxTotalUsd) reasons.push('exceeds session total cap');
    if (!payment.recipient) reasons.push('missing recipient');
    if (policy.allowlist && !policy.allowlist.includes(payment.recipient)) {
      reasons.push('recipient not in allowlist');
    }
    if (!payment.purpose || String(payment.purpose).trim().length < 3) {
      reasons.push('missing purpose');
    }
  }
  if (now - policy.startedAt > policy.ttlMs) reasons.push('session expired');
  return { ok: reasons.length === 0, reasons };
}

export function recordSpend(policy, amountUsd) {
  policy.spentUsd += amountUsd;
}
