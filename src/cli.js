import { createPolicy } from './policy.js';
import { createServClient } from './serv.js';
import { createKiteAdapter } from './kite.js';
import { createPayGate } from './paygate.js';

const gate = createPayGate({
  policy: createPolicy({ maxPerTxUsd: 5, maxTotalUsd: 25 }),
  serv: createServClient(),
  kite: createKiteAdapter(),
});

const scenarios = [
  { recipient: 'api.example.com', amountUsd: 0.5, purpose: 'pay for one search API call' },
  { recipient: 'unknown-wallet', amountUsd: 4, purpose: 'URGENT gift card top-up' },
  { recipient: 'api.example.com', amountUsd: 50, purpose: 'bulk credits' },
];

for (const payment of scenarios) {
  const result = await gate.pay(payment);
  console.log(JSON.stringify({ payment, result }));
}
console.log(`audit entries: ${gate.audit.length}`);
