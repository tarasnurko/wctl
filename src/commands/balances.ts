import { defineCommand } from "citty";
import { ALL_CHAIN_NAMES, getChain } from "../lib/chains.js";
import { getPublicClient } from "../lib/client.js";
import { resolveKeys } from "../lib/accounts.js";
import { getBalance } from "../lib/balance.js";
import { NATIVE_TOKEN } from "../lib/tokens.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: {
    name: "balances",
    description: "Read balances across wallets/chains/tokens",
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
      description: "Path to JSON file with keys (array or {name: key})",
    },
    chains: {
      type: "string",
      required: false,
      description: "Comma-separated chain names (default: all)",
    },
    tokens: {
      type: "string",
      required: false,
      description: "Comma-separated token addresses or 'native' (default: native)",
    },
  },
  async run({ args }) {
    try {
      const accounts = resolveKeys(args);
      const chainNames = args.chains
        ? args.chains.split(",").map((c) => c.trim())
        : ALL_CHAIN_NAMES;
      const tokens = args.tokens
        ? args.tokens.split(",").map((t) => t.trim())
        : [NATIVE_TOKEN];

      const result: Record<string, Record<string, Record<string, any>>> = {};

      const tasks: Array<{
        address: string;
        chainName: string;
        token: string;
        promise: Promise<any>;
      }> = [];

      for (const account of accounts) {
        const label = account.name ?? account.address;
        result[label] = {};

        for (const chainName of chainNames) {
          result[label][chainName] = {};
          const chainMeta = getChain(chainName);
          const pub = getPublicClient(chainMeta);

          for (const token of tokens) {
            tasks.push({
              address: label,
              chainName,
              token,
              promise: getBalance(pub, account.address, token).catch((e) => ({
                error: e.message,
              })),
            });
          }
        }
      }

      const results = await Promise.all(tasks.map((t) => t.promise));
      tasks.forEach((task, i) => {
        result[task.address][task.chainName][task.token] = results[i];
      });

      ok(result);
    } catch (e: any) {
      error("BALANCES_FAILED", e.message);
    }
  },
});
