/**
 * LendingPool Event Handlers
 * Implements real-time indexing for all lending pool operations
 * Updated for Ponder 0.7.x API
 */

import { ponder } from "@/generated";
import {
  createPositionId,
  createTransactionId,
  sharesToAssets,
  calculateHealthFactor,
  isPositionHealthy,
  getTokenIdentifier,
} from "./helpers.js";
import { TOKENS, TX_TYPES, CONTRACTS } from "./constants.js";
import LendingPoolStorageAbi from "../abis/LendingPoolStorage.json" with { type: "json" };
import { userPosition, transaction, liquidation, protocolMetrics } from "../ponder.schema.js";

// Helper function to update protocol metrics
async function updateProtocolMetrics(
  db: any,
  client: any,
  lendingPoolAddress: string,
  timestamp: bigint,
  blockNumber: bigint
) {
  const totalSupplyShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyShares",
    args: [],
  }) as bigint;

  const totalSupplyAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyAssets",
    args: [],
  }) as bigint;

  const totalBorrowShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowShares",
    args: [],
  }) as bigint;

  const totalBorrowAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowAssets",
    args: [],
  }) as bigint;

  const totalReserves = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalReserves",
    args: [],
  }) as bigint;

  // Calculate utilization rate
  const utilizationRate = totalSupplyAssets > 0n
    ? ((totalBorrowAssets * 10000n) / totalSupplyAssets).toString()
    : "0";
  const utilizationPercent = (Number(utilizationRate) / 100).toFixed(2);

  // Simple APY calculation (placeholder - real calculation would use InterestRateModel)
  const baseRate = 2; // 2% base
  const utilizationMultiplier = Number(utilizationPercent) * 0.1;
  const borrowAPY = (baseRate + utilizationMultiplier).toFixed(2);
  const supplyAPY = (Number(borrowAPY) * Number(utilizationPercent) / 100 * 0.9).toFixed(2);

  // TVL is totalSupplyAssets in USDC (6 decimals)
  const tvl = totalSupplyAssets;

  const metricsId = `${lendingPoolAddress.toLowerCase()}-${timestamp.toString()}`;

  await db.insert(protocolMetrics).values({
    id: metricsId,
    lendingPool: lendingPoolAddress.toLowerCase() as `0x${string}`,
    timestamp,
    blockNumber,
    totalSupplyAssets,
    totalSupplyShares,
    totalBorrowAssets,
    totalBorrowShares,
    totalReserves,
    utilizationRate: utilizationPercent,
    tvl,
    borrowAPY,
    supplyAPY,
  });
}

/**
 * SupplyCollateral Event Handler
 * Triggered when a user deposits collateral (WETH or WBTC)
 */
ponder.on("LendingPool:SupplyCollateral", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db } = context;

  const positionId = createPositionId(user, event.log.address);
  const tokenId = getTokenIdentifier(token);

  // Check if position exists
  const existingPosition = await db.find(userPosition, { id: positionId });

  if (existingPosition) {
    // Update existing position
    await db.update(userPosition, { id: positionId }).set({
      collateralWETH:
        token.toLowerCase() === TOKENS.WETH
          ? existingPosition.collateralWETH + amount
          : existingPosition.collateralWETH,
      collateralWBTC:
        token.toLowerCase() === TOKENS.WBTC
          ? existingPosition.collateralWBTC + amount
          : existingPosition.collateralWBTC,
      lastUpdated: event.block.timestamp,
    });
  } else {
    // Create new position
    await db.insert(userPosition).values({
      id: positionId,
      user: user.toLowerCase() as `0x${string}`,
      lendingPool: event.log.address.toLowerCase() as `0x${string}`,
      collateralWETH: token.toLowerCase() === TOKENS.WETH ? amount : 0n,
      collateralWBTC: token.toLowerCase() === TOKENS.WBTC ? amount : 0n,
      supplyShares: 0n,
      supplyAssets: 0n,
      borrowShares: 0n,
      borrowAssets: 0n,
      healthFactor: "999999",
      isHealthy: true,
      lastUpdated: event.block.timestamp,
      lastInterestAccrual: event.block.timestamp,
    });
  }

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.SUPPLY_COLLATERAL,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({ tokenSymbol: tokenId }),
  });
});

/**
 * WithdrawCollateral Event Handler
 * Triggered when a user withdraws collateral
 */
ponder.on("LendingPool:WithdrawCollateral", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db } = context;

  const positionId = createPositionId(user, event.log.address);
  const tokenId = getTokenIdentifier(token);

  // Get current position
  const currentPosition = await db.find(userPosition, { id: positionId });

  if (currentPosition) {
    const newCollateralWETH =
      token.toLowerCase() === TOKENS.WETH
        ? currentPosition.collateralWETH - amount
        : currentPosition.collateralWETH;
    const newCollateralWBTC =
      token.toLowerCase() === TOKENS.WBTC
        ? currentPosition.collateralWBTC - amount
        : currentPosition.collateralWBTC;

    await db.update(userPosition, { id: positionId }).set({
      collateralWETH: newCollateralWETH,
      collateralWBTC: newCollateralWBTC,
      lastUpdated: event.block.timestamp,
    });
  }

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.WITHDRAW_COLLATERAL,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({ tokenSymbol: tokenId }),
  });
});

