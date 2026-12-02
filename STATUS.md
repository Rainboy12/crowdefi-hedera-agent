# STATUS — Hedera Agentic Markets (Smartest DeFi Agent)
- Hackathon: ETHGlobal Agentic Markets, async, 3–10 Des 2026. Submit deadline: Senin 7 Des 2026 12:00 WIB.
- Track: Smartest DeFi Agent ($7.000: 1st $4.000 / 2nd $2.000 / 3rd $1.000). Syarat: agen AI memutuskan sendiri + eksekusi >=1 aksi DeFi di Hedera testnet, repo GitHub publik + README, video demo <=5 menit.
- Koordinator build: subagent (dimulai 2 Des ~10:07 WIB).

## Riset terverifikasi (2 Des 2026)
- Mirror node testnet https://testnet.mirrornode.hedera.com — REACHABLE (HTTP 200).
- Hedera testnet RPC (EVM): https://testnet.hashio.io/api
- portal.hedera.com — 403 dari VM (Cloudflare). Faucet web tetap bisa dipakai lewat browser agen utama.
- Faucet web (anonim, tanpa login): masukkan alamat EVM -> terima 100 test HBAR, auto-create akun (hollow account). Untuk bisa belanja, akun harus dilengkapi dengan memakai kunci ECDSA yang sama sebagai fee payer.
- Faucet API (POST /api/disbursement/cli) — BUTUH Portal account + Personal Access Token. BLOKIR untuk build ini (tidak boleh daftar akun yang butuh login user). Jalur faucet = web faucet via browser agen utama.
- SaucerSwap testnet (docs.saucerswap.finance, diverifikasi via search): V1 Router 0.0.19264, V1 Factory 0.0.9959, V2 Factory 0.0.1197038, V2 SwapRouter 0.0.1414040, V2 QuoterV2 0.0.1390002, WHBAR 0.0.15057 (token 0.0.15058), SAUCE testnet 0.0.1183558, xSAUCE 0.0.1418651, Masterchef 0.0.1179171, Mothership 0.0.1418650.
- Node v24.22.1, npm 10.9.4. threlay helper ada di ~/workspace/custom-connectors/custom.threlay/bin/threlay.py.
- Riset DeFi detail (swap flow V1, USDC testnet, Bonzo, Pyth) — didelegasikan ke subagent riset, menunggu hasil.

## Blokir / menunggu
- [ ] Wallet testnet throwaway: generate keypair ECDSA (belum), lalu minta agen utama danai via web faucet (100 test HBAR).
- [ ] Hasil riset DeFi subagent (swap USDC/SAUCE, Bonzo, Pyth).

## Progres build
- [x] Workspace + STATUS.md
- [ ] npm install @hashgraph/sdk + ethers
- [ ] Wallet + funding
- [ ] Agen: sinyal live -> LLM decide -> eksekusi swap testnet -> log tx
- [ ] Repo GitHub Rainboy12 + README
- [ ] Video demo (script + frames, ffmpeg/Remotion)
- [ ] Teks submission

## Riset DeFi (subagent, 2 Des ~10:07 WIB) — laporan lengkap: ~/workspace/hedera-defi-testnet-research-2026-12-02.md
- Jalur utama: Swap V1 HBAR -> SAUCE, lalu stake SAUCE di Mothership (enter/leave, tanpa lockup).
- Router V3 0.0.19264 (EVM 0x...4b40); fungsi swap: swapExactETHForTokens(amountOutMin, path, to, deadline) payable; baliknya swapExactTokensForETH (butuh allowance exact-amount ke router). Path pakai WHBAR token 0x...3aD2 (BUKAN helper 0x...3aD1). SAUCE 0.0.1183558 (EVM 0x...120f46).
- WHBAR-USDC testnet ADA tapi harga terdistorsi (HBAR $2.28 vs oracle ~$0.094) — jangan pakai sebagai oracle. USDC testnet: Circle resmi 0.0.429274 (faucet.circle.com, 20 USDC/2 jam) vs USDC lama 0.0.5449.
- Bonzo Finance testnet BROKEN (deposit revert CALLER_NOT_AUTHORIZED, exploit oracle Jul 2026, pool di-pause) — stretch goal saja, jangan jalur utama.
- Pyth on-chain Hedera testnet TIDAK LAGI DIDUKUNG (docs Pyth). Feed HBAR/USD 0xf2ef5dc6... terverifikasi tapi Hermes REST 401 saat riset (mungkin butuh API key). Fallback harga: Exchange Rate system contract 0x168 (tinycentsToTinybars / tinybarsToTinycents).
- SDK: @hashgraph/sdk 2.81.0 TERPASANG (sudah diganti nama @hiero-ledger/sdk 2.85.0, API sama; tetap pakai 2.81.0).
- Mothership 0.0.1418650: enter(uint256) gas ~100k, leave(uint256); butuh associate xSAUCE + approve SAUCE exact-amount.
- Masterchef 0.0.1179171: alamat verified, pid farm testnet UNVERIFIED (query poolLength()/poolInfo on-chain dulu).

## Wallet testnet (throwaway)
- EVM address: 0x8B541d59D71b1723c0f740cBDfEe12927d0f80b9
- Key: .hedera-wallet.key (mode 600, TIDAK PERNAH dicetak). Account ID Hedera: belum ada (dibuat faucet saat funding).
- STATUS FUNDING: BELUM DIDANAI — perlu agen utama danai 100 test HBAR via web faucet https://portal.hedera.com/faucet (anonim, tanpa login; masukkan alamat EVM di atas, klik RECEIVE 100 TESTNET HBAR).

## Provider LLM (2 Des ~10:15 WIB)
- threlay MATI (401 semua model — shared key dirotasi/kadaluarsa). JANGAN dipakai sampai key baru diverifikasi.
- APInex: balance $0.17, free tier token_limit 0, endpoint models 525 SSL handshake failed — tidak bisa diandalkan sekarang.
- Gemini free tier JALAN: gemini-3.5-flash-lite (primer) + gemini-3.1-flash-lite OK; gemini-3.8-flash 503 (high demand); gemini-2.5-flash-lite pensiun (404). Agen pakai Gemini dengan fallback berurutan. Prompt hanya berisi data pasar publik.

## Sinyal live terverifikasi (2 Des ~10:11 WIB)
- Pool WHBAR/SAUCE V1 ADA: pair 0xfE7CC3cEb7b1128bfC3889184E2d5561BF74bfb3, reserve 75,334.6 HBAR / 4,297,657.7 SAUCE, harga 57.05 SAUCE/HBAR.
- HBAR/USD via kontrak 0x168: $0.05106 — COCOK dengan CoinGecko $0.05107 (formula benar: tinycents/1e10).
- Pyth Hermes REST: 401 (butuh API key) — fallback 0x168 sudah cukup.
- CATATAN: harga pool testnet terdistorsi vs mainnet (SAUCE implisit $0.0009 vs CoinGecko $0.0077) — agen trading harga pool testnet, dan README/demo harus jujur soal ini.
