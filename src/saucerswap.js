// Read-only SaucerSwap testnet data access.
//
// Market data comes from the public SaucerSwap testnet REST API
// (https://test-api.saucerswap.finance). Swap quotes come from the
// SaucerSwap V1 router's getAmountsOut via the Hedera testnet JSON-RPC
// relay. Both are read-only and need no account.

import { CONTRACTS, TOKENS, TESTNET, idToEvmAddress } from "./config.js";

const ROUTER_ABI = [
  "function getAmountsOut(uint amountIn, address[] calldata path) external view returns (uint[] memory amounts)",
];

async function getJson(url) {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw new Error(`GET ${url} failed (${res.status})`);
  return res.json();
}

export async function fetchPools() {
  return getJson(`${TESTNET.saucerApiUrl}/pools`);
}

export async function fetchTokens() {
  return getJson(`${TESTNET.saucerApiUrl}/tokens`);
}

// Pools that pair WHBAR with another token: the routes the agent can trade
// by spending HBAR.
export function whbarPools(pools) {
  const whbarId = TOKENS.WHBAR.id;
  return pools
    .filter((p) => p.tokenA?.id === whbarId || p.tokenB?.id === whbarId)
    .map((p) => {
      const whbarIsA = p.tokenA.id === whbarId;
      const other = whbarIsA ? p.tokenB : p.tokenA;
      const reserveWhbar = BigInt(whbarIsA ? p.tokenReserveA : p.tokenReserveB);
      const reserveOther = BigInt(whbarIsA ? p.tokenReserveB : p.tokenReserveA);
      return {
        poolId: p.id,
        contractId: p.contractId,
        token: other,
        reserveWhbar,
        reserveOther,
      };
    })
    .filter((p) => p.reserveWhbar > 0n && p.reserveOther > 0n);
}

// Spot price of the other token in WHBAR terms, from pool reserves.
export function spotPriceWhbar(pool) {
  const whbar = Number(pool.reserveWhbar) / 10 ** TOKENS.WHBAR.decimals;
  const other = Number(pool.reserveOther) / 10 ** pool.token.decimals;
  return other > 0 ? whbar / other : 0;
}

// Read-only quote: how much of `tokenOutId` a given HBAR input buys.
// amountInHbar is in whole HBAR; WHBAR uses 8 decimals.
export async function quoteSwap({ tokenOutId, amountInHbar, ethersLib }) {
  const { ethers } = ethersLib;
  const provider = new ethers.JsonRpcProvider(TESTNET.rpcUrl, undefined, {
    batchMaxCount: 1,
  });
  const router = new ethers.Contract(
    idToEvmAddress(CONTRACTS.routerId),
    ROUTER_ABI,
    provider,
  );
  const amountIn = BigInt(Math.round(amountInHbar * 10 ** TOKENS.WHBAR.decimals));
  const path = [idToEvmAddress(TOKENS.WHBAR.id), idToEvmAddress(tokenOutId)];
  const amounts = await router.getAmountsOut(amountIn, path);
  return { amountIn, amountOut: BigInt(amounts[amounts.length - 1]), path };
}
