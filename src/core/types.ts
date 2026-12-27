/**
 * Core domain types for Nintey5 Capital
 */

export type Side = "long" | "short";

export type OrderType = "maker" | "taker";

export type MarketRegime = "high_volatility" | "normal" | "low_volatility" | "dead";

export interface Instrument {
  symbol: string;
  base: string;
  quote: string;
}

export interface MarketSnapshot {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  spread: number;           // absolute
  spreadBps: number;        // basis points
  volume24h?: number;
  timestamp: number;
}

export interface ExpectedCosts {
  fees: number;             // expected fee cost in quote currency or bps
  spread: number;
  expectedSlippage: number;
  total: number;
}

export interface EdgeAssessment {
  expectedMove: number;
  expectedCosts: ExpectedCosts;
  expectedNetProfit: number;
  hasEdge: boolean;
  reason?: string;
}

export interface RiskLimits {
  minRiskPerTrade: number;      // e.g. 0.0025 = 0.25%
  maxRiskPerTrade: number;      // e.g. 0.005  = 0.5%
  maxDailyDrawdown: number;     // e.g. 0.03
  maxWeeklyDrawdown: number;    // e.g. 0.07
  maxLeverage: number;
  minLeverage?: number;         // if using a range
}

export interface PositionSizeRequest {
  symbol: string;
  side: Side;
  riskPercent: number;          // desired risk as fraction of equity
  stopDistance: number;         // absolute or relative
  currentEquity: number;
  currentLeverage: number;
}

export interface TradeSignal {
  id: string;
  strategyId: string;
  symbol: string;
  side: Side;
  confidence: number;           // 0–1
  expectedMove: number;
  stopDistance: number;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface TradeDecision {
  signal: TradeSignal;
  approved: boolean;
  reason: string;
  positionSize?: number;
  leverage?: number;
  preferredExecution: OrderType;
  edge?: EdgeAssessment;
}

export interface CapitalSnapshot {
  tradingEquity: number;        // pure strategy performance
  depositedCapital: number;     // external deposits
  totalEquity: number;          // tradingEquity + depositedCapital (adjusted)
  peakTradingEquity: number;
  dailyPnl: number;
  weeklyPnl: number;
}

export interface PerformanceMetrics {
  netPnl: number;
  grossPnl: number;
  totalFees: number;
  totalSlippage: number;
  winRate: number;
  profitFactor: number;
  maxDrawdown: number;
  trades: number;
  avgExpectedEdge: number;
  avgRealizedEdge: number;
}
