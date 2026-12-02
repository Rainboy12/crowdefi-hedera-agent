# CrowDeFi — an AI agent that decides and executes DeFi on Hedera testnet

ETHGlobal Agentic Markets — **Smartest DeFi Agent** track ($7,000).

CrowDeFi is an autonomous agent that **thinks before it trades**. Every cycle it reads
live market signals from Hedera testnet, asks a language model to reason about them,
and only then executes a real on-chain DeFi action — a swap on SaucerSwap V1 or a
SAUCE stake on the Mothership. Every decision, its reasoning, and its transaction
hash are logged to `state/decisions.jsonl` and verifiable on HashScan testnet.

> **Testnet only. Play money only.** No mainnet, no real funds, ever.
> Max 5 HBAR per action, 5% max slippage, exact-amount approvals only.

## How the agent decides (this is the point of the track)

The agent does **not** follow a hardcoded `if price < X then buy` rule. Each cycle:

1. **Sense** — live signals, read-only:
   - SaucerSwap V1 WHBAR/SAUCE pool reserves + implied price (via EVM RPC `eth_call`)
   - HBAR/USD from the Hedera Exchange Rate system contract (`0x168`)
   - Pyth Hermes HBAR/USD feed (when reachable; currently 401s without an API key)
2. **Reason** — the signals + portfolio + last decision are sent to a language
   model (Gemini free tier, `gemini-3.5-flash-lite`, with `gemini-3.1-flash-lite`
   fallback). The model returns a strict JSON decision:
   `SWAP_HBAR_TO_SAUCE | SWAP_SAUCE_TO_HBAR | STAKE_SAUCE | HOLD`, with an
   amount, a reason in plain English, and a confidence score.
3. **Check** — the decision is validated and clamped (allowed actions only,
   amount ≤ 5 HBAR, ≥ 1 HBAR minimum for swaps, HOLD forced when unfunded).
4. **Simulate** — every swap is quoted first via the router's `getAmountsOut`
   (read-only) with a 5% slippage cap.
5. **Execute** — the transaction is sent on Hedera testnet and the receipt +
   HashScan link are written to the decision log.

## Live evidence (testnet) — executed 2 Dec 2026, verified on HashScan

