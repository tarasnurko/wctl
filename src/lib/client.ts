import {
  createPublicClient,
  createWalletClient,
  http,
  type PublicClient,
  type WalletClient,
  type Transport,
  type Chain,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { ChainMeta, HexString } from "./types.js";

function getRpcUrl(chainMeta: ChainMeta): string | undefined {
  const envKey = `WCTL_RPC_${chainMeta.name.toUpperCase()}`;
  return process.env[envKey] || chainMeta.rpcUrl || undefined;
}

export function getPublicClient(
  chainMeta: ChainMeta
): PublicClient<Transport, Chain> {
  const rpcUrl = getRpcUrl(chainMeta);
  return createPublicClient({
    chain: chainMeta.chain,
    transport: http(rpcUrl),
  }) as PublicClient<Transport, Chain>;
}

export function getWalletClient(
  chainMeta: ChainMeta,
  privateKey: HexString
): WalletClient {
  const account = privateKeyToAccount(privateKey);
  const rpcUrl = getRpcUrl(chainMeta);
  return createWalletClient({
    account,
    chain: chainMeta.chain,
    transport: http(rpcUrl),
  });
}

export function normalizeKey(key: string): HexString {
  const k = key.startsWith("0x") ? key : `0x${key}`;
  return k as HexString;
}

export function keyToAddress(key: HexString) {
  return privateKeyToAccount(key).address;
}
