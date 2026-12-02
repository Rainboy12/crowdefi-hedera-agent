# STATUS — Hedera Agentic Markets (Smartest DeFi Agent)
- Hackathon: ETHGlobal Agentic Markets, async, 3–10 Des 2026. Submit deadline: Senin 7 Des 2026 12:00 WIB.
- Track: Smartest DeFi Agent ($7.000: 1st $4.000 / 2nd $2.000 / 3rd $1.000). Syarat: agen AI memutuskan sendiri + eksekusi >=1 aksi DeFi di Hedera testnet, repo GitHub publik + README, video demo <=5 menit.
- Koordinator build: subagent (dimulai 2 Des ~10:07 WIB).

## Riset terverifikasi (2 Des 2026)
- Mirror node testnet https://testnet.mirrornode.hedera.com — REACHABLE (HTTP 200).
- Hedera testnet RPC (EVM): https://testnet.hashio.io/api
- portal.hedera.com — 403 dari VM (Cloudflare). Faucet web tetap bisa dipakai lewat browser agen utama.
- Faucet web (anonim, tanpa login): masukkan alamat EVM -> terima 10 test HBAR/hari (angka 100 butuh sign-in akun Portal — dikoreksi 2 Des 2026, faucet yang dipakai memberi 10 HBAR), auto-create akun (hollow account). Untuk bisa belanja, akun harus dilengkapi dengan memakai kunci ECDSA yang sama sebagai fee payer.
- Faucet API (POST /api/disbursement/cli) — BUTUH Portal account + Personal Access Token. BLOKIR untuk build ini (tidak boleh daftar akun yang butuh login user). Jalur faucet = web faucet via browser agen utama.
- SaucerSwap testnet (docs.saucerswap.finance, diverifikasi via search): V1 Router 0.0.19264, V1 Factory 0.0.9959, V2 Factory 0.0.1197038, V2 SwapRouter 0.0.1414040, V2 QuoterV2 0.0.1390002, WHBAR 0.0.15057 (token 0.0.15058), SAUCE testnet 0.0.1183558, xSAUCE 0.0.1418651, Masterchef 0.0.1179171, Mothership 0.0.1418650.
- Node v24.22.1, npm 10.9.4. threlay helper ada di ~/workspace/custom-connectors/custom.threlay/bin/threlay.py.
- Riset DeFi detail (swap flow V1, USDC testnet, Bonzo, Pyth) — didelegasikan ke subagent riset, menunggu hasil.

## Blokir / menunggu
- [x] Wallet testnet throwaway: dibuat + didanai 10 HBAR (akun 0.0.11696331).
- [x] Hasil riset DeFi subagent (swap USDC/SAUCE, Bonzo, Pyth) — diterima 2 Des ~10:07 WIB.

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
- Key: .hedera-wallet.key (mode 600, TIDAK PERNAH dicetak). Hedera account: **0.0.11696331**.
- STATUS FUNDING: **DIDANAI 2 Des 2026 ~11:25 WIB — 10 HBAR** (1,000,000,000 tinybars) via portal.hedera.com anonymous faucet (limit anon 10 HBAR/hari, BUKAN 100 — angka 100 butuh sign-in akun Portal). Faucet tx 0.0.2-1796185532-331969941, SUCCESS. Akun dibuat sebagai hollow account, `max_automatic_token_associations: -1` (unlimited — transfer HTS auto-associate, tidak perlu TokenAssociateTransaction).

## Provider LLM (2 Des ~10:15 WIB)
- threlay MATI (401 semua model — shared key dirotasi/kadaluarsa). JANGAN dipakai sampai key baru diverifikasi.
- APInex: balance $0.17, free tier token_limit 0, endpoint models 525 SSL handshake failed — tidak bisa diandalkan sekarang.
- Gemini free tier JALAN: gemini-3.5-flash-lite (primer) + gemini-3.1-flash-lite OK; gemini-3.8-flash 503 (high demand); gemini-2.5-flash-lite pensiun (404). Agen pakai Gemini dengan fallback berurutan. Prompt hanya berisi data pasar publik.

