import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assertTestnet, idToEvmAddress } from "../src/config.js";
import { decide, priceImpactBps, scoreCandidates } from "../src/strategy.js";
import { explainDecision } from "../src/explain.js";
import { loadOperator } from "../src/execute.js";

const WHBAR = 8;
function pool({ symbol = "SAUCE", decimals = 6, reserveWhbar = 5_000_00000000n, reserveOther = 20_000_000000n } = {}) {
  return {
    poolId: 1,
    contractId: "0.0.1234",
    token: { id: "0.0.1183558", symbol, decimals },
    reserveWhbar,
    reserveOther,
  };
}

describe("config", () => {
  it("converts Hedera ids to EVM addresses", () => {
    assert.equal(idToEvmAddress("0.0.19264"), "0x0000000000000000000000000000000000004b40");
    assert.equal(idToEvmAddress("0.0.15058"), "0x0000000000000000000000000000000000003ad2");
  });
  it("refuses non-testnet config", () => {
    assert.throws(() => assertTestnet({ chainId: 295, rpcUrl: "x", mirrorNodeUrl: "y", saucerApiUrl: "z" }));
    assert.equal(assertTestnet(), true);
  });
});

describe("strategy", () => {
  it("computes price impact against spot", () => {
    const p = pool();
    const spot = Number(p.reserveWhbar) / 10 ** WHBAR / (Number(p.reserveOther) / 10 ** 6);
    const impact = priceImpactBps({
      amountIn: 10n * 10n ** 8n,
      amountOut: 399n * 10n ** 5n,
      spotPrice: spot,
      tokenDecimals: 6,
    });
    assert.ok(impact >= 0 && impact < 500, `impact ${impact}`);
  });

  it("scores a deep, honest route above a thin one", () => {
    const deep = pool();
    const thin = pool({ reserveWhbar: 50_00000000n, reserveOther: 200_000000n });
    const quote = { amountIn: 10n * 10n ** 8n, amountOut: 399n * 10n ** 5n };
    const scored = scoreCandidates([
      { pool: thin, quote, tokenMeta: { dueDiligenceComplete: false } },
      { pool: deep, quote, tokenMeta: { dueDiligenceComplete: true } },
    ]);
    assert.equal(scored[0].pool, deep);
    assert.ok(scored[0].score > scored[1].score);
  });

  it("holds when every route is weak", () => {
    const scored = scoreCandidates([
      {
        pool: pool({ reserveWhbar: 5_00000000n, reserveOther: 20_000000n }),
        quote: { amountIn: 10n * 10n ** 8n, amountOut: 100n * 10n ** 5n },
        tokenMeta: { dueDiligenceComplete: false, isFeeOnTransferToken: true },
      },
    ]);
    const decision = decide(scored, 55);
    assert.equal(decision.action, "hold");
  });
});

describe("explain", () => {
  it("explains a swap decision in plain language", () => {
    const scored = scoreCandidates([
      {
        pool: pool(),
        quote: { amountIn: 10n * 10n ** 8n, amountOut: 399n * 10n ** 5n },
        tokenMeta: { dueDiligenceComplete: true },
      },
    ]);
    const decision = decide(scored, 55);
    const text = explainDecision({ decision, scored, amountInHbar: 10 });
    assert.match(text, /Decision: swap 10 HBAR into SAUCE/);
    assert.match(text, /price impact/);
  });
});

describe("execute guards", () => {
  it("requires the operator key from the environment", () => {
    assert.throws(() => loadOperator({}), /HEDERA_OPERATOR_KEY/);
    assert.equal(loadOperator({ HEDERA_OPERATOR_KEY: "ab".repeat(32) }).startsWith("0x"), true);
  });
});
