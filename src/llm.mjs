// LLM decision engine — Gemini free tier (custom.gemini connector).
// Provider status 2026-12-02: threlay relay DEAD (401 on all models);
// APInex free tier token_limit 0 + models endpoint 525; Gemini works:
// gemini-3.5-flash-lite (primary), gemini-3.1-flash-lite (fallback).
// Prompts contain ONLY public market data — never keys or personal data.
import { execFile } from "child_process";
import { promisify } from "util";
import { MAX_TRADE_HBAR, MIN_TRADE_HBAR } from "./config.mjs";

const execFileAsync = promisify(execFile);
const GEMINI = `${process.env.HOME}/workspace/custom-connectors/custom.gemini/bin/gemini.py`;
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];

const SYSTEM = `You are the decision brain of an autonomous DeFi agent on Hedera TESTNET (play money only, tiny amounts).
You receive live market signals and must decide ONE action. Reply with ONLY a JSON object, no other text:
{"decision":"SWAP_HBAR_TO_SAUCE"|"SWAP_SAUCE_TO_HBAR"|"STAKE_SAUCE"|"HOLD","amount_hbar":<number 1-5, 0 for HOLD/STAKE uses sauce balance instead>,"amount_sauce":<number, only for STAKE_SAUCE>,"reason":"<one or two sentences, in English>","confidence":<0-1>}
Rules: never risk more than 5 HBAR in one action. Prefer HOLD when signals are weak, stale, or contradictory. A swap is only worth it when the pool price moved meaningfully vs the HBAR/USD reference or the agent's last action price. STAKE_SAUCE only makes sense when the agent already holds SAUCE. Never invent prices; use only the numbers given.`;

export async function decide(signals, portfolio, lastDecision) {
  const prompt = `${SYSTEM}\n\nLive signals (Hedera testnet, ${signals.timestamp}):\n- HBAR/USD (network exchange rate): ${signals.hbarUsd ?? "unknown"}${signals.hbarUsdError ? ` (error: ${signals.hbarUsdError})` : ""}\n- Pyth HBAR/USD: ${signals.pyth?.ok ? signals.pyth.price : "unavailable"}\n- SaucerSwap V1 WHBAR/SAUCE pool: ${signals.pool?.exists ? `pair ${signals.pool.pair}, reserves ${signals.pool.whbarReserve} HBAR / ${signals.pool.sauceReserve} SAUCE, price ${signals.pool.saucePerHbar.toFixed(4)} SAUCE per HBAR` : "pool not found"}\n\nPortfolio: ${JSON.stringify(portfolio)}\nLast decision: ${lastDecision ? JSON.stringify(lastDecision) : "none yet"}\n\nDecide now. JSON only.`;
  let lastErr = null;
  for (const model of MODELS) {
    try {
      const { stdout } = await execFileAsync("python3", [GEMINI, "generate", "--model", model, "--prompt", prompt], { timeout: 120000 });
      const raw = stdout.trim();
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      if (jsonStart === -1 || jsonEnd === -1) throw new Error(`Model ${model} returned no JSON: ` + raw.slice(0, 300));
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
      return { ...validate(parsed), model: `gemini/${model}` };
    } catch (e) {
      lastErr = e;
      console.error(`LLM model ${model} failed: ${e.message.slice(0, 200)} — trying next.`);
    }
  }
  throw new Error("All LLM models failed. Last error: " + (lastErr?.message || "unknown"));
}

function validate(d) {
  const allowed = ["SWAP_HBAR_TO_SAUCE", "SWAP_SAUCE_TO_HBAR", "STAKE_SAUCE", "HOLD"];
  if (!allowed.includes(d.decision)) throw new Error("Invalid decision: " + d.decision);
  const out = {
    decision: d.decision,
    amount_hbar: Math.min(Math.max(Number(d.amount_hbar) || 0, 0), MAX_TRADE_HBAR),
    amount_sauce: Math.max(Number(d.amount_sauce) || 0, 0),
    reason: String(d.reason || "").slice(0, 500),
    confidence: Math.min(Math.max(Number(d.confidence) || 0, 0), 1),
    raw: d,
  };
  if (out.decision === "SWAP_HBAR_TO_SAUCE" && out.amount_hbar < MIN_TRADE_HBAR) {
    out.decision = "HOLD";
    out.reason += " [clamped: amount below minimum, forced HOLD]";
  }
  return out;
}