## Sinyal live terverifikasi (2 Des ~10:11 WIB)
- Pool WHBAR/SAUCE V1 ADA: pair 0xfE7CC3cEb7b1128bfC3889184E2d5561BF74bfb3, reserve 75,334.6 HBAR / 4,297,657.7 SAUCE, harga 57.05 SAUCE/HBAR.
- HBAR/USD via kontrak 0x168: $0.05106 — COCOK dengan CoinGecko $0.05107 (formula benar: tinycents/1e10).
- Pyth Hermes REST: 401 (butuh API key) — fallback 0x168 sudah cukup.
- CATATAN: harga pool testnet terdistorsi vs mainnet (SAUCE implisit $0.0009 vs CoinGecko $0.0077) — agen trading harga pool testnet, dan README/demo harus jujur soal ini.

## Progres build (2 Des ~10:20 WIB)
- [x] npm install @hashgraph/sdk 2.81.0 + ethers
- [x] Wallet throwaway dibuat (EVM 0x8B541d59D71b1723c0f740cBDfEe12927d0f80b9, key mode 600)
- [x] Sinyal live terverifikasi: pool WHBAR/SAUCE ADA (57.05 SAUCE/HBAR), HBAR/USD $0.05106 (cocok CoinGecko), Pyth 401
- [x] LLM decide loop JALAN end-to-end (Gemini 3.5-flash-lite, JSON tervalidasi; HOLD saat wallet kosong — benar)
- [x] Agen lengkap: sense -> reason -> check -> simulate (quote) -> execute; swap 2 arah + stake Mothership + approval exact-amount
- [x] Repo publik: https://github.com/Rainboy12/crowdefi-hedera-agent (commit 3317189)
- [x] README, demo/DEMO-SCRIPT.md, SUBMISSION.md (draft)
- [x] FUNDING WALLET — 10 HBAR masuk 2 Des 11:25 WIB (akun 0.0.11696331)
- [x] Uji quote + eksekusi swap HBAR->SAUCE live — BERHASIL 2 Des 11:35 WIB (lihat "Eksekusi live" di bawah)
- [x] Stake SAUCE di Mothership + verifikasi HashScan — BERHASIL 2 Des 11:40 WIB
- [ ] Rekam video demo (<=5 mnt, screen capture — media.generate_video DIBLOKIR)
- [ ] Submit ETHGlobal (agen utama, sebelum 7 Des 12:00 WIB)

## Eksekusi live (2 Des 2026, koordinator build lanjutan)
Semua tx terverifikasi di mirror node testnet + HashScan. Detail lengkap di state/decisions.jsonl.

### Temuan transport (penting)
- **gRPC @hashgraph/sdk MATI dari VM ini**: setiap query gRPC (AccountBalanceQuery dll) gagal `DEADLINE_EXCEEDED` setelah 10 retry (~85 dtk), padahal TCP ke 0.testnet.hedera.com:50211 terbuka. Kemungkinan egress proxy mengganggu HTTP/2 gRPC.
- **Pivot: eksekusi pindah ke EVM JSON-RPC (hashio) + ethers + mirror-node REST.** `src/hedera.mjs` ditulis ulang: fungsi dan signature sama (jadi `src/agent.mjs --execute` tetap jalan), tapi di dalamnya pakai `JsonRpcProvider(https://testnet.hashio.io/api)`, `ethers.Wallet` (key ECDSA mentah), `eth_call` untuk quote, dan pengiriman tx EVM untuk swap/stake/approve. Token approval HTS via ERC20 `approve()` (HIP-583) ke alamat long-zero spender.
- **Bug SDK lain yang diperbaiki**: `TokenApproveTransaction` TIDAK ADA di SDK 2.81.0 (diganti `AccountAllowanceApproveTransaction` — sudah tidak relevan setelah pivot EVM); `MOTHERSHIP_ID` dipakai di `stakeSauce` tapi tidak pernah di-import; `src/agent.mjs` tidak pernah `process.exit` sehingga proses menggantung setelah selesai (client SDK menahan event loop) — ditambah `process.exit(0)`.

