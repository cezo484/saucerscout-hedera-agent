// SaucerScout strategy: score every WHBAR route, pick the best one.
//
// The score (0-100) blends four signals a careful trader checks before a
// swap: pool depth (can the pool absorb the trade), price impact (how much
// the trade moves the price), quote quality (execution price versus the
// pool's spot price), and token trust (SaucerSwap due-diligence flag).
// The agent trades only when the best route clears minScoreToTrade.

export function priceImpactBps({ amountIn, amountOut, spotPrice, tokenDecimals, whbarDecimals = 8 }) {
  const inWhbar = Number(amountIn) / 10 ** whbarDecimals;
  const outTokens = Number(amountOut) / 10 ** tokenDecimals;
  if (inWhbar <= 0 || outTokens <= 0 || spotPrice <= 0) return 10000;
  const execPrice = inWhbar / outTokens; // WHBAR per token actually paid
  const impact = (execPrice - spotPrice) / spotPrice;
  return Math.max(0, Math.round(impact * 10000));
}

function depthScore(reserveWhbarUnits, amountInUnits) {
  const ratio = Number(reserveWhbarUnits) / Math.max(1, Number(amountInUnits));
  if (ratio >= 1000) return 30;
  if (ratio >= 300) return 26;
  if (ratio >= 100) return 21;
  if (ratio >= 30) return 15;
  if (ratio >= 10) return 9;
  return 3;
}

function impactScore(impactBps) {
  if (impactBps <= 30) return 30; // under 0.3%: the 0.3% pool fee alone
  if (impactBps <= 80) return 25;
  if (impactBps <= 150) return 19;
  if (impactBps <= 300) return 12;
  if (impactBps <= 600) return 6;
  return 0;
}

function quoteScore(impactBps) {
  // Execution price close to spot means the quote is honest.
  if (impactBps <= 50) return 20;
  if (impactBps <= 120) return 15;
  if (impactBps <= 250) return 9;
  return 3;
}

function trustScore(tokenMeta) {
  if (!tokenMeta) return 4;
  let score = 8;
  if (tokenMeta.dueDiligenceComplete) score += 8;
  if (tokenMeta.isFeeOnTransferToken) score -= 6;
  return Math.max(0, Math.min(20, score));
}

// candidates: [{ pool, quote, tokenMeta }] where quote = { amountIn, amountOut }
export function scoreCandidates(candidates) {
  return candidates
    .map(({ pool, quote, tokenMeta }) => {
      const spot = spotFromPool(pool);
      const impactBps = priceImpactBps({
        amountIn: quote.amountIn,
        amountOut: quote.amountOut,
        spotPrice: spot,
        tokenDecimals: pool.token.decimals,
      });
      const parts = {
        depth: depthScore(pool.reserveWhbar, quote.amountIn),
        impact: impactScore(impactBps),
        quote: quoteScore(impactBps),
        trust: trustScore(tokenMeta),
      };
      const score = parts.depth + parts.impact + parts.quote + parts.trust;
      return { pool, quote, tokenMeta, spotPrice: spot, impactBps, parts, score };
    })
    .sort((a, b) => b.score - a.score);
}

function spotFromPool(pool) {
  const whbar = Number(pool.reserveWhbar) / 10 ** 8;
  const other = Number(pool.reserveOther) / 10 ** pool.token.decimals;
  return other > 0 ? whbar / other : 0;
}

export function decide(scored, minScoreToTrade) {
  if (!scored.length) return { action: "hold", reason: "No tradable WHBAR pools found." };
  const best = scored[0];
  if (best.score < minScoreToTrade) {
    return {
      action: "hold",
      reason: `Best route scored ${best.score}/100, below the ${minScoreToTrade} threshold.`,
      best,
    };
  }
  return { action: "swap", best };
}
