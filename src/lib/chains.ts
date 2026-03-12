import {
  mainnet,
  arbitrum,
  optimism,
  base,
  polygon,
  bsc,
  avalanche,
} from "viem/chains";
import type { ChainMeta } from "./types.js";

const chains: Record<string, ChainMeta> = {
  ethereum: {
    name: "ethereum",
    chain: mainnet,
    lifiChainId: 1,
    explorerUrl: "https://etherscan.io",
    rpcUrl: "https://ethereum.drpc.org",
  },
  arbitrum: {
    name: "arbitrum",
    chain: arbitrum,
    lifiChainId: 42161,
    explorerUrl: "https://arbiscan.io",
    rpcUrl: "https://arbitrum.drpc.org",
  },
  optimism: {
    name: "optimism",
    chain: optimism,
    lifiChainId: 10,
    explorerUrl: "https://optimistic.etherscan.io",
    rpcUrl: "https://optimism.drpc.org",
  },
  base: {
    name: "base",
    chain: base,
    lifiChainId: 8453,
    explorerUrl: "https://basescan.org",
    rpcUrl: "https://base.drpc.org",
  },
  polygon: {
    name: "polygon",
    chain: polygon,
    lifiChainId: 137,
    explorerUrl: "https://polygonscan.com",
    rpcUrl: "https://polygon.drpc.org",
  },
  bsc: {
    name: "bsc",
    chain: bsc,
    lifiChainId: 56,
    explorerUrl: "https://bscscan.com",
    rpcUrl: "https://bsc.drpc.org",
  },
  avalanche: {
    name: "avalanche",
    chain: avalanche,
    lifiChainId: 43114,
    explorerUrl: "https://snowtrace.io",
    rpcUrl: "https://avalanche.drpc.org",
  },
};

export const ALL_CHAIN_NAMES = Object.keys(chains);

export function getChain(name: string): ChainMeta {
  const c = chains[name.toLowerCase()];
  if (!c) throw new Error(`Unknown chain: ${name}`);
  return c;
}

export function getChainById(id: number): ChainMeta | undefined {
  return Object.values(chains).find((c) => c.lifiChainId === id);
}
