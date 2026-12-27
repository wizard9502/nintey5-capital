import type {
  RiskLimits,
  TradeSignal,
  TradeDecision,
  EdgeAssessment,
  CapitalSnapshot,
  PositionSizeRequest,
} from "./types.js";
import { EdgeCalculator } from "./EdgeCalculator.js";

/**
 * Hard Rules Layer.
 *
 * Nothing trades without going through this engine.
 * Claude and strategies have zero authority to override these limits.
 */
export class RiskEngine {
  private limits: RiskLimits;
  private consecutiveLosses = 0;
  private currentRiskMultiplier = 1.0;

  constructor(
    limits: RiskLimits,
    private edgeCalculator: EdgeCalculator,
    private getCapital: () => CapitalSnapshot
  ) {
    this.limits = { ...limits };
  }

  /** Update limits (only allowed from controlled config, never from Claude) */
  updateLimits(partial: Partial<RiskLimits>): void {
    this.limits = { ...this.limits, ...partial };
  }

  getLimits(): Readonly<RiskLimits> {
    return this.limits;
  }

  /**
   * Main gate. Every signal must pass here before any order is sent.
   */
  evaluate(signal: TradeSignal, marketSpreadBps: number, expectedSlippageBps: number): TradeDecision {
    const capital = this.getCapital();

    // 1. Drawdown circuits
    if (this.isDailyDrawdownBreached(capital)) {
      return this.reject(signal, "Daily drawdown limit reached");
    }
    if (this.isWeeklyDrawdownBreached(capital)) {
      return this.reject(signal, "Weekly drawdown limit reached");
    }

    // 2. Edge check — never trade when costs eliminate the edge
    const edge = this.edgeCalculator.assess(
      signal.expectedMove,
      marketSpreadBps,
      expectedSlippageBps
    );

    if (!edge.hasEdge) {
      return this.reject(signal, edge.reason ?? "No edge after costs");
    }

    // 3. Position sizing with current risk multiplier (reduced after losses)
    const riskPercent = this.getEffectiveRiskPercent();
    const sizeRequest: PositionSizeRequest = {
      symbol: signal.symbol,
      side: signal.side,
      riskPercent,
      stopDistance: signal.stopDistance,
      currentEquity: capital.tradingEquity, // we size off trading equity, not deposits
      currentLeverage: 1, // leverage is applied later by LeverageManager
    };

    const positionSize = this.calculatePositionSize(sizeRequest);

    if (positionSize <= 0) {
      return this.reject(signal, "Position size calculated as zero or negative");
    }

    return {
      signal,
      approved: true,
      reason: "Passed all risk checks",
      positionSize,
      preferredExecution: "maker", // default preference; ExecutionIntelligence may override
      edge,
    };
  }

  /** Called after a closed trade to update streak state */
  recordTradeResult(won: boolean): void {
    if (won) {
      this.consecutiveLosses = 0;
      // Slowly restore risk multiplier toward 1.0
      this.currentRiskMultiplier = Math.min(1.0, this.currentRiskMultiplier + 0.1);
    } else {
      this.consecutiveLosses += 1;
      // Reduce risk after consecutive losses
      if (this.consecutiveLosses >= 2) {
        this.currentRiskMultiplier = Math.max(0.4, this.currentRiskMultiplier * 0.75);
      }
    }
  }

  private getEffectiveRiskPercent(): number {
    const base = (this.limits.minRiskPerTrade + this.limits.maxRiskPerTrade) / 2;
    return base * this.currentRiskMultiplier;
  }

  private calculatePositionSize(req: PositionSizeRequest): number {
    // Risk amount in quote currency
    const riskAmount = req.currentEquity * req.riskPercent;

    if (req.stopDistance <= 0) return 0;

    // Simple size = riskAmount / stopDistance
    // (In real implementation this would account for contract size, tick value, etc.)
    return riskAmount / req.stopDistance;
  }

  private isDailyDrawdownBreached(capital: CapitalSnapshot): boolean {
    if (capital.peakTradingEquity <= 0) return false;
    const dd = (capital.peakTradingEquity - capital.tradingEquity) / capital.peakTradingEquity;
    // Also check daily PnL relative to start-of-day equity (simplified here)
    return dd >= this.limits.maxDailyDrawdown || capital.dailyPnl <= -this.limits.maxDailyDrawdown * capital.peakTradingEquity;
  }

  private isWeeklyDrawdownBreached(capital: CapitalSnapshot): boolean {
    if (capital.peakTradingEquity <= 0) return false;
    const dd = (capital.peakTradingEquity - capital.tradingEquity) / capital.peakTradingEquity;
    return dd >= this.limits.maxWeeklyDrawdown || capital.weeklyPnl <= -this.limits.maxWeeklyDrawdown * capital.peakTradingEquity;
  }

  private reject(signal: TradeSignal, reason: string): TradeDecision {
    return {
      signal,
      approved: false,
      reason,
      preferredExecution: "maker",
    };
  }
}
