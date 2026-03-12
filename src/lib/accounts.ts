import { readFileSync } from "node:fs";
import { normalizeKey, keyToAddress } from "./client.js";
import type { HexString } from "./types.js";

export interface Account {
  key: HexString;
  address: `0x${string}`;
  name?: string;
}

export function loadAccounts(path: string): Account[] {
  const raw = JSON.parse(readFileSync(path, "utf-8"));

  if (Array.isArray(raw)) {
    return raw.map((k: string) => {
      const key = normalizeKey(k);
      return { key, address: keyToAddress(key) };
    });
  }

  if (typeof raw === "object" && raw !== null) {
    return Object.entries(raw).map(([name, k]) => {
      const key = normalizeKey(k as string);
      return { key, address: keyToAddress(key), name };
    });
  }

  throw new Error("Accounts JSON must be an array or object");
}

export function resolveKeys(args: {
  key?: string;
  keys?: string;
  accounts?: string;
}): Account[] {
  if (args.accounts) return loadAccounts(args.accounts);

  if (args.keys) {
    return args.keys.split(",").map((k) => {
      const key = normalizeKey(k.trim());
      return { key, address: keyToAddress(key) };
    });
  }

  if (args.key) {
    const key = normalizeKey(args.key);
    return [{ key, address: keyToAddress(key) }];
  }

  throw new Error("Provide --key, --keys, or --accounts");
}

export function resolveSingleKey(args: {
  key?: string;
  accounts?: string;
  "account-index"?: string;
}): Account {
  const accounts = resolveKeys(args);
  const idx = args["account-index"];

  if (idx !== undefined) {
    const i = parseInt(idx);
    if (isNaN(i) || i < 0 || i >= accounts.length)
      throw new Error(`Invalid account-index ${idx}, have ${accounts.length} accounts`);
    return accounts[i];
  }

  if (accounts.length !== 1) {
    throw new Error(
      `Expected 1 account, got ${accounts.length}. Use --account-index to select.`
    );
  }
  return accounts[0];
}
