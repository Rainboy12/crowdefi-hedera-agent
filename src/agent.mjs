// Smartest DeFi Agent — orchestrator (Hedera TESTNET ONLY).
// Loop: signals -> LLM decision -> simulate (quote) -> execute -> log.
// Usage:
//   node src/agent.mjs --signals            # read-only: print live signals
//   node src/agent.mjs --decide             # signals + LLM decision, no tx
//   node src/agent.mjs --execute            # full loop incl. on-chain execution
//   node src/agent.mjs --status             # portfolio + decision history
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from "fs";
import { getAllSignals } from "./price.mjs";
import { decide } from "./llm.mjs";
import {
  resolveAccountId,
  getClient,
  getBalances,
  ensureAssociated,
  quoteHbarToSauce,
  swapHbarToSauce,
  quoteSauceToHbar,
  swapSauceToHbar,
  stakeSauce,
  minOutWithSlippage,
} from "./hedera.mjs";
import {
  SAUCE_TOKEN_ID,
  XSAUCE_TOKEN_ID,
  DECISIONS_LOG,
  STATE_DIR,
  HASHSCAN,
} from "./config.mjs";

const EVM_ADDRESS = readFileSync("wallet-address.txt", "utf8").trim();
const args = new Set(process.argv.slice(2));

function logDecision(entry) {
  mkdirSync(STATE_DIR, { recursive: true });
  appendFileSync(DECISIONS_LOG, JSON.stringify(entry) + "\n");
  writeFileSync(`${STATE_DIR}/last.json`, JSON.stringify(entry, null, 2));
}

function lastDecision() {
  if (!existsSync(DECISIONS_LOG)) return null;
  const lines = readFileSync(DECISIONS_LOG, "utf8").trim().split("\n").filter(Boolean);
  return lines.length ? JSON.parse(lines[lines.length - 1]) : null;
}

