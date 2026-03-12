import type { Address, Hash, Chain } from "viem";

export type HexString = `0x${string}`;

export interface ChainMeta {
  name: string;
  chain: Chain;
  lifiChainId: number;
  explorerUrl: string;
  rpcUrl?: string;
}

export interface TokenBalance {
  balance: string;
  raw: string;
  symbol: string;
  decimals: number;
}

export interface TxResult {
  txHash: Hash;
  explorerUrl: string;
}

export interface QuoteResult {
  fromAmount: string;
  toAmount: string;
  estimatedGas: string;
  fees: string;
  estimatedDuration: number;
  toolUsed: string;
  approvalAddress?: Address;
}

export interface LiFiQuoteResponse {
  id: string;
  transactionRequest: {
    to: string;
    data: string;
    value: string;
    gasLimit: string;
    gasPrice?: string;
    chainId: number;
  };
  estimate: {
    fromAmount: string;
    toAmount: string;
    toAmountMin: string;
    gasCosts: Array<{ amount: string; amountUSD: string }>;
    feeCosts: Array<{ amount: string; amountUSD: string }>;
    executionDuration: number;
    approvalAddress: string;
    tool: string;
  };
  tool: string;
  action: {
    fromToken: { symbol: string; decimals: number; address: string };
    toToken: { symbol: string; decimals: number; address: string };
    fromChainId: number;
    toChainId: number;
    fromAmount: string;
  };
}

export interface LiFiStatusResponse {
  status: "NOT_FOUND" | "PENDING" | "DONE" | "FAILED";
  substatus?: string;
  receiving?: {
    txHash?: string;
    amount?: string;
  };
}
