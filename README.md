# PayGate — SERV-reasoned payments on Kite

An agent payment guard: every payment request is reasoned over by
[SERV Reasoning](https://www.openserv.ai) before any money moves, and only an
explicit `ALLOW` verdict lets the payment execute through
[Kite](https://gokite.ai) (Kite Passport / x402) inside hard session caps.

Built for the Kite × SERV Builder Rewards program (Dec 2026 – Feb 2027).

## How it works

```
payment request ──▶ local policy rules (free, deterministic)
                        │ pass
                        ▼
                   SERV verdict (ALLOW / BLOCK / UNCERTAIN)
                        │ ALLOW only
                        ▼
                   Kite x402 execute (session caps: per-tx, total, TTL)
                        │
                        ▼
                   audit log entry
```

- **Fail closed.** No verdict, a malformed verdict, or `UNCERTAIN` never pays.
- **Single-use verdicts.** An `ALLOW` is bound to the exact payment digest and
  consumed once — it cannot be replayed for a different amount or recipient.
- **Mock by default.** Without credentials nothing leaves the machine and no
  funds move. Live modes are opt-in via environment variables.

## Run

Requires Node ≥ 20. No dependencies.

```bash
npm test          # unit tests (mock mode)
node src/cli.js demo
```

### Live mode (optional)

```bash
export SERV_API_KEY=...        # OpenServ console → API Keys
export SERV_MODEL=gpt-5.4-mini # optional; any SERV catalog model ID
export KITE_PAY_MODE=testnet   # mock (default) | testnet
node src/cli.js demo
```

Kite testnet uses PIEUSD on chain 2368 via Kite Agent Passport
(agentpassport.ai). Production USDC is never touched by this repo's defaults.

## Layout

- `src/policy.js` — deterministic local rules (caps, allowlist, TTL)
- `src/serv.js` — SERV Reasoning client (OpenAI-compatible endpoint) + mock
- `src/kite.js` — Kite x402 execute adapter (mock default, testnet opt-in)
- `src/paygate.js` — the gate: policy → verdict → execute → audit
- `test/` — node:test suite

## License

MIT
