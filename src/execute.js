// Guarded swap execution on Hedera testnet.
//
// The operator key comes only from the HEDERA_OPERATOR_KEY environment
// variable, set by the account owner on their own device. It is never
// written to a file by this code and never printed. Execution requires an
// explicit --execute flag; the default run is a dry run.

import { CONTRACTS, LIMITS, TESTNET, TOKENS, assertTestnet, idToEvmAddress } from "./config.js";

const ROUTER_ABI = [
  "function swapExactETHForTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external payable returns (uint256[] memory amounts)",
];
const HTS_ABI = ["function associateToken(address account, address token) external returns (int64)"];

export function loadOperator(env = process.env) {
  const key = env.HEDERA_OPERATOR_KEY || "";
  if (!key) {
    throw new Error(
      "HEDERA_OPERATOR_KEY is not set. Create a testnet account in the Hedera developer portal, then set HEDERA_OPERATOR_KEY to its ECDSA private key on your own device.",
    );
  }
  return key.startsWith("0x") ? key : `0x${key}`;
}

export async function isAssociated({ accountId, tokenId, fetchFn = fetch }) {
  const url = `${TESTNET.mirrorNodeUrl}/api/v1/accounts/${accountId}/tokens?token.id=${tokenId}`;
  const res = await fetchFn(url);
  if (!res.ok) return false;
  const data = await res.json();
  return Array.isArray(data.tokens) && data.tokens.length > 0;
}

export async function executeSwap({ decision, amountInHbar, ethersLib, env = process.env }) {
  assertTestnet();
  if (amountInHbar > LIMITS.maxSpendHbar) {
    throw new Error(`Amount ${amountInHbar} HBAR exceeds the ${LIMITS.maxSpendHbar} HBAR run cap.`);
  }
  const { ethers } = ethersLib;
  const provider = new ethers.JsonRpcProvider(TESTNET.rpcUrl, undefined, { batchMaxCount: 1 });
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== TESTNET.chainId) {
    throw new Error(`Connected to chain ${network.chainId}, not Hedera testnet (296). Refusing to sign.`);
  }
  const wallet = new ethers.Wallet(loadOperator(env), provider);
  const best = decision.best;
  const tokenId = best.pool.token.id;

  // Hedera accounts must associate a token before receiving it.
  const accountId = env.HEDERA_ACCOUNT_ID || "";
  if (accountId) {
    const associated = await isAssociated({ accountId, tokenId });
    if (!associated) {
      const hts = new ethers.Contract(CONTRACTS.htsPrecompile, HTS_ABI, wallet);
      const tx = await hts.associateToken(wallet.address, idToEvmAddress(tokenId), {
        gasLimit: 1_000_000,
      });
      await tx.wait();
    }
  }

  const amountOutMin =
    (best.quote.amountOut * BigInt(10000 - LIMITS.maxSlippageBps)) / 10000n;
  const deadline = Math.floor(Date.now() / 1000) + LIMITS.deadlineSeconds;
  const router = new ethers.Contract(idToEvmAddress(CONTRACTS.routerId), ROUTER_ABI, wallet);
  const path = [idToEvmAddress(TOKENS.WHBAR.id), idToEvmAddress(tokenId)];
  const tx = await router.swapExactETHForTokens(amountOutMin, path, wallet.address, deadline, {
    value: ethers.parseEther(String(amountInHbar)),
    gasLimit: 1_500_000,
  });
  const receipt = await tx.wait();
  return {
    txHash: tx.hash,
    hashscan: `${TESTNET.hashscanUrl}/transaction/${tx.hash}`,
    status: receipt.status,
    amountOutMin: amountOutMin.toString(),
  };
}