/**
 * SupplyLiquidity Event Handler
 * Triggered when a user supplies liquidity (USDC) to the pool
 */
ponder.on("LendingPool:SupplyLiquidity", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db, client } = context;

  const positionId = createPositionId(user, event.log.address);

  // Read current pool state to calculate shares
  const totalSupplyShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyShares",
    args: [],
  });

  const totalSupplyAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyAssets",
    args: [],
  });

  const userSupplyShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "userSupplyShares",
    args: [user],
  });

  const userSupplyAssets = sharesToAssets(
    userSupplyShares as bigint,
    totalSupplyAssets as bigint,
    totalSupplyShares as bigint
  );

  // Check if position exists
  const existingPosition = await db.find(userPosition, { id: positionId });

  if (existingPosition) {
    await db.update(userPosition, { id: positionId }).set({
      supplyShares: userSupplyShares as bigint,
      supplyAssets: userSupplyAssets,
      lastUpdated: event.block.timestamp,
    });
  } else {
    await db.insert(userPosition).values({
      id: positionId,
      user: user.toLowerCase() as `0x${string}`,
      lendingPool: event.log.address.toLowerCase() as `0x${string}`,
      collateralWETH: 0n,
      collateralWBTC: 0n,
      supplyShares: userSupplyShares as bigint,
      supplyAssets: userSupplyAssets,
      borrowShares: 0n,
      borrowAssets: 0n,
      healthFactor: "999999",
      isHealthy: true,
      lastUpdated: event.block.timestamp,
      lastInterestAccrual: event.block.timestamp,
    });
  }

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.SUPPLY_LIQUIDITY,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({
      shares: (userSupplyShares as bigint).toString(),
      tokenSymbol: getTokenIdentifier(token),
    }),
  });

  // Update protocol metrics
  await updateProtocolMetrics(db, client, event.log.address, event.block.timestamp, event.block.number);
});

/**
 * WithdrawLiquidity Event Handler
 * Triggered when a user withdraws liquidity from the pool
 */
ponder.on("LendingPool:WithdrawLiquidity", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db, client } = context;

  const positionId = createPositionId(user, event.log.address);

  // Read updated pool state
  const totalSupplyShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyShares",
    args: [],
  });

  const totalSupplyAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalSupplyAssets",
    args: [],
  });

  const userSupplyShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "userSupplyShares",
    args: [user],
  });

  const userSupplyAssets = sharesToAssets(
    userSupplyShares as bigint,
    totalSupplyAssets as bigint,
    totalSupplyShares as bigint
  );

  // Update user position
  await db.update(userPosition, { id: positionId }).set({
    supplyShares: userSupplyShares as bigint,
    supplyAssets: userSupplyAssets,
    lastUpdated: event.block.timestamp,
  });

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.WITHDRAW_LIQUIDITY,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({
      shares: (userSupplyShares as bigint).toString(),
      tokenSymbol: getTokenIdentifier(token),
    }),
  });

  // Update protocol metrics
  await updateProtocolMetrics(db, client, event.log.address, event.block.timestamp, event.block.number);
});

/**
 * Borrow Event Handler
 * Triggered when a user borrows assets
 */
ponder.on("LendingPool:Borrow", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db, client } = context;

  const positionId = createPositionId(user, event.log.address);

  // Read current borrow state
  const totalBorrowShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowShares",
    args: [],
  });

  const totalBorrowAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowAssets",
    args: [],
  });

  const userBorrowShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "userBorrowShares",
    args: [user],
  });

  const userBorrowAssets = sharesToAssets(
    userBorrowShares as bigint,
    totalBorrowAssets as bigint,
    totalBorrowShares as bigint
  );

  // Get user position to calculate health factor
  const currentPosition = await db.find(userPosition, { id: positionId });

  let healthFactor = "999999";
  let isHealthy = true;

  if (currentPosition && userBorrowAssets > 0n) {
    const collateralValue = currentPosition.collateralWETH + currentPosition.collateralWBTC;
    const borrowValue = userBorrowAssets;

    if (borrowValue > 0n) {
      const liquidationThreshold = 85n * 10n ** 16n;
      healthFactor = calculateHealthFactor(collateralValue, borrowValue, liquidationThreshold);
      isHealthy = isPositionHealthy(healthFactor);
    }
  }

  // Update user position
  await db.update(userPosition, { id: positionId }).set({
    borrowShares: userBorrowShares as bigint,
    borrowAssets: userBorrowAssets,
    healthFactor,
    isHealthy,
    lastUpdated: event.block.timestamp,
  });

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.BORROW,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({
      shares: (userBorrowShares as bigint).toString(),
      tokenSymbol: getTokenIdentifier(token),
      healthFactor,
    }),
  });

  // Update protocol metrics
  await updateProtocolMetrics(db, client, event.log.address, event.block.timestamp, event.block.number);
});

