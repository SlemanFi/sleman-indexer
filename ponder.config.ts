import { createConfig } from "@ponder/core";
import { http } from "viem";

// Import ABIs
import LendingPoolAbi from "./abis/LendingPool.json" with { type: "json" };
import LendingPoolStorageAbi from "./abis/LendingPoolStorage.json" with { type: "json" };
import RouterAbi from "./abis/Router.json" with { type: "json" };
import TokenDataStreamAbi from "./abis/TokenDataStream.json" with { type: "json" };
import IsHealthyAbi from "./abis/IsHealthy.json" with { type: "json" };
import InterestRateModelAbi from "./abis/InterestRateModel.json" with { type: "json" };

/**
 * Ponder Configuration for Sleman Lending Protocol
 * Chain: Arbitrum Sepolia (421614)
 * Deployed contracts indexed from block 232289900 (earliest deployment)
 */
export default createConfig({
  database: {
    kind: "postgres",
    connectionString: process.env.DATABASE_URL,
  },
  networks: {
    arbitrumSepolia: {
      chainId: 421614,
      transport: http(process.env.PONDER_RPC_URL_421614),
    },
  },
  contracts: {
    // Core lending pool contract (proxy)
    LendingPool: {
      network: "arbitrumSepolia",
      abi: LendingPoolAbi,
      address: "0x4d555293e61f1b4A3e629317c3d8A831b00640F8",
      startBlock: 232293158, // Actual deployment block
    },
    // Lending pool storage (state management)
    LendingPoolStorage: {
      network: "arbitrumSepolia",
      abi: LendingPoolStorageAbi,
      address: "0xED1512A416aE8f80dEeC4A54f012887B0Ba925f0",
      startBlock: 232289900, // Safe start block
    },
    // Router (configuration hub)
    Router: {
      network: "arbitrumSepolia",
      abi: RouterAbi,
      address: "0x7ADc51f6B31970eE76a79C7Ccd21B4b7B83d2B71",
      startBlock: 232289907, // Actual deployment block
    },
    // Price feed oracle
    TokenDataStream: {
      network: "arbitrumSepolia",
      abi: TokenDataStreamAbi,
      address: "0x32b2F37c753F9d0fb8C76D8c9EB2136f0af07d88",
      startBlock: 232289900,
    },
    // Health check validator
    IsHealthy: {
      network: "arbitrumSepolia",
      abi: IsHealthyAbi,
      address: "0x76d0CcaE86841BcB6d782b20944f204D0C54fF5a",
      startBlock: 232289900,
    },
    // Interest rate calculator
    InterestRateModel: {
      network: "arbitrumSepolia",
      abi: InterestRateModelAbi,
      address: "0x5BdfEfffd9FFc0753f3A694DA6EaB6a6B162364f",
      startBlock: 232289900,
    },
  },
});
