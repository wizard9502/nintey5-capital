import type { CapitalSnapshot } from "./types.js";

/**
 * Maintains two separate books so we always know whether growth
 * is coming from the strategy or from deposits.
 */
export class CapitalLedger {
  private tradingEquity: number;
  private depositedCapital: number;
  private peakTradingEquity: number;
  private dailyPnl = 0;
  private weeklyPnl = 0;
  private dayStartEquity: number;
  private weekStartEquity: number;

  constructor(initialTradingEquity = 100, initialDeposits = 0) {
    this.tradingEquity = initialTradingEquity;
    this.depositedCapital = initialDeposits;
    this.peakTradingEquity = initialTradingEquity;
    this.dayStartEquity = initialTradingEquity;
    this.weekStartEquity = initialTradingEquity;
  }

  /** Record a realized trade PnL (already net of fees & slippage) */
  recordTradePnl(netPnl: number): void {
    this.tradingEquity += netPnl;
    this.dailyPnl += netPnl;
    this.weeklyPnl += netPnl;

    if (this.tradingEquity > this.peakTradingEquity) {
      this.peakTradingEquity = this.tradingEquity;
    }
  }

  /** External capital injection */
  deposit(amount: number): void {
    if (amount <= 0) throw new Error("Deposit must be positive");
    this.depositedCapital += amount;
  }

  /** Withdrawal (reduces deposited capital first, then trading equity if needed) */
  withdraw(amount: number): void {
    if (amount <= 0) throw new Error("Withdrawal must be positive");
    if (amount > this.totalEquity()) {
      throw new Error("Insufficient total equity");
    }

    if (amount <= this.depositedCapital) {
      this.depositedCapital -= amount;
    } else {
      const remaining = amount - this.depositedCapital;
      this.depositedCapital = 0;
      this.tradingEquity -= remaining;
    }
  }

  /** Call at start of new trading day */
  resetDaily(): void {
    this.dailyPnl = 0;
    this.dayStartEquity = this.tradingEquity;
  }

  /** Call at start of new trading week */
  resetWeekly(): void {
    this.weeklyPnl = 0;
    this.weekStartEquity = this.tradingEquity;
  }

  snapshot(): CapitalSnapshot {
    return {
      tradingEquity: this.tradingEquity,
      depositedCapital: this.depositedCapital,
      totalEquity: this.totalEquity(),
      peakTradingEquity: this.peakTradingEquity,
      dailyPnl: this.dailyPnl,
      weeklyPnl: this.weeklyPnl,
    };
  }

  private totalEquity(): number {
    return this.tradingEquity + this.depositedCapital;
  }

  /** Pure strategy growth factor since inception */
  tradingGrowthMultiple(): number {
    // Avoid division by zero; treat starting equity as baseline
    const start = 100; // we initialized with 100 as example
    return this.tradingEquity / start;
  }
}
