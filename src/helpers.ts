/**
 * Helper Functions for Sleman Lending Protocol
 * Implements share-based accounting and health factor calculations
 */

import type { ReadOnlyClient } from "@ponder/core";

/**
 * Convert shares to assets
 * Formula: assets = (shares * totalAssets) / totalShares
 */
export function sharesToAssets(
  shares: bigint,
  totalAssets: bigint,
  totalShares: bigint
): bigint {
  if (totalShares === 0n) return 0n;
  return (shares * totalAssets) / totalShares;
}

/**
 * Convert assets to shares
 * Formula: shares = (assets * totalShares) / totalAssets
 */
export function assetsToShares(
  assets: bigint,
  totalAssets: bigint,
  totalShares: bigint
): bigint {
  if (totalShares === 0n) return assets; // First deposit
  if (totalAssets === 0n) return assets; // Edge case
  return (assets * totalShares) / totalAssets;
}

/**
 * Calculate health factor
 * Formula: healthFactor = (collateralValue * liquidationThreshold) / borrowValue
 * Returns string representation for database storage
 */
export function calculateHealthFactor(
  collateralValue: bigint,
  borrowValue: bigint,
  liquidationThreshold: bigint
): string {
  // If no debt, health factor is infinite
  if (borrowValue === 0n) return "999999";

  // If no collateral but has debt, health factor is 0
  if (collateralValue === 0n) return "0";

  // Calculate max borrow value
  const maxBorrowValue = (collateralValue * liquidationThreshold) / 10n ** 18n;

  // Calculate health factor (scaled by 1e18 for precision)
  const healthFactor = (maxBorrowValue * 10n ** 18n) / borrowValue;

  // Convert to string with 6 decimal places
  const hfNumber = Number(healthFactor) / 1e18;
  return hfNumber.toFixed(6);
}

/**
 * Determine if position is healthy
 */
export function isPositionHealthy(healthFactor: string): boolean {
  const hf = parseFloat(healthFactor);
  return hf >= 1.0 || hf === 999999; // 999999 = infinite (no debt)
}

/**
 * Format token identifier for display
 */
export function getTokenIdentifier(tokenAddress: string): string {
  const normalized = tokenAddress.toLowerCase();
  if (normalized === "0x2ce1d669604f0de603fe0293e5cfe06c0aca1b9e") return "WETH";
  if (normalized === "0x47a643a0d7500d06748cdea0f8127637e5223ecf") return "WBTC";
  if (normalized === "0xc5da3a4443370c017812f6c95cd9d31e20106db8") return "USDC";
  return "UNKNOWN";
}

/**
 * Create position ID
 * Format: `${userAddress}-${lendingPoolAddress}`
 */
export function createPositionId(user: string, lendingPool: string): string {
  return `${user.toLowerCase()}-${lendingPool.toLowerCase()}`;
}

/**
 * Create transaction ID
 * Format: `${txHash}-${logIndex}`
 */
export function createTransactionId(txHash: string, logIndex: number): string {
  return `${txHash}-${logIndex}`;
}

/**
 * Create metrics ID
 * Format: `${lendingPoolAddress}-${timestamp}`
 */
export function createMetricsId(lendingPool: string, timestamp: bigint): string {
  return `${lendingPool.toLowerCase()}-${timestamp}`;
}
