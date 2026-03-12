import {
  type Address,
  type PublicClient,
  type WalletClient,
  parseAbi,
  maxUint256,
} from "viem";

export const NATIVE_TOKEN = "native";
export const LIFI_NATIVE_ADDRESS =
  "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE" as Address;

export const ERC20_ABI = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
]);

export function isNative(token: string): boolean {
  return (
    token.toLowerCase() === NATIVE_TOKEN ||
    token.toLowerCase() === LIFI_NATIVE_ADDRESS.toLowerCase()
  );
}

export function toLiFiToken(token: string): string {
  return isNative(token) ? LIFI_NATIVE_ADDRESS : token;
}

export async function getTokenInfo(
  publicClient: PublicClient,
  token: Address
): Promise<{ symbol: string; decimals: number }> {
  const [symbol, decimals] = await Promise.all([
    publicClient.readContract({
      address: token,
      abi: ERC20_ABI,
      functionName: "symbol",
    }),
    publicClient.readContract({
      address: token,
      abi: ERC20_ABI,
      functionName: "decimals",
    }),
  ]);
  return { symbol: symbol as string, decimals: decimals as number };
}

export async function checkAndApprove(
  publicClient: PublicClient,
  walletClient: WalletClient,
  token: Address,
  spender: Address,
  amount: bigint
): Promise<string | null> {
  const owner = walletClient.account!.address;

  const allowance = (await publicClient.readContract({
    address: token,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: [owner, spender],
  })) as bigint;

  if (allowance >= amount) return null;

  const hash = await walletClient.writeContract({
    address: token,
    abi: ERC20_ABI,
    functionName: "approve",
    args: [spender, maxUint256],
    chain: walletClient.chain,
    account: walletClient.account!,
  });

  await publicClient.waitForTransactionReceipt({ hash });
  return hash;
}
