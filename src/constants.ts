/**
 * Constants for Sleman Lending Protocol
 * Chain: Arbitrum Sepolia (421614)
 */

// Token Addresses
export const TOKENS = {
  WETH: "0x2ce1d669604f0de603fe0293e5cfe06c0aca1b9e",
  WBTC: "0x47a643a0d7500d06748cdea0f8127637e5223ecf",
  USDC: "0xc5da3a4443370c017812f6c95cd9d31e20106db8",
} as const;

// Contract Addresses
export const CONTRACTS = {
  LENDING_POOL: "0x4d555293e61f1b4A3e629317c3d8A831b00640F8",
  LENDING_POOL_STORAGE: "0xED1512A416aE8f80dEeC4A54f012887B0Ba925f0",
  ROUTER: "0x7ADc51f6B31970eE76a79C7Ccd21B4b7B83d2B71",
  TOKEN_DATA_STREAM: "0x32b2F37c753F9d0fb8C76D8c9EB2136f0af07d88",
  IS_HEALTHY: "0x76d0CcaE86841BcB6d782b20944f204D0C54fF5a",
  INTEREST_RATE_MODEL: "0x5BdfEfffd9FFc0753f3A694DA6EaB6a6B162364f",
} as const;

// Transaction Types
export const TX_TYPES = {
  SUPPLY_COLLATERAL: "SupplyCollateral",
  WITHDRAW_COLLATERAL: "WithdrawCollateral",
  SUPPLY_LIQUIDITY: "SupplyLiquidity",
  WITHDRAW_LIQUIDITY: "WithdrawLiquidity",
  BORROW: "Borrow",
  REPAY: "Repay",
  REPAY_WITH_COLLATERAL: "RepayWithCollateral",
  LIQUIDATION: "Liquidation",
} as const;

// Health Factor Thresholds
export const HEALTH_THRESHOLDS = {
  LIQUIDATION: 1.0,
  WARNING: 1.5,
  SAFE: 2.0,
} as const;
