// SaucerScout: autonomous DeFi agent for Hedera testnet.
//
// Usage:
//   node src/agent.js              dry run: read markets, score, explain
//   node src/agent.js --execute    also execute the chosen swap (testnet)
//   node src/agent.js --amount 10  HBAR amount to evaluate (default 10)
//
// Execution needs HEDERA_OPERATOR_KEY (ECDSA testnet key) and optionally
// HEDERA_ACCOUNT_ID in the environment. Testnet only.

import { writeFile } from "node:fs/promises";
import { LIMITS, assertTestnet } from "./config.js";
import { fetchPools, fetchTokens, quoteSwap, whbarPools } from "./saucerswap.js";
import { decide, scoreCandidates } from "./strategy.js";
import { explainDecision } from "./explain.js";
import { executeSwap } from "./execute.js";

function parseArgs(argv) {
  const args = { execute: false, amount: 10 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--execute") args.execute = true;
    if (argv[i] === "--amount") args.amount = Number(argv[++i]);
  }
  if (!Number.isFinite(args.amount) || args.amount <= 0) {
    throw new Error("--amount must be a positive number of HBAR");
  }
  return args;
}

export async function run({ execute = false, amount = 10, ethersLib, log = console.log } = {}) {
  assertTestnet();
  const ethers = ethersLib || (await import("ethers"));
  const [poolsRaw, tokensRaw] = await Promise.all([fetchPools(), fetchTokens()]);
  const tokenMeta = new Map(tokensRaw.map((t) => [t.id, t]));
  const allPools = whbarPools(poolsRaw);
  // Quote only the deepest pools: depth is the first filter a trader applies,
  // and it keeps a run fast enough for a live demo.
  const pools = [...allPools]
    .sort((a, b) => (b.reserveWhbar > a.reserveWhbar ? 1 : -1))
    .slice(0, 12);
  log(`Found ${allPools.length} WHBAR pool(s); quoting the deepest ${pools.length}.`);

  const candidates = [];
  for (const pool of pools) {
    try {
      const quote = await quoteSwap({
        tokenOutId: pool.token.id,
        amountInHbar: amount,
        ethersLib: { ethers },
      });
      candidates.push({ pool, quote, tokenMeta: tokenMeta.get(pool.token.id) });
    } catch (e) {
      log(`Quote failed for ${pool.token.symbol}: ${e.message}`);
    }
  }

  const scored = scoreCandidates(candidates);
  const decision = decide(scored, LIMITS.minScoreToTrade);
  const explanation = explainDecision({ decision, scored, amountInHbar: amount });
  log(explanation);

  const record = {
    at: new Date().toISOString(),
    network: "hedera-testnet",
    amountInHbar: amount,
    decision: decision.action,
    explanation,
    routes: scored.map((s) => ({
      token: s.pool.token.symbol,
      tokenId: s.pool.token.id,
      score: s.score,
      parts: s.parts,
      impactBps: s.impactBps,
      amountOut: s.quote.amountOut.toString(),
    })),
    executed: null,
  };

  if (execute && decision.action === "swap") {
    const result = await executeSwap({
      decision,
      amountInHbar: amount,
      ethersLib: { ethers },
    });
    record.executed = result;
    log(`Swap sent: ${result.hashscan}`);
  } else if (execute) {
    log("Execution requested, but the decision was to hold. Nothing sent.");
  } else {
    log("Dry run: no transaction sent. Re-run with --execute to trade on testnet.");
  }

  await writeFile("decision-log.json", JSON.stringify(record, null, 2));
  return record;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run(parseArgs(process.argv.slice(2))).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
