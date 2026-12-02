// Hedera testnet execution — TESTNET ONLY.
// Operator = throwaway wallet funded from the anonymous web faucet.
// Transport: mirror-node REST for reads + EVM JSON-RPC (hashio) via ethers
// for contract calls. The @hashgraph/sdk gRPC path is NOT used: from this VM
// every gRPC query fails DEADLINE_EXCEEDED after 10 retries (2026-12-02),
// while HTTPS to the mirror node and hashio works fine.
// Safety: exact-amount approvals only, quote (getAmountsOut) before every
// swap, slippage cap 5%, never mainnet, never infinite approval.
import { readFileSync } from "fs";
import { ethers } from "ethers";
import {
  MIRROR_NODE,
  EVM_RPC,
  SAUCER_V1_ROUTER_EVM,
  SAUCER_V1_ROUTER_ID,
  WHBAR_TOKEN_EVM,
  SAUCE_TOKEN_EVM,
  SAUCE_TOKEN_ID,
  XSAUCE_TOKEN_ID,
  MOTHERSHIP_ID,
  MOTHERSHIP_EVM,
  MAX_SLIPPAGE_BPS,
} from "./config.mjs";

const ROUTER_ABI = [
  "function getAmountsOut(uint amountIn, address[] path) view returns (uint[] amounts)",
  "function swapExactETHForTokens(uint amountOutMin, address[] path, address to, uint deadline) payable returns (uint[] amounts)",
  "function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] path, address to, uint deadline) returns (uint[] amounts)",
];
const ERC20_ABI = [
  "function approve(address spender, uint amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint)",
  "function balanceOf(address owner) view returns (uint)",
];
const MOTHERSHIP_ABI = ["function enter(uint amount)"];

// "0.0.12345" -> long-zero EVM address 0x0000...3039
export function accountIdToEvm(accountId) {
  const num = BigInt(String(accountId).split(".")[2]);
  return "0x" + num.toString(16).padStart(40, "0");
}

function loadKeyHex() {
  return readFileSync(".hedera-wallet.key", "utf8").trim();
}

export async function resolveAccountId(evmAddress) {
  const res = await fetch(`${MIRROR_NODE}/api/v1/accounts/${evmAddress}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Mirror node lookup failed: ${res.status} (account may not be funded yet)`);
  const data = await res.json();
  return data.account; // e.g. "0.0.1234567"
}

// "client" is an ethers context: { provider, wallet, accountId }.
// Kept the name so src/agent.mjs works unchanged.
export function getClient(accountId) {
  const provider = new ethers.JsonRpcProvider(EVM_RPC);
  const wallet = new ethers.Wallet(loadKeyHex(), provider);
  return { provider, wallet, accountId };
}

async function mirrorAccount(accountId) {
  const res = await fetch(`${MIRROR_NODE}/api/v1/accounts/${accountId}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Mirror node account lookup failed: ${res.status}`);
  return res.json();
}

export async function getBalances(client, accountId) {
  const data = await mirrorAccount(accountId);
  const out = { hbar: Number(data.balance.balance) / 1e8, tokens: {} };
  for (const t of data.balance.tokens || []) out.tokens[t.token_id] = String(t.balance);
  return out;
}

export async function ensureAssociated(client, accountId, tokenId) {
  // This account has max_automatic_token_associations = -1 (unlimited), so
  // any incoming HTS transfer auto-associates. No on-chain tx needed.
  const balances = await getBalances(client, accountId);
  if (balances.tokens[tokenId] !== undefined) return { already: true };
  return { already: false, autoAssociate: true };
}

function router(client) {
  return new ethers.Contract(SAUCER_V1_ROUTER_EVM, ROUTER_ABI, client.wallet);
}

// Read-only quote: how much SAUCE for X tinybars of HBAR, via router getAmountsOut.
export async function quoteHbarToSauce(client, hbarTinybars) {
  const amounts = await router(client).getAmountsOut.staticCall(
    BigInt(hbarTinybars),
    [WHBAR_TOKEN_EVM, SAUCE_TOKEN_EVM]
  );
  return { amountIn: amounts[0].toString(), amountOut: amounts[1].toString() };
}