### Gas: HTS precompile SANGAT mahal (pelajaran utama)
- Swap HBAR->SAUCE: estimasi gas **~948.335** (bukan ~400k seperti contoh SDK). Limit 400k pertama REVERT (`CONTRACT_REVERT_EXECUTED`, fee 0,651 HBAR hangus), limit 1,2M berhasil.
- Approve SAUCE (ERC20 via precompile): estimasi **~821.699** gas. Limit 150k pertama `INSUFFICIENT_GAS` (fee 0,251 HBAR hangus), limit 1M berhasil.
- Mothership `enter`: estimasi **~893.827** gas, limit 1,2M berhasil.
- Biaya gas testnet ~1,66e12 wei/unit: satu tx HTS-heavy ≈ 1,2–1,4 HBAR. Total biaya 2 Des: ~6,04 HBAR fee + 1 HBAR nilai swap dari 10 HBAR awal.

### Transaksi (semua SUCCESS kecuali 2 percobaan pertama yang gagal karena gas)
| # | Aksi | Tx (HashScan testnet) | Hasil |
|---|---|---|---|
| 1 | Swap 1 HBAR -> SAUCE (percobaan 1, gas 400k) | Hedera tx 0.0.7314364-1796186474-015989434 | CONTRACT_REVERT_EXECUTED, fee 0,651 HBAR |
| 2 | Approve SAUCE (percobaan 1, gas 150k) | Hedera tx 0.0.7314364-1796186576-261515463 | INSUFFICIENT_GAS, fee 0,251 HBAR |
| 3 | **Swap 1 HBAR -> 56,860621 SAUCE** | https://hashscan.io/testnet/transaction/0x11aa97191daa41930f2e36fe5fdff93835ee529bda03b8038eab970e08749e2a | SUCCESS, fee 1,408 HBAR |
| 4 | Approve SAUCE 28 (exact) ke Mothership | https://hashscan.io/testnet/transaction/0x9f9d0f4cbf74be3231178d3992d5f2d0617ecccf064e21eb36da7615f4367829 | SUCCESS, fee 1,207 HBAR |
| 5 | **Stake 28 SAUCE -> 27,914964 xSAUCE** (Mothership.enter) | https://hashscan.io/testnet/transaction/0xcc7659f4faed2ce7ea4d57aba4e1fe413ba2477a7d07cf5339718abe08d61229 | SUCCESS, fee 1,321 HBAR |

Catatan kejujuran untuk demo/submission:
- Keputusan LLM dry-run (`--decide`) adalah SWAP_HBAR_TO_SAUCE 5 HBAR (confidence 0,9). Saat `--execute` dijalankan, LLM me-roll ulang dan menjawab HOLD ("harga identik dengan cek sebelumnya") — varians LLM pada sinyal yang sama. Swap 1 HBAR yang dieksekusi adalah keputusan SWAP yang sudah tercatat itu, dengan ukuran dipangkas ke 1 HBAR sesuai instruksi brief ("~1 HBAR"). Ini dicatat transparan di decisions.jsonl — bukan klaim bahwa LLM memutuskan 1 HBAR.
- Approve dieksekusi 2x dengan jumlah exact yang sama (sekali di skrip koordinator, sekali di dalam `stakeSauce()`) — boros ~1,2 HBAR, tidak berbahaya, sudah dicatat.
- Saldo akhir 2 Des 11:40 WIB: **HBAR 2,96065772, SAUCE 28,860621, xSAUCE 27,914964**. Sisa HBAR cukup untuk ~2 tx HTS lagi; faucet anon memberi 10 HBAR/hari kalau perlu top-up sebelum demo.
