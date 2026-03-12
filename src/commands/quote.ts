import { defineCommand } from "citty";
import { parseUnits, formatUnits } from "viem";
import { getChain } from "../lib/chains.js";
import { getPublicClient } from "../lib/client.js";
import { isNative, toLiFiToken, getTokenInfo } from "../lib/tokens.js";
import { getQuote, parseQuoteResult } from "../lib/lifi.js";
import { ok, error } from "../lib/output.js";

export default defineCommand({
  meta: { name: "quote", description: "Get LI.FI quote (read-only)" },
  args: {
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
    amount: { type: "string", required: true, description: "Amount to quote" },
    "from-address": {
      type: "string",
      required: true,
      description: "Sender address",
    },
    slippage: {
      type: "string",
      required: false,
      description: "Slippage tolerance (default 0.005)",
    },
  },
  async run({ args }) {
    try {
      const fromChain = getChain(args["from-chain"]);
      const toChain = getChain(args["to-chain"]);

      let decimals = 18;
      if (!isNative(args["from-token"])) {
        const pub = getPublicClient(fromChain);
        const info = await getTokenInfo(pub, args["from-token"] as `0x${string}`);
        decimals = info.decimals;
      }

      const fromAmount = parseUnits(args.amount, decimals).toString();
      const slippage = args.slippage ? parseFloat(args.slippage) : 0.005;

      const quote = await getQuote({
        fromChain: fromChain.lifiChainId,
        toChain: toChain.lifiChainId,
        fromToken: toLiFiToken(args["from-token"]),
        toToken: toLiFiToken(args["to-token"]),
        fromAmount,
        fromAddress: args["from-address"],
        slippage,
      });

      const result = parseQuoteResult(quote);

      // Format amounts with proper decimals
      const toTokenDecimals = isNative(args["to-token"])
        ? 18
        : (await getTokenInfo(
            getPublicClient(toChain),
            args["to-token"] as `0x${string}`
          )).decimals;

      ok({
        ...result,
        fromAmount: formatUnits(BigInt(result.fromAmount), decimals),
        toAmount: formatUnits(BigInt(result.toAmount), toTokenDecimals),
        fromToken: quote.action.fromToken.symbol,
        toToken: quote.action.toToken.symbol,
      });
    } catch (e: any) {
      error("QUOTE_FAILED", e.message);
    }
  },
});