// Read-only quote: how much HBAR (tinybars) for X SAUCE base units.
export async function quoteSauceToHbar(client, sauceUnits) {
  const amounts = await router(client).getAmountsOut.staticCall(
    BigInt(sauceUnits),
    [SAUCE_TOKEN_EVM, WHBAR_TOKEN_EVM]
  );
  return { amountIn: amounts[0].toString(), amountOut: amounts[1].toString() };
}

// Exact-amount ERC20-style approval on the HTS token (HIP-583). Never unlimited.
export async function approveToken(client, accountId, tokenId, spenderAccountId, amount) {
  const tokenEvm = accountIdToEvm(tokenId);
  const spenderEvm = accountIdToEvm(spenderAccountId);
  const token = new ethers.Contract(tokenEvm, ERC20_ABI, client.wallet);
  const tx = await token.approve(spenderEvm, BigInt(amount), { gasLimit: 1000000 }); // measured ~822k (HTS precompile is gas-heavy)
  const receipt = await tx.wait();
  return { status: receipt.status === 1 ? "SUCCESS" : "FAILED", txHash: receipt.hash };
}

export async function swapHbarToSauce(client, evmAddress, hbarTinybars, amountOutMin) {
  const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 min
  // 1 tinybar = 1e10 wei; 1 HBAR = 1e8 tinybars = 1e18 wei.
  const valueWei = BigInt(hbarTinybars) * 10n ** 10n;
  const tx = await router(client).swapExactETHForTokens(
    BigInt(amountOutMin),
    [WHBAR_TOKEN_EVM, SAUCE_TOKEN_EVM],
    evmAddress,
    BigInt(deadline),
    // Measured 2026-12-02: this call costs ~948k gas (HTS precompiles are
    // expensive). A 400k limit reverted with CONTRACT_REVERT_EXECUTED.
    { value: valueWei, gasLimit: 1200000 }
  );
  const receipt = await tx.wait();
  return { txId: receipt.hash, status: receipt.status === 1 ? "SUCCESS" : "FAILED" };
}

export async function swapSauceToHbar(client, accountId, evmAddress, sauceUnits, amountOutMin) {
  // Exact-amount approval first (never unlimited), then the swap.
  await approveToken(client, accountId, SAUCE_TOKEN_ID, SAUCER_V1_ROUTER_ID, sauceUnits);
  const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 min
  const tx = await router(client).swapExactTokensForETH(
    BigInt(sauceUnits),
    BigInt(amountOutMin),
    [SAUCE_TOKEN_EVM, WHBAR_TOKEN_EVM],
    evmAddress,
    BigInt(deadline),
    // Same HTS-heavy path as the HBAR->SAUCE swap (~948k measured); keep headroom.
    { gasLimit: 1200000 }
  );
  const receipt = await tx.wait();
  return { txId: receipt.hash, status: receipt.status === 1 ? "SUCCESS" : "FAILED" };
}

export async function stakeSauce(client, accountId, sauceUnits) {
  // Mothership.enter(uint256) — stakes SAUCE, mints xSAUCE to caller.
  // Needs exact-amount SAUCE approval to the Mothership contract first.
  await approveToken(client, accountId, SAUCE_TOKEN_ID, MOTHERSHIP_ID, sauceUnits);
  const mothership = new ethers.Contract(MOTHERSHIP_EVM, MOTHERSHIP_ABI, client.wallet);
  const tx = await mothership.enter(BigInt(sauceUnits), { gasLimit: 1200000 }); // HTS-heavy; 300k was too low, same class as the ~948k swap
  const receipt = await tx.wait();
  return { txId: receipt.hash, status: receipt.status === 1 ? "SUCCESS" : "FAILED" };
}

export function minOutWithSlippage(quotedOut, slippageBps = MAX_SLIPPAGE_BPS) {
  return (BigInt(quotedOut) * BigInt(10000 - slippageBps)) / 10000n;
}
