# ETHGlobal Agentic Markets — submission draft (Smartest DeFi Agent)
# NOTE: submission itself is done by the main agent in the browser. Do NOT submit from here.

Title: CrowDeFi — an AI agent that decides and executes DeFi on Hedera testnet

Track: Smartest DeFi Agent ($7,000)

Short description:
CrowDeFi is an autonomous DeFi agent on Hedera testnet that thinks before it
trades. Each cycle it reads live market signals (SaucerSwap V1 pool reserves,
HBAR/USD from Hedera's Exchange Rate contract), asks a language model to
reason about them, and executes the model's decision on-chain — a real swap or
stake, with the reasoning and transaction hash logged and verifiable on
HashScan. No hardcoded buy/sell rule: the decision is genuinely produced by
the model from live data, then validated, quoted, and capped (max 5 HBAR,
5% slippage, exact-amount approvals).

Repo: https://github.com/Rainboy12/crowdefi-hedera-agent
Demo video: (link TBD after recording, max 5 min)

What it does:
- Senses live testnet markets (pool reserves via eth_call, HBAR/USD via 0x168)
- Reasons with an LLM (Gemini free tier) returning a strict JSON decision
- Simulates every swap with a router quote before executing
- Executes on Hedera testnet: HBAR->SAUCE swap on SaucerSwap V1, SAUCE stake
  on the Mothership, and the reverse swap
- Logs every decision + reason + tx hash to state/decisions.jsonl

Testnet evidence (executed 2 Dec 2026, verified on HashScan testnet):
- Agent wallet: 0x8B541d59D71b1723c0f740cBDfEe12927d0f80b9 (Hedera account 0.0.11696331, funded 10 test HBAR from the anonymous faucet)
- WHBAR/SAUCE pool: 0xfE7CC3cEb7b1128bfC3889184E2d5561BF74bfb3
- **Swap 1 HBAR → 56.860621 SAUCE**: https://hashscan.io/testnet/transaction/0x11aa97191daa41930f2e36fe5fdff93835ee529bda03b8038eab970e08749e2a
- **Stake 28 SAUCE → 27.914964 xSAUCE (Mothership)**: https://hashscan.io/testnet/transaction/0xcc7659f4faed2ce7ea4d57aba4e1fe413ba2477a7d07cf5339718abe08d61229
- Final balances: HBAR 2.96065772, SAUCE 28.860621, xSAUCE 27.914964
- Full decision + tx log: state/decisions.jsonl (HashScan link per entry)

Built with: Node.js, ethers, mirror-node REST, Gemini free tier.
Testnet only, no mainnet, no real funds.
