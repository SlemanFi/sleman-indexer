import { onchainTable, index } from "@ponder/core";

/**
 * Sleman Protocol Database Schema
 * Designed for real-time tracking of user positions, protocol metrics, and transaction history
 */

// ============================================================================
// USER POSITION - Real-time position tracking
// ============================================================================
export const userPosition = onchainTable("user_position", (t) => ({
  // Primary key: `${userAddress}-${lendingPoolAddress}`
  id: t.text().primaryKey(),
  user: t.hex().notNull(),
  lendingPool: t.hex().notNull(),

  // Collateral balances (multi-collateral support)
  collateralWETH: t.bigint().notNull().default(0n),
  collateralWBTC: t.bigint().notNull().default(0n),

  // Supply (liquidity provision) - share-based accounting
  supplyShares: t.bigint().notNull().default(0n),
  supplyAssets: t.bigint().notNull().default(0n), // Calculated from shares

  // Borrow - share-based accounting
  borrowShares: t.bigint().notNull().default(0n),
  borrowAssets: t.bigint().notNull().default(0n), // Calculated from shares

  // Health metrics
  healthFactor: t.text().notNull().default("999999"), // Stored as string for precision
  isHealthy: t.boolean().notNull().default(true),

  // Metadata
  lastUpdated: t.bigint().notNull(),
  lastInterestAccrual: t.bigint().notNull(),
}), (table) => ({
  userIdx: index().on(table.user),
  healthIdx: index().on(table.isHealthy),
  lendingPoolIdx: index().on(table.lendingPool),
}));

// ============================================================================
// PROTOCOL METRICS - Aggregate protocol statistics
// ============================================================================
export const protocolMetrics = onchainTable("protocol_metrics", (t) => ({
  // Primary key: `${lendingPoolAddress}-${timestamp}`
  id: t.text().primaryKey(),
  lendingPool: t.hex().notNull(),
  timestamp: t.bigint().notNull(),
  blockNumber: t.bigint().notNull(),

  // Pool totals
  totalSupplyAssets: t.bigint().notNull(),
  totalSupplyShares: t.bigint().notNull(),
  totalBorrowAssets: t.bigint().notNull(),
  totalBorrowShares: t.bigint().notNull(),
  totalReserves: t.bigint().notNull(),

  // Derived metrics
  utilizationRate: t.text().notNull(), // Percentage (e.g., "75.5")
  tvl: t.bigint().notNull(), // Total value locked in USD (18 decimals)

  // Interest rates (percentage, scaled by 100)
  borrowAPY: t.text().notNull(), // e.g., "5.25" = 5.25%
  supplyAPY: t.text().notNull(), // e.g., "3.15" = 3.15%
}), (table) => ({
  poolIdx: index().on(table.lendingPool),
  timeIdx: index().on(table.timestamp),
}));

// ============================================================================
// TRANSACTION HISTORY - All user transactions
// ============================================================================
export const transaction = onchainTable("transaction", (t) => ({
  // Primary key: `${txHash}-${logIndex}`
  id: t.text().primaryKey(),
  hash: t.hex().notNull(),
  blockNumber: t.bigint().notNull(),
  timestamp: t.bigint().notNull(),

  user: t.hex().notNull(),
  lendingPool: t.hex().notNull(),

  // Transaction type
  type: t.text().notNull(), // SupplyCollateral, WithdrawCollateral, SupplyLiquidity, etc.

  // Amounts
  amount: t.bigint().notNull(),
  token: t.hex(), // For collateral operations (WETH/WBTC), null for liquidity operations

  // Additional metadata (JSON string)
  metadata: t.text(), // Store tx-specific data as JSON
}), (table) => ({
  userIdx: index().on(table.user),
  typeIdx: index().on(table.type),
  timeIdx: index().on(table.timestamp),
  poolIdx: index().on(table.lendingPool),
}));

// ============================================================================
// INTEREST RATE SNAPSHOT - Track APY changes over time
// ============================================================================
export const interestRateSnapshot = onchainTable("interest_rate_snapshot", (t) => ({
  // Primary key: `${lendingPoolAddress}-${timestamp}`
  id: t.text().primaryKey(),
  lendingPool: t.hex().notNull(),
  timestamp: t.bigint().notNull(),
  blockNumber: t.bigint().notNull(),

  // Rate metrics
  utilizationRate: t.text().notNull(),
  borrowAPY: t.text().notNull(),
  supplyAPY: t.text().notNull(),

  // Interest rate model parameters (for historical tracking)
  baseRate: t.bigint().notNull(),
  optimalUtilization: t.bigint().notNull(),
  rateAtOptimal: t.bigint().notNull(),
}), (table) => ({
  poolIdx: index().on(table.lendingPool),
  timeIdx: index().on(table.timestamp),
}));

// ============================================================================
// LIQUIDATION EVENTS - Track all liquidations
// ============================================================================
export const liquidation = onchainTable("liquidation", (t) => ({
  // Primary key: `${txHash}-${logIndex}`
  id: t.text().primaryKey(),
  hash: t.hex().notNull(),
  blockNumber: t.bigint().notNull(),
  timestamp: t.bigint().notNull(),

  borrower: t.hex().notNull(),
  liquidator: t.hex(), // Could be admin or automated liquidator
  lendingPool: t.hex().notNull(),

  // Liquidation amounts
  debtRepaid: t.bigint().notNull(),
  collateralSeized: t.bigint().notNull(),
  collateralToProtocol: t.bigint().notNull(), // Protocol's liquidation bonus

  // Tokens involved
  borrowToken: t.hex().notNull(),
  collateralToken: t.hex().notNull(),
}), (table) => ({
  borrowerIdx: index().on(table.borrower),
  liquidatorIdx: index().on(table.liquidator),
  timeIdx: index().on(table.timestamp),
  poolIdx: index().on(table.lendingPool),
}));
