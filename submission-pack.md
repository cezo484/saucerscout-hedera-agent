# SaucerScout submission pack

## Project

- Name: SaucerScout
- Tagline: A Hedera DeFi agent that scores live SaucerSwap routes, explains its decision, and executes only when a route clears its safety bar.
- Track: Hedera Smartest DeFi Agent
- Demo video: 1080p MP4, 30 seconds, `video-remotion/out/project-final.mp4`
- Proof of execution: https://hashscan.io/testnet/transaction/0x0098fc1a17cc6c31ab51ded4c10a383607cceeb3e54ba115a80e2f5216a9bc7a

## Short description

SaucerScout reads live SaucerSwap pools on Hedera testnet, quotes the deepest WHBAR routes, scores each route from depth, price impact, quote quality, and token trust, then explains the decision in plain language. It executes a guarded testnet swap only when the best route scores at least 55/100. The run is capped at 25 HBAR, enforces a 2% slippage floor, verifies testnet chain ID before signing, and stays in dry-run mode unless execution is explicitly requested.

## Verified run

- 602 WHBAR pools found on SaucerSwap testnet.
- Deepest 12 routes quoted.
- Decision: swap 10 HBAR into HBARX.
- Score: 96/100.
- Expected output: about 0.6527 HBARX.
- Price impact: 0.30%.
- HashScan proof: https://hashscan.io/testnet/transaction/0x0098fc1a17cc6c31ab51ded4c10a383607cceeb3e54ba115a80e2f5216a9bc7a

## How to run

```bash
npm install
npm test
node src/agent.js --amount 10
```

For a testnet execution, set `HEDERA_ACCOUNT_ID` and `HEDERA_OPERATOR_KEY` on your own device, then run:

```bash
node src/agent.js --execute --amount 10
```

## Submission checklist

- Public GitHub repo with README, source, tests, and this submission pack.
- 1080p demo video uploaded or attached in the ETHGlobal submission flow.
- ETHGlobal application/registration completed before the event deadline.
- Final ETHGlobal submission sent before 6 Dec 2026 20:00 TRT.
