import { type Address, type PublicClient, formatUnits } from "viem";
import { ERC20_ABI, isNative } from "./tokens.js";
import type { TokenBalance } from "./types.js";

export async function getBalance(
  publicClient: PublicClient,
  address: Address,
  token: string
): Promise<TokenBalance> {
  if (isNative(token)) {
    const raw = await publicClient.getBalance({ address });
    return {
      balance: formatUnits(raw, 18),
      raw: raw.toString(),
      symbol: publicClient.chain?.nativeCurrency?.symbol ?? "ETH",
      decimals: 18,
    };
  }

  const tokenAddr = token as Address;
  const [raw, decimals, symbol] = await Promise.all([
    publicClient.readContract({
      address: tokenAddr,
      abi: ERC20_ABI,
      functionName: "balanceOf",
      args: [address],
    }) as Promise<bigint>,
    publicClient.readContract({
      address: tokenAddr,
      abi: ERC20_ABI,
      functionName: "decimals",
    }) as Promise<number>,
    publicClient.readContract({
      address: tokenAddr,
      abi: ERC20_ABI,
      functionName: "symbol",
    }) as Promise<string>,
  ]);

  return {
    balance: formatUnits(raw, decimals),
    raw: raw.toString(),
    symbol,
    decimals,
  };
}