/**
 * Repay Event Handler
 * Triggered when a user repays borrowed assets
 */
ponder.on("LendingPool:Repay", async ({ event, context }) => {
  const { user, token, amount } = event.args;
  const { db, client } = context;

  const positionId = createPositionId(user, event.log.address);

  // Read updated borrow state
  const totalBorrowShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowShares",
    args: [],
  });

  const totalBorrowAssets = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "totalBorrowAssets",
    args: [],
  });

  const userBorrowShares = await client.readContract({
    abi: LendingPoolStorageAbi,
    address: CONTRACTS.LENDING_POOL_STORAGE as `0x${string}`,
    functionName: "userBorrowShares",
    args: [user],
  });

  const userBorrowAssets = sharesToAssets(
    userBorrowShares as bigint,
    totalBorrowAssets as bigint,
    totalBorrowShares as bigint
  );

  // Recalculate health factor
  const currentPosition = await db.find(userPosition, { id: positionId });

  let healthFactor = "999999";
  let isHealthy = true;

  if (currentPosition && userBorrowAssets > 0n) {
    const collateralValue = currentPosition.collateralWETH + currentPosition.collateralWBTC;
    const liquidationThreshold = 85n * 10n ** 16n;
    healthFactor = calculateHealthFactor(collateralValue, userBorrowAssets, liquidationThreshold);
    isHealthy = isPositionHealthy(healthFactor);
  }

  // Update user position
  await db.update(userPosition, { id: positionId }).set({
    borrowShares: userBorrowShares as bigint,
    borrowAssets: userBorrowAssets,
    healthFactor,
    isHealthy,
    lastUpdated: event.block.timestamp,
  });

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: user.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.REPAY,
    amount,
    token: token.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({
      shares: (userBorrowShares as bigint).toString(),
      tokenSymbol: getTokenIdentifier(token),
      healthFactor,
    }),
  });

  // Update protocol metrics
  await updateProtocolMetrics(db, client, event.log.address, event.block.timestamp, event.block.number);
});

/**
 * Liquidation Event Handler
 * Triggered when a position is liquidated due to unhealthy health factor
 */
ponder.on("LendingPool:Liquidation", async ({ event, context }) => {
  const {
    borrower,
    borrowToken,
    collateralToken,
    userBorrowAssets,
    collateralToLiquidator,
    collateralToProtocol,
  } = event.args;
  const { db } = context;

  const positionId = createPositionId(borrower, event.log.address);

  // Record liquidation event
  await db.insert(liquidation).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    borrower: borrower.toLowerCase() as `0x${string}`,
    liquidator: event.transaction.from.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    debtRepaid: userBorrowAssets,
    collateralSeized: collateralToLiquidator + collateralToProtocol,
    collateralToProtocol,
    borrowToken: borrowToken.toLowerCase() as `0x${string}`,
    collateralToken: collateralToken.toLowerCase() as `0x${string}`,
  });

  // Update borrower position
  const currentPosition = await db.find(userPosition, { id: positionId });

  if (currentPosition) {
    const newCollateralWETH =
      collateralToken.toLowerCase() === TOKENS.WETH
        ? currentPosition.collateralWETH - (collateralToLiquidator + collateralToProtocol)
        : currentPosition.collateralWETH;
    const newCollateralWBTC =
      collateralToken.toLowerCase() === TOKENS.WBTC
        ? currentPosition.collateralWBTC - (collateralToLiquidator + collateralToProtocol)
        : currentPosition.collateralWBTC;

    await db.update(userPosition, { id: positionId }).set({
      collateralWETH: newCollateralWETH >= 0n ? newCollateralWETH : 0n,
      collateralWBTC: newCollateralWBTC >= 0n ? newCollateralWBTC : 0n,
      borrowShares: 0n,
      borrowAssets: 0n,
      healthFactor: "999999",
      isHealthy: true,
      lastUpdated: event.block.timestamp,
    });
  }

  // Record transaction
  await db.insert(transaction).values({
    id: createTransactionId(event.transaction.hash, event.log.logIndex + 1),
    hash: event.transaction.hash,
    blockNumber: event.block.number,
    timestamp: event.block.timestamp,
    user: borrower.toLowerCase() as `0x${string}`,
    lendingPool: event.log.address.toLowerCase() as `0x${string}`,
    type: TX_TYPES.LIQUIDATION,
    amount: userBorrowAssets,
    token: borrowToken.toLowerCase() as `0x${string}`,
    metadata: JSON.stringify({
      collateralToken: getTokenIdentifier(collateralToken),
      collateralSeized: (collateralToLiquidator + collateralToProtocol).toString(),
      liquidator: event.transaction.from,
    }),
  });
});