async function main() {
  if (args.has("--signals")) {
    const signals = await getAllSignals();
    console.log(JSON.stringify(signals, null, 2));
    return;
  }

  if (args.has("--status")) {
    const accountId = await resolveAccountId(EVM_ADDRESS);
    const client = getClient(accountId);
    const balances = await getBalances(client, accountId);
    console.log(JSON.stringify({ network: "testnet", evmAddress: EVM_ADDRESS, accountId, balances, lastDecision: lastDecision() }, null, 2));
    return;
  }

  const signals = await getAllSignals();
  console.log("Signals:", JSON.stringify(signals, null, 2));
  if (!signals.pool?.exists) {
    console.log("ABORT: WHBAR/SAUCE pool not found on testnet — cannot price a swap.");
    return;
  }
  if (signals.hbarUsd !== null && (signals.hbarUsd < 0.01 || signals.hbarUsd > 1)) {
    console.log(`WARN: HBAR/USD ${signals.hbarUsd} outside sanity range — treating as unknown.`);
    signals.hbarUsd = null;
  }

  let accountId = null;
  let client = null;
  let portfolio = { hbar: 0, tokens: {}, note: "wallet not funded yet" };
  try {
    accountId = await resolveAccountId(EVM_ADDRESS);
    client = getClient(accountId);
    portfolio = await getBalances(client, accountId);
  } catch (e) {
    console.log("Wallet lookup failed (expected before funding):", e.message);
    if (!args.has("--decide")) throw e;
  }
  console.log("Portfolio:", JSON.stringify({ accountId, ...portfolio }));

  const decision = await decide(signals, portfolio, lastDecision());
  console.log("LLM decision:", JSON.stringify(decision, null, 2));

  const entry = { timestamp: new Date().toISOString(), signals, portfolio, decision, executed: null };
  if (args.has("--decide")) {
    console.log("Dry-run only (--decide): no transaction sent.");
    logDecision(entry);
    return;
  }

  if (!args.has("--execute")) {
    console.log("Pass --execute to run the decision on-chain.");
    logDecision(entry);
    return;
  }

  // --- Execution (testnet, capped, quote first) ---
  if (decision.decision === "HOLD") {
    entry.executed = { action: "HOLD", tx: null };
    logDecision(entry);
    console.log("Decision HOLD — nothing executed.");
    return;
  }

  if (decision.decision === "SWAP_HBAR_TO_SAUCE") {
    const hbarTinybars = Math.round(decision.amount_hbar * 1e8);
    if (portfolio.hbar < decision.amount_hbar + 1) {
      entry.executed = { action: "ABORT", reason: "insufficient HBAR (need amount + ~1 HBAR fees)" };
      logDecision(entry);
      console.log("ABORT: insufficient HBAR.");
      return;
    }
    await ensureAssociated(client, accountId, SAUCE_TOKEN_ID);
    const quote = await quoteHbarToSauce(client, hbarTinybars);
    const amountOutMin = minOutWithSlippage(quote.amountOut);
    console.log(`Quote: ${hbarTinybars / 1e8} HBAR -> ~${Number(quote.amountOut) / 1e6} SAUCE (min ${Number(amountOutMin) / 1e6} after 5% slippage)`);
    const res = await swapHbarToSauce(client, EVM_ADDRESS, hbarTinybars, amountOutMin);
    entry.executed = { action: "SWAP_HBAR_TO_SAUCE", ...res, quote, hashscan: `${HASHSCAN}/transaction/${res.txId}` };
    logDecision(entry);
    console.log("Swap executed:", JSON.stringify(entry.executed, null, 2));
    return;
  }

  if (decision.decision === "STAKE_SAUCE") {
    const sauceBal = BigInt(portfolio.tokens[SAUCE_TOKEN_ID] || "0");
    const stakeUnits = BigInt(Math.round(decision.amount_sauce * 1e6));
    const amount = stakeUnits > 0n && stakeUnits <= sauceBal ? stakeUnits : sauceBal / 2n;
    if (amount <= 0n) {
      entry.executed = { action: "ABORT", reason: "no SAUCE balance to stake" };
      logDecision(entry);
      console.log("ABORT: no SAUCE to stake.");
      return;
    }
    await ensureAssociated(client, accountId, XSAUCE_TOKEN_ID);
    const res = await stakeSauce(client, accountId, amount);
    entry.executed = { action: "STAKE_SAUCE", sauceStaked: (Number(amount) / 1e6).toString(), ...res, hashscan: `${HASHSCAN}/transaction/${res.txId}` };
    logDecision(entry);
    console.log("Stake executed:", JSON.stringify(entry.executed, null, 2));
    return;
  }

  if (decision.decision === "SWAP_SAUCE_TO_HBAR") {
    const sauceBal = BigInt(portfolio.tokens[SAUCE_TOKEN_ID] || "0");
    const sellUnits = BigInt(Math.round(decision.amount_sauce * 1e6)) || sauceBal / 2n;
    if (sauceBal <= 0n || sellUnits <= 0n) {
      entry.executed = { action: "ABORT", reason: "no SAUCE balance to sell" };
      logDecision(entry);
      console.log("ABORT: no SAUCE to sell.");
      return;
    }
    const amount = sellUnits <= sauceBal ? sellUnits : sauceBal;
    const quote = await quoteSauceToHbar(client, amount);
    const amountOutMin = minOutWithSlippage(quote.amountOut);
    console.log(`Quote: ${Number(amount) / 1e6} SAUCE -> ~${Number(quote.amountOut) / 1e8} HBAR (min ${Number(amountOutMin) / 1e8} after 5% slippage)`);
    const res = await swapSauceToHbar(client, accountId, EVM_ADDRESS, amount, amountOutMin);
    entry.executed = { action: "SWAP_SAUCE_TO_HBAR", sauceSold: (Number(amount) / 1e6).toString(), ...res, quote, hashscan: `${HASHSCAN}/transaction/${res.txId}` };
    logDecision(entry);
    console.log("Reverse swap executed:", JSON.stringify(entry.executed, null, 2));
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("AGENT ERROR:", e.message);
    process.exit(1);
  });
