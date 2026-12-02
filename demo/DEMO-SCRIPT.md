# Demo video script — CrowDeFi (max 5 minutes)
Target: show the agent DECIDING and ACTING, with on-chain proof. No simulated
data presented as real; every number on screen is a live testnet read or a
real transaction.

## Shot list (record terminal + browser, narrate in English, captions burned in)

| # | Time | Visual | Narration |
| --- | --- | --- | --- |
| 1 | 0:00–0:25 | Title card: "CrowDeFi — an AI agent that thinks before it trades. Hedera testnet." | "Meet CrowDeFi. It doesn't follow a fixed rule. Every cycle it reads the live market, reasons about it, and only then acts on-chain." |
| 2 | 0:25–1:15 | Terminal: `node src/agent.mjs --signals` — pool reserves, 57.05 SAUCE/HBAR, HBAR/USD $0.05106. | "First it senses. Live SaucerSwap pool reserves, and the HBAR dollar price from Hedera's own exchange-rate contract — verified against CoinGecko." |
| 3 | 1:15–2:15 | Terminal: `node src/agent.mjs --decide` — the JSON decision with reason + confidence. Highlight the reason field. | "Then it reasons. The model sees the signals, the portfolio, and the last decision — and returns one action with its reasoning. No hardcoded buy rule." |
| 4 | 2:15–3:45 | Terminal: `node src/agent.mjs --execute` — quote, swap tx sent, receipt SUCCESS. Cut to HashScan testnet tx page showing the swap. | "Then it acts. Quote first, five percent slippage cap, then the real swap on testnet. Here it is on HashScan — a real transaction, not a simulation." |
| 5 | 3:45–4:30 | Terminal: `node src/agent.mjs --status` + second cycle staking SAUCE on the Mothership; xSAUCE balance appears. HashScan for the stake tx. | "The agent keeps going — it stakes the SAUCE it just bought. Balance, positions, and every decision are logged." |
| 6 | 4:30–5:00 | `state/decisions.jsonl` on screen + repo README. Closing card with repo URL. | "Every decision, its reason, and its transaction hash — all public in the repo. CrowDeFi: sense, reason, act. On Hedera testnet." |

## Production notes
- media.generate_video is region-blocked: do NOT use it. Record the terminal
  with a screen recorder, or render with ffmpeg/Remotion from screenshots.
- Keep each HashScan shot on screen ≥ 5 seconds so the tx hash is readable.
- If a live run fails on recording day, use the logged decisions + HashScan
  links from state/decisions.jsonl (real past runs, not staged).
