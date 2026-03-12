import { type Address, formatUnits, hexToBigInt } from "viem";
import { ALL_CHAIN_NAMES, getChain } from "./chains.js";
import { getPublicClient } from "./client.js";
import { ERC20_ABI } from "./tokens.js";

const ALCHEMY_CHAINS: Record<string, string> = {
  ethereum: "eth-mainnet",
  arbitrum: "arb-mainnet",
  optimism: "opt-mainnet",
  base: "base-mainnet",
  polygon: "polygon-mainnet",
};

export interface ScannedToken {
  chain: string;
  token: string;
  symbol: string;
  decimals: number;
  balance: string;
  balanceRaw: string;
}

function alchemyUrl(chain: string): string | null {
  const slug = ALCHEMY_CHAINS[chain];
  if (!slug) return null;
  const key = process.env.ALCHEMY_API_KEY;
  if (!key) return null;
  return `https://${slug}.g.alchemy.com/v2/${key}`;
}

async function fetchAllErc20s(
  chain: string,
  address: Address
): Promise<ScannedToken[]> {
  const url = alchemyUrl(chain);
  if (!url) return [];

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "alchemy_getTokenBalances",
      params: [address, "erc20"],
    }),
  });

  if (!res.ok) return [];

  const json = await res.json();
  if (json.error || !json.result?.tokenBalances) return [];

  const nonZero = json.result.tokenBalances.filter(
    (t: any) =>
      t.tokenBalance &&
      t.tokenBalance !== "0x" &&
      t.tokenBalance !== "0x0000000000000000000000000000000000000000000000000000000000000000" &&
      hexToBigInt(t.tokenBalance as `0x${string}`) > 0n
  );

  if (nonZero.length === 0) return [];

  const chainMeta = getChain(chain);
  const pub = getPublicClient(chainMeta);

  const results = await Promise.all(
    nonZero.map(async (t: any) => {
      const raw = hexToBigInt(t.tokenBalance as `0x${string}`);
      try {
        const [symbol, decimals] = await Promise.all([
          pub.readContract({
            address: t.contractAddress as Address,
            abi: ERC20_ABI,
            functionName: "symbol",
          }) as Promise<string>,
          pub.readContract({
            address: t.contractAddress as Address,
            abi: ERC20_ABI,
            functionName: "decimals",
          }) as Promise<number>,
        ]);

        return {
          chain,
          token: t.contractAddress,
          symbol,
          decimals,
          balance: formatUnits(raw, decimals),
          balanceRaw: raw.toString(),
        } as ScannedToken;
      } catch {
        return null;
      }
    })
  );

  return results.filter((r): r is ScannedToken => r !== null);
}

async function getNativeBalance(
  chain: string,
  address: Address
): Promise<ScannedToken | null> {
  const chainMeta = getChain(chain);
  const pub = getPublicClient(chainMeta);

  try {
    const raw = await pub.getBalance({ address });
    if (raw === 0n) return null;

    return {
      chain,
      token: "native",
      symbol: chainMeta.chain.nativeCurrency?.symbol ?? "ETH",
      decimals: 18,
      balance: formatUnits(raw, 18),
      balanceRaw: raw.toString(),
    };
  } catch {
    return null;
  }
}

export async function scanTokens(
  address: Address,
  chains?: string[]
): Promise<ScannedToken[]> {
  const chainList = chains ?? ALL_CHAIN_NAMES;

  const chainResults = await Promise.all(
    chainList.map(async (chain) => {
      const [native, erc20s] = await Promise.all([
        getNativeBalance(chain, address),
        fetchAllErc20s(chain, address),
      ]);

      const tokens: ScannedToken[] = [];
      if (native) tokens.push(native);
      tokens.push(...erc20s);
      return tokens;
    })
  );

  return chainResults.flat();
}