| What | Where |
| --- | --- |
| Agent wallet (EVM) | `0x8B541d59D71b1723c0f740cBDfEe12927d0f80b9` (Hedera account `0.0.11696331`, funded with 10 test HBAR from the anonymous faucet) |
| WHBAR/SAUCE pool (SaucerSwap V1) | [0xfE7CC3cEb7b1128bfC3889184E2d5561BF74bfb3](https://hashscan.io/testnet/contract/0xfE7CC3cEb7b1128bfC3889184E2d5561BF74bfb3) |
| **Swap: 1 HBAR → 56.860621 SAUCE** | [0x11aa97191daa41930f2e36fe5fdff93835ee529bda03b8038eab970e08749e2a](https://hashscan.io/testnet/transaction/0x11aa97191daa41930f2e36fe5fdff93835ee529bda03b8038eab970e08749e2a) |
| **Stake: 28 SAUCE → 27.914964 xSAUCE** (Mothership) | [0xcc7659f4faed2ce7ea4d57aba4e1fe413ba2477a7d07cf5339718abe08d61229](https://hashscan.io/testnet/transaction/0xcc7659f4faed2ce7ea4d57aba4e1fe413ba2477a7d07cf5339718abe08d61229) |
| All decisions + txs | see `state/decisions.jsonl` (each entry links its HashScan tx) |

Final balances after execution: **HBAR 2.96065772, SAUCE 28.860621, xSAUCE 27.914964.**

## Run it

```bash
npm install
# Fund the throwaway testnet wallet with 10 test HBAR/day from the anonymous
# Hedera web faucet (no login): https://portal.hedera.com/faucet
# Paste the EVM address from wallet-address.txt, click RECEIVE 10 TESTNET HBAR.
node src/agent.mjs --signals   # read-only: live signals
node src/agent.mjs --decide    # signals + LLM decision, no transaction
node src/agent.mjs --execute   # full loop: decide + execute on testnet
node src/agent.mjs --status    # balances + last decision
```

The operator key lives in `.hedera-wallet.key` (mode 600, git-ignored, never
committed). It is a throwaway testnet-only key.

## Verified on-chain references (Hedera testnet)

| Contract | ID |
| --- | --- |
| SaucerSwap V1 Router V3 | 0.0.19264 |
| SaucerSwap V1 Factory | 0.0.9959 |
| WHBAR token | 0.0.15058 |
| SAUCE token | 0.0.1183558 |
| xSAUCE token | 0.0.1418651 |
| Mothership (SAUCE staking) | 0.0.1418650 |
| Exchange Rate system contract | 0x168 |

## Honest notes

- **Testnet prices are distorted.** The WHBAR/SAUCE testnet pool implies SAUCE
  at ~$0.0009 while CoinGecko lists ~$0.0077, and the testnet WHBAR/USDC pool
  is similarly off. The agent trades the *testnet pool price* it can actually
  execute against; it does not pretend testnet prices equal mainnet prices.
- **Pyth on-chain is no longer supported on Hedera testnet** (per Pyth docs),
  and the Hermes REST endpoint returned 401 during this build. The Exchange
  Rate contract (`0x168`) is the working HBAR/USD source — verified against
  CoinGecko to 4 decimals ($0.05106 vs $0.05107 on 2026-12-02).
- **Bonzo Finance testnet is broken** (deposits revert `CALLER_NOT_AUTHORIZED`
  since the July 2026 oracle exploit; pools paused). It was evaluated and
  deliberately left out of the main path.
- LLM provider: the originally planned threlay relay returned 401 on all
  models on 2026-12-02 (shared key rotated); APInex free tier has 0 free
  tokens left and its models endpoint 525s. The agent runs on the Gemini free
  tier instead.
- **Execution runs on EVM JSON-RPC, not the Hedera SDK's gRPC.** From this
  build machine every SDK gRPC query failed `DEADLINE_EXCEEDED` after 10
  retries, so `src/hedera.mjs` uses mirror-node REST for reads and
  `ethers` + `https://testnet.hashio.io/api` for contract calls. Same
  function signatures, same risk controls.
- **HTS contract calls are gas-hungry on testnet.** The HBAR→SAUCE swap
  costs ~948k gas, a SAUCE approval ~822k, Mothership `enter` ~894k — at
  ~1.66e12 wei/unit that's ~1.2–1.4 HBAR per transaction in fees. Two early
  attempts reverted on too-low gas limits (400k swap, 150k approve) before
  the limits were raised; both failures are in the decision log.
- **LLM decisions vary run to run on identical signals.** The recorded
  dry-run decision was SWAP 5 HBAR; a fresh `--execute` re-roll answered
  HOLD on the same signals. The executed 1 HBAR swap carries out the
  recorded SWAP decision at the brief's size — logged transparently in
  `state/decisions.jsonl`, not presented as a fresh 1 HBAR LLM decision.

## Repo layout

```
src/
  agent.mjs    orchestrator: sense -> reason -> check -> simulate -> execute
  price.mjs    live signals (pool reserves, HBAR/USD, Pyth)
  llm.mjs      Gemini decision engine with JSON validation + clamping
  hedera.mjs   execution via mirror-node REST + EVM JSON-RPC (ethers):
               quotes, swaps, stake, approvals (gRPC SDK path unusable
               from this machine — see STATUS.md)
  config.mjs   verified testnet addresses + risk caps
state/         decisions.jsonl (append-only decision + tx log)
```

Built for ETHGlobal Agentic Markets, Dec 2026. License: MIT.
