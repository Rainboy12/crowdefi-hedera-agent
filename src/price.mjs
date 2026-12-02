// Live market signals from Hedera testnet — all read-only, no signing.
// Sources: SaucerSwap V1 pool reserves via EVM RPC eth_call, HBAR/USD via
// Exchange Rate system contract 0x168, Pyth Hermes REST (optional).
import { JsonRpcProvider, Contract } from "ethers";
import {
  EVM_RPC,
  SAUCER_V1_FACTORY_EVM,
  WHBAR_TOKEN_EVM,
  SAUCE_TOKEN_EVM,
  EXCHANGE_RATE_EVM,
} from "./config.mjs";

const FACTORY_ABI = [
  "function getPair(address tokenA, address tokenB) external view returns (address pair)",
];
const PAIR_ABI = [
  "function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
  "function token0() external view returns (address)",
  "function token1() external view returns (address)",
  "function totalSupply() external view returns (uint256)",
];
const EXCHANGE_RATE_ABI = [
  "function tinybarsToTinycents(uint256 tinybars) external view returns (uint256)",
];

const provider = new JsonRpcProvider(EVM_RPC);

export async function getSaucePool() {
  const factory = new Contract(SAUCER_V1_FACTORY_EVM, FACTORY_ABI, provider);
  const pairAddr = await factory.getPair(WHBAR_TOKEN_EVM, SAUCE_TOKEN_EVM);
  if (pairAddr === "0x0000000000000000000000000000000000000000") {
    return { exists: false, pair: null };
  }
  const pair = new Contract(pairAddr, PAIR_ABI, provider);
  const [token0, reserves] = await Promise.all([pair.token0(), pair.getReserves()]);
  const isWhbarFirst = token0.toLowerCase() === WHBAR_TOKEN_EVM.toLowerCase();
  const whbarReserve = isWhbarFirst ? reserves[0] : reserves[1]; // 8 decimals
  const sauceReserve = isWhbarFirst ? reserves[1] : reserves[0]; // 6 decimals
  // Price: SAUCE per HBAR and HBAR per SAUCE (human units)
  const whbarHuman = Number(whbarReserve) / 1e8;
  const sauceHuman = Number(sauceReserve) / 1e6;
  return {
    exists: true,
    pair: pairAddr,
    whbarReserve: whbarHuman,
    sauceReserve: sauceHuman,
    saucePerHbar: sauceHuman / whbarHuman,
    hbarPerSauce: whbarHuman / sauceHuman,
  };
}

export async function getHbarUsd() {
  // Exchange Rate contract: tinycents for 1 HBAR. 1 tinycent = 1e-8 cent
  // = $1e-10, so USD price = tinycents / 1e10.
  // VERIFIED 2026-12-02: on-chain 510,626,666 -> $0.0511 vs CoinGecko $0.05107.
  const er = new Contract(EXCHANGE_RATE_EVM, EXCHANGE_RATE_ABI, provider);
  const tinyCents = await er.tinybarsToTinycents(100_000_000n); // 1 HBAR in tinybars
  return Number(tinyCents) / 1e10;
}

export async function getPythHbarUsd() {
  // Hermes REST price feed. May 401 without API key (observed 2026-12-02) — returns null then.
  const feedId = "0xf2ef5dc6156e6cdccda6c315f3fc6de2bf37e9aecbc9b5efc51de98096c3e7c6";
  const url = `https://hermes.pyth.network/v2/updates/price/latest?ids[]=${feedId}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return { ok: false, status: res.status, price: null };
  const data = await res.json();
  const p = data?.parsed?.[0]?.price;
  if (!p) return { ok: false, status: res.status, price: null };
  return { ok: true, status: 200, price: (Number(p.price) / 10 ** Math.abs(p.expo)) };
}

export async function getAllSignals() {
  const [pool, hbarUsd, pyth] = await Promise.allSettled([
    getSaucePool(),
    getHbarUsd(),
    getPythHbarUsd(),
  ]);
  return {
    timestamp: new Date().toISOString(),
    pool: pool.status === "fulfilled" ? pool.value : { error: String(pool.reason) },
    hbarUsd: hbarUsd.status === "fulfilled" ? hbarUsd.value : null,
    hbarUsdError: hbarUsd.status === "rejected" ? String(hbarUsd.reason) : null,
    pyth: pyth.status === "fulfilled" ? pyth.value : { ok: false, error: String(pyth.reason) },
  };
}
