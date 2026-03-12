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
import { getQuote, parseQuoteResult, pollStatus } from "../lib/lifi.js";
import { sendAndWait } from "../lib/tx.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: { name: "bridge", description: "Bridge tokens cross-chain via LI.FI" },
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
    "from-chain": {
      type: "string",
      required: true,
      description: "Source chain",
    },
    "to-chain": {
      type: "string",
      required: true,
      description: "Destination chain",
    },
    "from-token": {
      type: "string",
      required: true,
      description: "Source token address or 'native'",
    },
    "to-token": {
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
    timeout: {
      type: "string",
      required: false,
      description: "Status polling timeout in seconds (default 300)",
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
      const fromChain = getChain(args["from-chain"]);
      const toChain = getChain(args["to-chain"]);
      const pub = getPublicClient(fromChain);
      const wallet = getWalletClient(fromChain, key);
      const sender = wallet.account!.address;
      const slippage = args.slippage ? parseFloat(args.slippage) : 0.005;
      const timeoutMs = (args.timeout ? parseInt(args.timeout) : 300) * 1000;

      let fromDecimals = 18;
      if (!isNative(args["from-token"])) {
        const info = await getTokenInfo(pub, args["from-token"] as Address);
        fromDecimals = info.decimals;
      }

      let fromAmount: bigint;
      if (args.amount === "max") {
        if (isNative(args["from-token"])) {
          const balance = await pub.getBalance({ address: sender });
          const tentativeAmount = (balance * 90n) / 100n;

          const tentativeQuote = await getQuote({
            fromChain: fromChain.lifiChainId,
            toChain: toChain.lifiChainId,
            fromToken: toLiFiToken(args["from-token"]),
            toToken: toLiFiToken(args["to-token"]),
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
            address: args["from-token"] as Address,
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
        fromChain: fromChain.lifiChainId,
        toChain: toChain.lifiChainId,
        fromToken: toLiFiToken(args["from-token"]),
        toToken: toLiFiToken(args["to-token"]),
        fromAmount: fromAmount.toString(),
        fromAddress: sender,
        slippage,
      });

      const parsed = parseQuoteResult(quote);

      if (args["dry-run"]) {
        let toDecimals = 18;
        if (!isNative(args["to-token"])) {
          const toPub = getPublicClient(toChain);
          toDecimals = (await getTokenInfo(toPub, args["to-token"] as Address)).decimals;
        }
        return ok({
          dryRun: true,
          fromAmount: formatUnits(fromAmount, fromDecimals),
          toAmount: formatUnits(BigInt(parsed.toAmount), toDecimals),
          ...parsed,
        });
      }

      if (!isNative(args["from-token"]) && parsed.approvalAddress) {
        await checkAndApprove(
          pub,
          wallet,
          args["from-token"] as Address,
          parsed.approvalAddress,
          fromAmount
        );
      }

      const txReq = quote.transactionRequest;
      const txResult = await sendAndWait(pub, wallet, fromChain, {
        to: txReq.to as `0x${string}`,
        data: txReq.data as `0x${string}`,
        value: BigInt(txReq.value || "0"),
        gasLimit: BigInt(txReq.gasLimit || "0"),
      });

      const status = await pollStatus(
        txResult.txHash,
        fromChain.lifiChainId,
        toChain.lifiChainId,
        timeoutMs
      );

      let toDecimals = 18;
      if (!isNative(args["to-token"])) {
        const toPub = getPublicClient(toChain);
        toDecimals = (await getTokenInfo(toPub, args["to-token"] as Address)).decimals;
      }

      ok({
        txHash: txResult.txHash,
        status: status.status,
        fromAmount: formatUnits(fromAmount, fromDecimals),
        toAmount: formatUnits(BigInt(parsed.toAmount), toDecimals),
        bridgeTool: parsed.toolUsed,
        explorerUrl: txResult.explorerUrl,
      });
    } catch (e: any) {
      error("BRIDGE_FAILED", e.message);
    }
  },
});
