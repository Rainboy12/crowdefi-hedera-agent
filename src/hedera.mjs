// Hedera testnet execution via @hashgraph/sdk — TESTNET ONLY.
// Operator = throwaway wallet funded from the anonymous web faucet.
// Safety: exact-amount approvals only, quote (getAmountsOut) before every
// swap, slippage cap 5%, never mainnet, never infinite approval.
import { readFileSync } from "fs";
import {
  Client,
  AccountId,
  PrivateKey,
  AccountBalanceQuery,
  TokenAssociateTransaction,
  TokenApproveTransaction,
  ContractExecuteTransaction,
  ContractCallQuery,
  ContractFunctionParameters,
  Hbar,
} from "@hashgraph/sdk";
import {
  MIRROR_NODE,
  SAUCER_V1_ROUTER_EVM,
  SAUCER_V1_ROUTER_ID,
  WHBAR_TOKEN_EVM,
  SAUCE_TOKEN_EVM,
  SAUCE_TOKEN_ID,
  XSAUCE_TOKEN_ID,
  MOTHERSHIP_EVM,
  MAX_SLIPPAGE_BPS,
} from "./config.mjs";

const ROUTER_ABI = {
  getAmountsOut: "getAmountsOut(uint256,address[])",
  swapExactETHForTokens: "swapExactETHForTokens(uint256,address[],address,uint256)",
  swapExactTokensForETH: "swapExactTokensForETH(uint256,uint256,address[],address,uint256)",
};

function loadKey() {
  return PrivateKey.fromStringECDSA(readFileSync(".hedera-wallet.key", "utf8").trim());
}

export async function resolveAccountId(evmAddress) {
  const res = await fetch(`${MIRROR_NODE}/api/v1/accounts/${evmAddress}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Mirror node lookup failed: ${res.status} (account may not be funded yet)`);
  const data = await res.json();
  return data.account; // e.g. "0.0.1234567"
}

export function getClient(accountId) {
  const client = Client.forTestnet();
  client.setOperator(AccountId.fromString(accountId), loadKey());
  return client;
}

export async function getBalances(client, accountId) {
  const q = await new AccountBalanceQuery().setAccountId(accountId).execute(client);
  const out = { hbar: Number(q.hbars.toTinybars()) / 1e8, tokens: {} };
  for (const [tokenId, bal] of q.tokens) out.tokens[tokenId.toString()] = bal.toString();
  return out;
}

export async function ensureAssociated(client, accountId, tokenId) {
  const balances = await getBalances(client, accountId);
  if (balances.tokens[tokenId] !== undefined) return { already: true };
  const tx = await new TokenAssociateTransaction()
    .setAccountId(accountId)
    .setTokenIds([tokenId])
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return { already: false, status: receipt.status.toString() };
}

// Read-only quote: how much SAUCE for X tinybars of HBAR, via router getAmountsOut.
export async function quoteHbarToSauce(client, hbarTinybars) {
  const q = await new ContractCallQuery()
    .setContractId(SAUCER_V1_ROUTER_ID)
    .setGas(200000)
    .setFunction(
      "getAmountsOut",
      new ContractFunctionParameters()
        .addUint256(BigInt(hbarTinybars))
        .addAddressArray([WHBAR_TOKEN_EVM, SAUCE_TOKEN_EVM])
    )
    .execute(client);
  const amounts = q.getUint256Array(0);
  return { amountIn: amounts[0].toString(), amountOut: amounts[1].toString() };
}

// Read-only quote: how much HBAR (tinybars) for X SAUCE base units.
export async function quoteSauceToHbar(client, sauceUnits) {
  const q = await new ContractCallQuery()
    .setContractId(SAUCER_V1_ROUTER_ID)
    .setGas(200000)
    .setFunction(
      "getAmountsOut",
      new ContractFunctionParameters()
        .addUint256(BigInt(sauceUnits))
        .addAddressArray([SAUCE_TOKEN_EVM, WHBAR_TOKEN_EVM])
    )
    .execute(client);
  const amounts = q.getUint256Array(0);
  return { amountIn: amounts[0].toString(), amountOut: amounts[1].toString() };
}

// Exact-amount HTS approval only (never unlimited). Spender = contract account id.
export async function approveToken(client, accountId, tokenId, spenderAccountId, amount) {
  const tx = await new TokenApproveTransaction()
    .setAccountId(accountId)
    .setTokenId(tokenId)
    .setSpender(spenderAccountId)
    .setAmount(BigInt(amount))
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return { status: receipt.status.toString() };
}

export async function swapHbarToSauce(client, evmAddress, hbarTinybars, amountOutMin) {
  const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 min
  const tx = await new ContractExecuteTransaction()
    .setContractId(SAUCER_V1_ROUTER_ID)
    .setGas(400000)
    .setPayableAmount(Hbar.fromTinybars(hbarTinybars))
    .setFunction(
      "swapExactETHForTokens",
      new ContractFunctionParameters()
        .addUint256(BigInt(amountOutMin))
        .addAddressArray([WHBAR_TOKEN_EVM, SAUCE_TOKEN_EVM])
        .addAddress(evmAddress)
        .addUint256(BigInt(deadline))
    )
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return { txId: tx.transactionId.toString(), status: receipt.status.toString() };
}

export async function swapSauceToHbar(client, accountId, evmAddress, sauceUnits, amountOutMin) {
  // Exact-amount approval first (never unlimited), then the swap.
  await approveToken(client, accountId, SAUCE_TOKEN_ID, SAUCER_V1_ROUTER_ID, sauceUnits);
  const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 min
  const tx = await new ContractExecuteTransaction()
    .setContractId(SAUCER_V1_ROUTER_ID)
    .setGas(400000)
    .setFunction(
      "swapExactTokensForETH",
      new ContractFunctionParameters()
        .addUint256(BigInt(sauceUnits))
        .addUint256(BigInt(amountOutMin))
        .addAddressArray([SAUCE_TOKEN_EVM, WHBAR_TOKEN_EVM])
        .addAddress(evmAddress)
        .addUint256(BigInt(deadline))
    )
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return { txId: tx.transactionId.toString(), status: receipt.status.toString() };
}

export async function stakeSauce(client, accountId, sauceUnits) {
  // Mothership.enter(uint256) — stakes SAUCE, mints xSAUCE to caller.
  // Needs exact-amount SAUCE approval to the Mothership contract first.
  await approveToken(client, accountId, SAUCE_TOKEN_ID, MOTHERSHIP_ID, sauceUnits);
  const tx = await new ContractExecuteTransaction()
    .setContractId(MOTHERSHIP_EVM)
    .setGas(300000)
    .setFunction("enter", new ContractFunctionParameters().addUint256(BigInt(sauceUnits)))
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return { txId: tx.transactionId.toString(), status: receipt.status.toString() };
}

export function minOutWithSlippage(quotedOut, slippageBps = MAX_SLIPPAGE_BPS) {
  return (BigInt(quotedOut) * BigInt(10000 - slippageBps)) / 10000n;
}
