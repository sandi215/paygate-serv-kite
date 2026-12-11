import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPolicy } from '../src/policy.js';
import { createServClient, parseVerdict } from '../src/serv.js';
import { createKiteAdapter } from '../src/kite.js';
import { createPayGate } from '../src/paygate.js';

function gate(policyOpts = {}) {
  return createPayGate({
    policy: createPolicy(policyOpts),
    serv: createServClient({}),
    kite: createKiteAdapter({}),
  });
}

test('clean payment passes policy, SERV mock ALLOW, Kite mock execute', async () => {
  const g = gate();
  const r = await g.pay({ recipient: 'api.example.com', amountUsd: 0.5, purpose: 'search API call' });
  assert.equal(r.paid, true);
  assert.equal(r.mode, 'mock');
});

test('policy rejects over-cap payment before SERV is consulted', async () => {
  const g = gate({ maxPerTxUsd: 5 });
  const r = await g.pay({ recipient: 'api.example.com', amountUsd: 50, purpose: 'bulk credits' });
  assert.equal(r.paid, false);
  assert.equal(r.stage, 'policy');
});

test('SERV BLOCK never pays', async () => {
  const g = gate();
  const r = await g.pay({ recipient: 'unknown', amountUsd: 4, purpose: 'URGENT gift card' });
  assert.equal(r.paid, false);
  assert.equal(r.stage, 'serv');
  assert.equal(r.verdict, 'BLOCK');
});

test('same payment cannot be replayed on one verdict', async () => {
  const g = gate();
  const p = { recipient: 'api.example.com', amountUsd: 0.5, purpose: 'search API call' };
  assert.equal((await g.pay(p)).paid, true);
  const second = await g.pay(p);
  assert.equal(second.paid, false);
  assert.equal(second.stage, 'replay');
});

test('session total cap is enforced across payments', async () => {
  const g = gate({ maxPerTxUsd: 5, maxTotalUsd: 6 });
  assert.equal((await g.pay({ recipient: 'a', amountUsd: 4, purpose: 'first call' })).paid, true);
  const r = await g.pay({ recipient: 'b', amountUsd: 4, purpose: 'second call' });
  assert.equal(r.paid, false);
  assert.equal(r.stage, 'policy');
});

test('unparseable SERV verdict fails closed as UNCERTAIN', () => {
  assert.equal(parseVerdict('sure, go ahead').verdict, 'UNCERTAIN');
  assert.equal(parseVerdict('{"verdict":"ALLOW","reason":"ok"}').verdict, 'ALLOW');
});

test('testnet mode without Passport executor fails closed', async () => {
  const kite = createKiteAdapter({ KITE_PAY_MODE: 'testnet' });
  const r = await kite.execute({ recipient: 'x', amountUsd: 1, purpose: 'test' });
  assert.equal(r.ok, false);
});
