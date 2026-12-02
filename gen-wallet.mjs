// Generates a fresh throwaway ECDSA wallet for Hedera TESTNET ONLY.
// Prints ONLY the public EVM address. Private key goes to .hedera-wallet.key (mode 600), never printed.
import { Wallet } from "ethers";
import { writeFileSync, chmodSync, existsSync } from "fs";

if (existsSync(".hedera-wallet.key")) {
  console.log("Wallet already exists, refusing to overwrite.");
  process.exit(0);
}
const w = Wallet.createRandom();
writeFileSync(".hedera-wallet.key", w.privateKey + "\n");
chmodSync(".hedera-wallet.key", 0o600);
writeFileSync("wallet-address.txt", w.address + "\n");
console.log("EVM_ADDRESS=" + w.address);
console.log("Fund this address with 100 test HBAR via the Hedera web faucet (no login needed).");
