import type { TradeSignal, MarketSnapshot, MarketRegime } from "../core/types.js";

/**
 * Base interface every strategy must implement.
 * Strategies only *propose* signals. The RiskEngine decides whether they may trade.
 */
export interface Strategy {
  readonly id: string;
  readonly name: string;
  readonly type: "scalping" | "intraday";

  /** Called on every relevant market update */
  onMarketUpdate(snapshot: MarketSnapshot, regime: MarketRegime): TradeSignal | null;

  /** Optional lifecycle hooks */
  onStart?(): void | Promise<void>;
  onStop?(): void | Promise<void>;
}
