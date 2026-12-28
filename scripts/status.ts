/**
 * Print wallet addresses + balances and integration readiness (never prints keys).
 * Usage: npm run status            human-readable lines
 *        npm run status -- --json  one JSON object, for scripts and CI
 */
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import { balances, publicClient } from "../src/server/chain";
import { formatUnits } from "../src/server/core";
import { env, MON_DECIMALS, USDC_DECIMALS } from "../src/server/env";

interface WalletStatus {
  name: string;
  configured: boolean;
  address?: string;
  mon?: string;
  usdc?: string | null;
}

async function main() {
  const asJson = process.argv.includes("--json");
  const e = env();
  const chainId = await publicClient().getChainId();

  const wallets: WalletStatus[] = [];
  for (const [name, key] of [["operator", e.OPERATOR_PRIVATE_KEY], ["worker-a", e.WORKER_A_PRIVATE_KEY], ["worker-b", e.WORKER_B_PRIVATE_KEY]] as const) {
    if (!key) {
      wallets.push({ name, configured: false });
      continue;
    }
    const address = privateKeyToAccount(key as Hex).address;
    const b = await balances(address);
    wallets.push({
      name,
      configured: true,
      address,
      mon: formatUnits(b.monWei, MON_DECIMALS, MON_DECIMALS),
      usdc: b.usdcBase === null ? null : formatUnits(b.usdcBase, USDC_DECIMALS, USDC_DECIMALS),
    });
  }

  const sup = await fetch(`${e.X402_FACILITATOR_URL}/supported`).then((r) => r.json()).catch(() => null);
  const facilitatorSupported = Boolean(sup?.kinds?.some((k: { network: string; scheme: string }) => k.network === e.X402_NETWORK_ID && k.scheme === "exact"));

  if (asJson) {
    const report = {
      chainId,
      expectedChainId: e.MONAD_CHAIN_ID,
      chainMatches: chainId === e.MONAD_CHAIN_ID,
      wallets,
      payTo: e.X402_PAY_TO ?? null,
      escrow: e.MONAD_ESCROW_ADDRESS ?? null,
      facilitator: { network: e.X402_NETWORK_ID, scheme: "exact", supported: facilitatorSupported },
    };
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log("RPC chainId:", chainId, "(expected", e.MONAD_CHAIN_ID + ")");
  for (const w of wallets) {
    if (!w.configured) {
      console.log(w.name, "not configured");
      continue;
    }
    console.log(`${w.name.padEnd(9)} ${w.address}  MON=${w.mon}  USDC=${w.usdc ?? "?"}`);
  }
  console.log("payTo     ", e.X402_PAY_TO);
  console.log("escrow    ", e.MONAD_ESCROW_ADDRESS ?? "(not deployed)");
  console.log("facilitator exact @", e.X402_NETWORK_ID, facilitatorSupported ? "SUPPORTED" : "NOT SUPPORTED / unreachable");
}

main().catch((err) => {
  console.error("status failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
