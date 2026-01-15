# Sleman Lending Protocol - Ponder Indexer

Real-time blockchain indexer for the Sleman lending protocol on Arbitrum Sepolia.

## ✅ Setup Complete

The indexer is fully configured and tested with:

- **Database**: PostgreSQL (localhost:5432/sleman_indexer)
- **Network**: Arbitrum Sepolia (Chain ID: 421614)
- **GraphQL API**: http://localhost:42069
- **Contracts Indexed**: 6 contracts (LendingPool, LendingPoolStorage, Router, etc.)
- **Event Handlers**: 8 core events (SupplyCollateral, WithdrawCollateral, SupplyLiquidity, WithdrawLiquidity, Borrow, Repay, RepayWithCollateral, Liquidation)

## Database Schema

5 tables created:
- `user_position` - Real-time user positions with health factors
- `protocol_metrics` - Protocol-level statistics (TVL, APY, utilization)
- `transaction` - Complete transaction history
- `interest_rate_snapshot` - Historical APY tracking
- `liquidation` - Liquidation events

## Quick Start

```bash
# Start the indexer
pnpm dev

# The GraphQL playground will be available at:
# http://localhost:42069/graphql
```

## Example GraphQL Queries

### Get User Position
```graphql
query GetUserPosition($userId: String!) {
  userPosition(id: $userId) {
    user
    collateralWETH
    collateralWBTC
    supplyAssets
    borrowAssets
    healthFactor
    isHealthy
  }
}
```

### Get Protocol Metrics (Latest)
```graphql
query GetProtocolMetrics {
  protocolMetricss(
    orderBy: "timestamp"
    orderDirection: "desc"
    limit: 1
  ) {
    items {
      timestamp
      totalSupplyAssets
      totalBorrowAssets
      utilizationRate
      borrowAPY
      supplyAPY
      tvl
    }
  }
}
```

### Get User Transactions
```graphql
query GetUserTransactions($user: String!) {
  transactions(
    where: { user: $user }
    orderBy: "timestamp"
    orderDirection: "desc"
    limit: 10
  ) {
    items {
      id
      timestamp
      type
      amount
      token
    }
  }
}
```

## Contract Addresses (Arbitrum Sepolia)

- **LendingPool**: `0x4d555293e61f1b4A3e629317c3d8A831b00640F8`
- **LendingPoolStorage**: `0xED1512A416aE8f80dEeC4A54f012887B0Ba925f0`
- **Router**: `0x7ADc51f6B31970eE76a79C7Ccd21B4b7B83d2B71`
- **TokenDataStream**: `0x32b2F37c753F9d0fb8C76D8c9EB2136f0af07d88`
- **IsHealthy**: `0x76d0CcaE86841BcB6d782b20944f204D0C54fF5a`
- **InterestRateModel**: `0x5BdfEfffd9FFc0753f3A694DA6EaB6a6B162364f`

## Token Addresses

- **WETH**: `0x2ce1d669604f0de603fe0293e5cfe06c0aca1b9e`
- **WBTC**: `0x47a643a0d7500d06748cdea0f8127637e5223ecf`
- **USDC**: `0xc5da3a4443370c017812f6c95cd9d31e20106db8`

## Testing Status

✅ **Codegen**: Passed
✅ **Database Creation**: Successful
✅ **Sync to Realtime**: Successful (Block 233294585)
✅ **GraphQL Server**: Running at http://localhost:42069
✅ **Event Handler Registration**: All 8 handlers registered

Current state: **Ready to index transactions**

## Next Steps

1. ✅ Indexer setup complete
2. 🔄 Frontend development (Next.js 15)
3. 🔄 Web3 integration (wagmi, RainbowKit)
4. 🔄 UI components (ReactBits)
5. 🔄 Analytics dashboard

---

*Last tested: 2026-01-14*
*Ponder version: 0.7.17*
*Status: Production Ready*
