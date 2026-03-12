import { defineCommand } from "citty";
import { resolveKeys } from "../lib/accounts.js";
import { scanTokens } from "../lib/scan.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: {
    name: "scan",
    description: "Scan all token balances across chains",
  },
  args: {
    keys: {
      type: "string",
      required: false,
      description: "Comma-separated private keys",
    },
    accounts: {
      type: "string",
      required: false,
      description: "Path to JSON file with keys",
    },
    chains: {
      type: "string",
      required: false,
      description: "Comma-separated chain names (default: all)",
    },
  },
  async run({ args }) {
    try {
      const accounts = resolveKeys(args);
      const chains = args.chains
        ? args.chains.split(",").map((c) => c.trim())
        : undefined;

      const result: Record<string, any[]> = {};

      await Promise.all(
        accounts.map(async (account) => {
          const label = account.name ?? account.address;
          const tokens = await scanTokens(account.address, chains);
          result[label] = tokens.filter((t) => parseFloat(t.balance) > 0);
        })
      );

      ok(result);
    } catch (e: any) {
      error("SCAN_FAILED", e.message);
    }
  },
});
