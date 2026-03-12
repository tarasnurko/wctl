import type {
  LiFiQuoteResponse,
  LiFiStatusResponse,
  QuoteResult,
} from "./types.js";

const LIFI_BASE = "https://li.quest/v1";

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const key = process.env.LIFI_API_KEY;
  if (key) h["x-lifi-api-key"] = key;
  return h;
}

export interface LiFiQuoteParams {
  fromChain: number;
  toChain: number;
  fromToken: string;
  toToken: string;
  fromAmount: string;
  fromAddress: string;
  slippage?: number;
}

export async function getQuote(
  params: LiFiQuoteParams
): Promise<LiFiQuoteResponse> {
  const url = new URL(`${LIFI_BASE}/quote`);
  url.searchParams.set("fromChain", params.fromChain.toString());
  url.searchParams.set("toChain", params.toChain.toString());
  url.searchParams.set("fromToken", params.fromToken);
  url.searchParams.set("toToken", params.toToken);
  url.searchParams.set("fromAmount", params.fromAmount);
  url.searchParams.set("fromAddress", params.fromAddress);
  if (params.slippage !== undefined) {
    url.searchParams.set("slippage", params.slippage.toString());
  }

  const res = await fetch(url.toString(), { headers: headers() });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`LI.FI quote failed (${res.status}): ${body}`);
  }
  return res.json();
}

export function parseQuoteResult(q: LiFiQuoteResponse): QuoteResult {
  const gasCostUsd = q.estimate.gasCosts
    .reduce((sum, g) => sum + parseFloat(g.amountUSD || "0"), 0)
    .toFixed(2);
  const feeCostUsd = q.estimate.feeCosts
    .reduce((sum, f) => sum + parseFloat(f.amountUSD || "0"), 0)
    .toFixed(2);

  return {
    fromAmount: q.estimate.fromAmount,
    toAmount: q.estimate.toAmount,
    estimatedGas: `$${gasCostUsd}`,
    fees: `$${feeCostUsd}`,
    estimatedDuration: q.estimate.executionDuration,
    toolUsed: q.estimate.tool || q.tool,
    approvalAddress: q.estimate.approvalAddress as `0x${string}` | undefined,
  };
}

export async function getStatus(
  txHash: string,
  fromChain: number,
  toChain: number
): Promise<LiFiStatusResponse> {
  const url = new URL(`${LIFI_BASE}/status`);
  url.searchParams.set("txHash", txHash);
  url.searchParams.set("fromChain", fromChain.toString());
  url.searchParams.set("toChain", toChain.toString());

  const res = await fetch(url.toString(), { headers: headers() });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`LI.FI status failed (${res.status}): ${body}`);
  }
  return res.json();
}

export async function pollStatus(
  txHash: string,
  fromChain: number,
  toChain: number,
  timeoutMs: number = 300_000,
  intervalMs: number = 10_000
): Promise<LiFiStatusResponse> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const status = await getStatus(txHash, fromChain, toChain);
    if (status.status === "DONE" || status.status === "FAILED") return status;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Bridge status polling timed out after ${timeoutMs}ms`);
}
