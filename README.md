# Nintey5 Capital

Fee-aware, opportunity-selective trading system optimized for **net profitability after all costs**.

## Core Philosophy

- Prefer maker execution when economically rational
- Calculate expected net profit **before** every entry
- Never chase price
- Reject trades where fees + spread + slippage eliminate edge
- Comfortable doing **zero trades** when conditions are poor
- Optimize for net profit, never for trade count

## Strategy Priority

| Engine    | Research Priority |
|-----------|-------------------|
| Scalping  | 70%               |
| Intraday  | 30%               |

## Hard Rules (Non-Negotiable)

- Risk per trade: 0.25–0.5% of equity (starting)
- Hard daily & weekly drawdown limits
- No martingale / revenge trading / uncontrolled leverage
- Automatic risk reduction during losing streaks
- Position size increases only when equity + verified performance justify it
- Claude has **zero** direct execution or risk override authority

## Capital Accounting

Two separate ledgers are maintained:

1. **Trading-generated equity** — pure strategy performance
2. **Deposited capital** — external injections

This prevents the illusion of edge when growth comes mostly from deposits.

## Architecture Overview

```
src/
├── core/           # RiskEngine, LeverageManager, CapitalLedger, EdgeCalculator
├── engines/        # ScalpingEngine (primary), IntradayEngine
├── scanner/        # Dynamic market opportunity ranking
├── execution/      # Maker/Taker intelligence
├── tournament/     # Parallel strategy evaluation (paper)
└── review/         # Claude periodic strategy review hooks
```

## Leverage Control

User sets either:
- A hard **maximum leverage**, or
- An allowed **leverage range**

The system automatically adjusts leverage *within* those bounds based on volatility, drawdown, opportunity quality, and equity trajectory. It never exceeds the configured max.

## Getting Started

```bash
npm install
cp .env.example .env
npm run dev
```

---

Built for disciplined, selective, fee-aware trading.
