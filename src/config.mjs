// Hedera Agentic Markets — Smartest DeFi Agent (TESTNET ONLY)
// All values verified live 2026-12-02. See STATUS.md + hedera-defi-testnet-research-2026-12-02.md
export const NETWORK = "testnet";
export const MIRROR_NODE = "https://testnet.mirrornode.hedera.com";
export const EVM_RPC = "https://testnet.hashio.io/api";
export const HASHSCAN = "https://hashscan.io/testnet";

// SaucerSwap V1 (Uniswap V2 fork) — testnet
export const SAUCER_V1_ROUTER_ID = "0.0.19264";
export const SAUCER_V1_ROUTER_EVM = "0x0000000000000000000000000000000000004b40";
export const SAUCER_V1_FACTORY_ID = "0.0.9959";
export const SAUCER_V1_FACTORY_EVM = "0x00000000000000000000000000000000000026e7";
export const WHBAR_TOKEN_ID = "0.0.15058";
export const WHBAR_TOKEN_EVM = "0x0000000000000000000000000000000000003ad2";
export const SAUCE_TOKEN_ID = "0.0.1183558";
export const SAUCE_TOKEN_EVM = "0x0000000000000000000000000000000000120f46";
export const XSAUCE_TOKEN_ID = "0.0.1418651";
export const MOTHERSHIP_ID = "0.0.1418650";
export const MOTHERSHIP_EVM = "0x000000000000000000000000000000000015a59a"; // 0.0.1418650 as long-zero
export const USDC_CIRCLE_TESTNET_ID = "0.0.429274"; // Circle official, faucet.circle.com

// Hedera Exchange Rate system contract (0x168) — HBAR/USD fallback price
export const EXCHANGE_RATE_EVM = "0x0000000000000000000000000000000000000168";

// Risk controls (hard caps, testnet play money only)
export const MAX_TRADE_HBAR = 5; // max HBAR per single swap
export const MIN_TRADE_HBAR = 1;
export const MAX_SLIPPAGE_BPS = 500; // 5%
export const DECIMALS_HBAR = 8;
export const DECIMALS_SAUCE = 6;

export const STATE_DIR = "state";
export const DECISIONS_LOG = "state/decisions.jsonl";
