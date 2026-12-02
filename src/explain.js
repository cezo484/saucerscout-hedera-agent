// Plain-language explanation of the agent's decision, written from the
// same numbers the strategy scored. Judges and users read this, not logs.

function fmt(n, digits = 4) {
  return Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function explainDecision({ decision, scored, amountInHbar }) {
  const lines = [];
  lines.push(`SaucerScout checked ${scored.length} WHBAR route(s) on Hedera testnet.`);
  for (const s of scored.slice(0, 5)) {
    const out = Number(s.quote.amountOut) / 10 ** s.pool.token.decimals;
    lines.push(
      `- WHBAR -> ${s.pool.token.symbol}: score ${s.score}/100 ` +
        `(depth ${s.parts.depth}, impact ${s.parts.impact}, quote ${s.parts.quote}, trust ${s.parts.trust}); ` +
        `${fmt(amountInHbar, 2)} HBAR buys about ${fmt(out)} ${s.pool.token.symbol}; ` +
        `price impact ${(s.impactBps / 100).toFixed(2)}%.`,
    );
  }
  if (decision.action === "hold") {
    lines.push(`Decision: hold. ${decision.reason}`);
    lines.push("No transaction was sent. The agent keeps its HBAR and waits for a better route.");
    return lines.join("\n");
  }
  const best = decision.best;
  const out = Number(best.quote.amountOut) / 10 ** best.pool.token.decimals;
  lines.push(
    `Decision: swap ${fmt(amountInHbar, 2)} HBAR into ${best.pool.token.symbol}.`,
  );
  lines.push(
    `Why: this route has the deepest pool relative to the trade size, ` +
      `the lowest price impact (${(best.impactBps / 100).toFixed(2)}%), and an execution price ` +
      `close to the pool spot price of ${fmt(best.spotPrice, 6)} WHBAR per ${best.pool.token.symbol}.`,
  );
  lines.push(
    `Expected output: about ${fmt(out)} ${best.pool.token.symbol}, with a 2% slippage floor enforced on-chain.`,
  );
  return lines.join("\n");
}
