import type { Hash, PublicClient, WalletClient } from "viem";
import type { ChainMeta, TxResult } from "./types.js";

export async function sendAndWait(
  publicClient: PublicClient,
  walletClient: WalletClient,
  chainMeta: ChainMeta,
  tx: {
    to: `0x${string}`;
    data?: `0x${string}`;
    value?: bigint;
    gasLimit?: bigint;
  }
): Promise<TxResult> {
  const hash: Hash = await walletClient.sendTransaction({
    to: tx.to,
    data: tx.data,
    value: tx.value ?? 0n,
    gas: tx.gasLimit,
    chain: walletClient.chain,
    account: walletClient.account!,
  });

  await publicClient.waitForTransactionReceipt({ hash, timeout: 300_000 });

  return {
    txHash: hash,
    explorerUrl: `${chainMeta.explorerUrl}/tx/${hash}`,
  };
}
