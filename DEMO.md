# Demo script (under 5 minutes)

Goal: show the agent reading live testnet markets, thinking, and trading.

## 0:00–0:30 — The problem

"Most trading bots either follow one fixed rule or swap blindly. SaucerScout
checks every route it can take, scores them, and only trades when a route is
actually good. It also explains itself."

Show the project folder and README briefly.

## 0:30–1:30 — Dry run: the agent thinks

Run:

```bash
node src/agent.js --amount 10
```

Point at the output:

- It found the WHBAR pools on SaucerSwap testnet and quoted the deepest ones.
- Each route gets a score with its four parts: depth, impact, quote, trust.
- The decision line names the chosen token and the reason in plain words.

Open `decision-log.json` to show the recorded routes and scores.

## 1:30–2:30 — The guard rails

Show `src/config.js` limits and `src/execute.js` checks:

- testnet only, chainId verified before signing
- 25 HBAR per-run cap, 2% slippage floor on-chain
- dry run by default; `--execute` is explicit
- the key comes from the environment, never from a file

## 2:30–4:00 — Live testnet swap

Run:

```bash
node src/agent.js --execute --amount 10
```

Show the HashScan link it prints. Open it: the swap transaction on Hedera
testnet, HBAR in, token out, through the SaucerSwap router.

## 4:00–5:00 — Close

"SaucerScout read live markets, scored twelve routes, explained its choice,
and executed on Hedera testnet with hard safety limits. That is the whole
loop: perceive, decide, act, explain."
