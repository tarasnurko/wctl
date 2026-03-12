import { defineCommand } from "citty";
import { type Address, parseUnits, formatUnits } from "viem";
import { getChain } from "../lib/chains.js";
import { getPublicClient, getWalletClient } from "../lib/client.js";
import { resolveSingleKey } from "../lib/accounts.js";
import { isNative, ERC20_ABI, getTokenInfo } from "../lib/tokens.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: { name: "transfer", description: "Transfer native or ERC20 tokens" },
  args: {
    key: { type: "string", required: false, description: "Private key" },
    accounts: {
      type: "string",
      required: false,
      description: "Path to JSON file with keys",
    },
    "account-index": {
      type: "string",
      required: false,
      description: "Index of account from accounts file (0-based)",
    },
    chain: { type: "string", required: true, description: "Chain name" },
    token: {
      type: "string",
      required: true,
      description: "Token address or 'native'",
    },
    to: { type: "string", required: true, description: "Recipient address" },
    amount: {
      type: "string",
      required: true,
      description: "Amount or 'max'",
    },
  },
  async run({ args }) {
    try {
      const { key } = resolveSingleKey(args);
      const chainMeta = getChain(args.chain);
      const pub = getPublicClient(chainMeta);
      const wallet = getWalletClient(chainMeta, key);
      const sender = wallet.account!.address;
      const to = args.to as Address;

      if (isNative(args.token)) {
        let value: bigint;
        if (args.amount === "max") {
          const balance = await pub.getBalance({ address: sender });
          const gasPrice = await pub.getGasPrice();
          const gasEstimate = 21000n;
          const gasCost = gasEstimate * gasPrice;
          const buffer = (gasCost * 120n) / 100n;
          value = balance - buffer;
          if (value <= 0n) return error("INSUFFICIENT_BALANCE", "Balance too low to cover gas");
        } else {
          value = parseUnits(args.amount, 18);
        }

        const hash = await wallet.sendTransaction({
          to,
          value,
          chain: wallet.chain,
          account: wallet.account!,
        });
        await pub.waitForTransactionReceipt({ hash });

        ok({
          txHash: hash,
          amount: formatUnits(value, 18),
          explorerUrl: `${chainMeta.explorerUrl}/tx/${hash}`,
        });
      } else {
        const token = args.token as Address;
        const { decimals, symbol } = await getTokenInfo(pub, token);
        let amount: bigint;

        if (args.amount === "max") {
          amount = (await pub.readContract({
            address: token,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [sender],
          })) as bigint;
          if (amount === 0n) return error("INSUFFICIENT_BALANCE", "Zero token balance");
        } else {
          amount = parseUnits(args.amount, decimals);
        }

        const hash = await wallet.writeContract({
          address: token,
          abi: ERC20_ABI,
          functionName: "transfer",
          args: [to, amount],
          chain: wallet.chain,
          account: wallet.account!,
        });
        await pub.waitForTransactionReceipt({ hash });

        ok({
          txHash: hash,
          amount: formatUnits(amount, decimals),
          symbol,
          explorerUrl: `${chainMeta.explorerUrl}/tx/${hash}`,
        });
      }
    } catch (e: any) {
      error("TRANSFER_FAILED", e.message);
    }
  },
});
