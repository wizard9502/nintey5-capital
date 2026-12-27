# Nintey5 Capital — Architecture

## Design Goals

1. **Net profit after costs** is the only optimization target.
2. The system must be comfortable doing nothing.
3. Hard risk rules cannot be bypassed by any strategy or by Claude.
4. Claude reviews and proposes improvements — it never executes or overrides risk.

## Layers

### 1. Risk Engine (Hard Rules)

Sits above everything. Enforces:

- Risk per trade bounds (0.25–0.5% starting)
- Daily / weekly drawdown circuits
- No martingale / revenge sizing
- Edge existence check (expected move > fees + spread + expected slippage)
- Automatic risk reduction on losing streaks
- Claude has zero authority here

### 2. Leverage Manager

- User configures either a hard max leverage **or** an allowed range
- System auto-adjusts leverage *inside* the allowed bounds based on:
  - Volatility regime
  - Recent performance / current drawdown
  - Opportunity quality
  - Equity trajectory
- Never exceeds configured maximum

### 3. Capital Ledger

Two separate books:

- `tradingEquity` — performance generated purely by the strategy
- `depositedCapital` — external capital injections

Dashboard and reporting always show both so we know whether the edge is real.

### 4. Edge Calculator

Before any entry:

```
expectedNetProfit = expectedMove - fees - spread - expectedSlippage
```

If `expectedNetProfit <= 0` → reject.

### 5. Market Scanner

Continuously ranks instruments by scalping quality:
- Spread
- Liquidity depth
- Volatility regime
- Recent fill quality / actual vs estimated costs

### 6. Execution Intelligence

Decides maker vs taker in real time based on:
- Expected edge after fees
- Current queue position / book dynamics
- Urgency of the signal

### 7. Strategy Engines

- **ScalpingEngine** (primary, 70% research priority)
- **IntradayEngine** (secondary, 30%)

Both must request permission from the Risk Engine before any order.

### 8. Strategy Tournament

Runs multiple strategy variants in parallel (paper mode).
Ranks them strictly on net PnL after all costs.

### 9. Claude Review Cycle

Periodic analysis of:
- Strategy tournament results
- Actual vs estimated execution costs
- Regime performance
- Suggested parameter or logic improvements

Claude proposes. Human (or controlled promotion gate) approves. Claude never gets execution keys or risk override rights.

## Data Flow (Simplified)

```
Market Data → Scanner → Opportunity Ranking
                              ↓
                    Strategy Engines (generate signals)
                              ↓
                    Edge Calculator (filter)
                              ↓
                    Risk Engine (final gate)
                              ↓
                    Execution Intelligence (maker/taker decision)
                              ↓
                    Exchange / Paper Broker
                              ↓
                    Capital Ledger + Cost Tracking
```
