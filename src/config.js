// SaucerScout configuration.
//
// Testnet only, by construction: every endpoint below is a Hedera testnet
// endpoint, and assertTestnet() refuses to run if anything points elsewhere.
// Contract and token IDs are the canonical SaucerSwap testnet deployments
// from https://docs.saucerswap.finance/developers/contracts

export const TESTNET = {
  name: "hedera-testnet",
  chainId: 296,
  rpcUrl: "https://testnet.hashio.io/api",
  mirrorNodeUrl: "https://testnet.mirrornode.hedera.com",
  saucerApiUrl: "https://test-api.saucerswap.finance",
  hashscanUrl: "https://hashscan.io/testnet",
};

export const CONTRACTS = {
  // SaucerSwapV1RouterV3 on Hedera testnet (0.0.19264)
  routerId: "0.0.19264",
  // HTS system precompile for token association
  htsPrecompile: "0x0000000000000000000000000000000000000167",
};

export const TOKENS = {
  WHBAR: { id: "0.0.15058", symbol: "WHBAR", decimals: 8 },
  SAUCE: { id: "0.0.1183558", symbol: "SAUCE", decimals: 6 },
  XSAUCE: { id: "0.0.1418651", symbol: "XSAUCE", decimals: 6 },
};

// Convert a Hedera token/contract id (0.0.N) to its EVM address.
export function idToEvmAddress(id) {
  const num = Number(String(id).split(".").pop());
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`Invalid Hedera id: ${id}`);
  }
  return "0x" + num.toString(16).padStart(40, "0");
}

export function assertTestnet(config = TESTNET) {
  if (config.chainId !== 296) {
    throw new Error("SaucerScout runs on Hedera testnet only (chainId 296).");
  }
  for (const url of [config.rpcUrl, config.mirrorNodeUrl, config.saucerApiUrl]) {
    if (!url.includes("testnet") && !url.includes("test-api")) {
      throw new Error(`Refusing non-testnet endpoint: ${url}`);
    }
  }
  return true;
}

// Guard rails for execution. The agent never spends more than maxSpendHbar
// in one run and never accepts worse than maxSlippageBps versus its quote.
export const LIMITS = {
  maxSpendHbar: 25,
  maxSlippageBps: 200, // 2%
  minScoreToTrade: 55,
  deadlineSeconds: 600,
};
