import { defineCommand } from "citty";
import { type Address, parseUnits, formatUnits } from "viem";
import { getChain } from "../lib/chains.js";
import { getPublicClient, getWalletClient } from "../lib/client.js";
import { resolveSingleKey } from "../lib/accounts.js";
import {
  isNative,
  toLiFiToken,
  getTokenInfo,
  checkAndApprove,
  ERC20_ABI,
} from "../lib/tokens.js";
import { getQuote, parseQuoteResult } from "../lib/lifi.js";
import { sendAndWait } from "../lib/tx.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: { name: "swap", description: "Swap tokens via LI.FI" },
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
    from: {
      type: "string",
      required: true,
      description: "Source token address or 'native'",
    },
    to: {
      type: "string",
      required: true,
      description: "Destination token address or 'native'",
    },
    amount: {
      type: "string",
      required: true,
      description: "Amount or 'max'",
    },
    slippage: {
      type: "string",
      required: false,
      description: "Slippage tolerance (default 0.005)",
    },
    "dry-run": {
      type: "boolean",
      required: false,
      description: "Only get quote, don't execute",
    },
  },
  async run({ args }) {
    try {
      const { key } = resolveSingleKey(args);
      const chainMeta = getChain(args.chain);
      const pub = getPublicClient(chainMeta);
      const wallet = getWalletClient(chainMeta, key);
      const sender = wallet.account!.address;
      const slippage = args.slippage ? parseFloat(args.slippage) : 0.005;

      let fromDecimals = 18;
      if (!isNative(args.from)) {
        const info = await getTokenInfo(pub, args.from as Address);
        fromDecimals = info.decimals;
      }

      let fromAmount: bigint;
      if (args.amount === "max") {
        if (isNative(args.from)) {
          const balance = await pub.getBalance({ address: sender });
          const tentativeAmount = (balance * 90n) / 100n;

          const tentativeQuote = await getQuote({
            fromChain: chainMeta.lifiChainId,
            toChain: chainMeta.lifiChainId,
            fromToken: toLiFiToken(args.from),
            toToken: toLiFiToken(args.to),
            fromAmount: tentativeAmount.toString(),
            fromAddress: sender,
            slippage,
          });

          const gasLimit = BigInt(tentativeQuote.transactionRequest.gasLimit || "200000");
          const gasPrice = await pub.getGasPrice();
          const gasCost = gasLimit * gasPrice;
          const buffer = (gasCost * 120n) / 100n;
          fromAmount = balance - buffer;

          if (fromAmount <= 0n) return error("INSUFFICIENT_BALANCE", "Balance too low to cover gas");
        } else {
          fromAmount = (await pub.readContract({
            address: args.from as Address,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [sender],
          })) as bigint;
          if (fromAmount === 0n) return error("INSUFFICIENT_BALANCE", "Zero token balance");
        }
      } else {
        fromAmount = parseUnits(args.amount, fromDecimals);
      }

      const quote = await getQuote({
        fromChain: chainMeta.lifiChainId,
        toChain: chainMeta.lifiChainId,
        fromToken: toLiFiToken(args.from),
        toToken: toLiFiToken(args.to),
        fromAmount: fromAmount.toString(),
        fromAddress: sender,
        slippage,
      });

      const parsed = parseQuoteResult(quote);

      if (args["dry-run"]) {
        let toDecimals = 18;
        if (!isNative(args.to)) {
          toDecimals = (await getTokenInfo(pub, args.to as Address)).decimals;
        }
        return ok({
          dryRun: true,
          fromAmount: formatUnits(fromAmount, fromDecimals),
          toAmount: formatUnits(BigInt(parsed.toAmount), toDecimals),
          ...parsed,
        });
      }

      if (!isNative(args.from) && parsed.approvalAddress) {
        await checkAndApprove(
          pub,
          wallet,
          args.from as Address,
          parsed.approvalAddress,
          fromAmount
        );
      }

      const txReq = quote.transactionRequest;
      const result = await sendAndWait(pub, wallet, chainMeta, {
        to: txReq.to as `0x${string}`,
        data: txReq.data as `0x${string}`,
        value: BigInt(txReq.value || "0"),
        gasLimit: BigInt(txReq.gasLimit || "0"),
      });

      let toDecimals = 18;
      if (!isNative(args.to)) {
        toDecimals = (await getTokenInfo(pub, args.to as Address)).decimals;
      }

      ok({
        txHash: result.txHash,
        fromAmount: formatUnits(fromAmount, fromDecimals),
        toAmount: formatUnits(BigInt(parsed.toAmount), toDecimals),
        explorerUrl: result.explorerUrl,
      });
    } catch (e: any) {
      error("SWAP_FAILED", e.message);
    }
  },
});
