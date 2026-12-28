# Nintey5 Capital

Fee-aware, opportunity-selective trading system optimized for **net profitability after all costs**.

## Core Philosophy

- Prefer maker execution when economically rational
- Calculate expected net profit **before** every entry
- Never chase price
- Reject trades where fees + spread + slippage eliminate edge
- Comfortable doing **zero trades** when conditions are poor
- Optimize for net profit, never for trade count

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

Then open **http://localhost:3847** for the live dashboard.

The system starts in **paper trading** mode with simulated BTCUSDT / ETHUSDT data and the Mean-Reversion Scalper.

## What is running

| Component | Status |
|-----------|--------|
| Risk Engine (hard rules) | Active |
| Leverage Manager (1x–5x auto) | Active |
| Capital Ledger (trading vs deposits) | Active |
| Edge Calculator | Active |
| Market Scanner | Active |
| Execution Intelligence (maker/taker) | Active |
| Mean Reversion Scalper | Active (paper) |
| Paper Market Data + Broker | Active |
| Dashboard + Status API | Active |
| Intraday Engine | Registered (not yet in live loop) |
| Claude Review Cycle | Structural hooks ready |

## Hard Rules

- Risk per trade: 0.25–0.5% of trading equity
- Hard daily (3%) & weekly (7%) drawdown limits
- No martingale / revenge sizing
- Automatic risk reduction on losing streaks
- Claude has **zero** execution or risk-override authority

## Capital Accounting

Two separate books:

1. **Trading-generated equity** — pure strategy performance
2. **Deposited capital** — external injections

Dashboard always shows both.

## Project Structure

```
src/
├── core/           RiskEngine, LeverageManager, CapitalLedger, EdgeCalculator
├── engines/        Scalping (MeanReversion) + Intraday skeletons
├── market/         PaperMarketData, PaperBroker, interfaces for real exchanges
├── trading/        PaperTradingLoop (full cycle)
├── scanner/        Opportunity ranking
├── execution/      Maker vs taker decision
├── tournament/     Strategy comparison
├── review/         Claude review package builder
└── dashboard/      Status UI + /api/status + /api/capital
```

## Next Steps

- Connect real exchange adapters (Binance, Bybit, etc.) behind the same interfaces
- Expand strategy tournament with more variants
- Wire Claude review cycle to periodic analysis
- Add proper position & order persistence

---

Built for disciplined, selective, fee-aware trading.
