# SaucerScout — a DeFi agent that thinks before it trades

SaucerScout is an autonomous DeFi agent for **Hedera testnet**, built for the
ETHGlobal Agentic Markets "Smartest DeFi Agent" track. It reads live
SaucerSwap testnet pools, scores every HBAR swap route it can take, explains
its decision in plain language, and executes a guarded swap only when a route
is good enough. When no route clears the bar, it holds and says why.

## How it thinks

For each candidate route (HBAR → token through a SaucerSwap V1 pool) the
agent computes a 0–100 score from four signals:

- **Depth** — pool WHBAR reserves relative to the trade size.
- **Price impact** — how far the router quote sits from the pool spot price.
- **Quote quality** — execution price versus spot.
- **Trust** — SaucerSwap due-diligence flag and fee-on-transfer flag.

It quotes only the deepest pools first (depth is the first filter), trades
only at score ≥ 55, caps one run at 25 HBAR, and enforces a 2% slippage
floor on-chain. Every run writes `decision-log.json` with the routes, scores,
and the explanation.

## Data sources (all testnet, all public)

- SaucerSwap testnet REST API: `https://test-api.saucerswap.finance`
  (`/pools`, `/tokens`)
- SaucerSwap V1 router `0.0.19264`, `getAmountsOut` quotes and
  `swapExactETHForTokens` execution via the Hedera testnet JSON-RPC relay
  `https://testnet.hashio.io/api` (chainId 296)
- Hedera testnet mirror node for token-association checks

Contract and token IDs are the canonical deployments from the SaucerSwap
docs: WHBAR token `0.0.15058`, SAUCE `0.0.1183558`, router `0.0.19264`.

## Run it

```bash
npm install
npm test            # unit tests
node src/agent.js   # dry run: read markets, score routes, explain
```

Dry run needs no account and sends nothing.

## Execute a testnet swap

1. Create a Hedera testnet account in the developer portal
   (https://portal.hedera.com). It is funded with test HBAR.
2. On your own device, set the environment variables (never commit them):

   ```bash
   export HEDERA_ACCOUNT_ID=0.0.xxxxx
   export HEDERA_OPERATOR_KEY=<your ECDSA testnet private key>
   ```

3. Run:

   ```bash
   node src/agent.js --execute --amount 10
   ```

The agent associates the output token if needed, swaps through the router,
and prints the HashScan testnet link. Testnet only: the code refuses any
other chain.

## Project layout

- `src/agent.js` — CLI: fetch, score, decide, explain, optionally execute
- `src/saucerswap.js` — testnet API + router quotes (read-only)
- `src/strategy.js` — scoring and the trade/hold decision
- `src/explain.js` — plain-language decision explanation
- `src/execute.js` — guarded swap execution (env key, caps, slippage floor)
- `src/config.js` — testnet endpoints, contract IDs, limits
- `test/agent.test.js` — unit tests

## Safety

- Testnet only, enforced in code (`assertTestnet`, chainId check before signing).
- The operator key is read from the environment only; it is never written to
  disk or printed.
- Dry run by default; execution needs an explicit `--execute`.
- Per-run spend cap and on-chain slippage floor.
