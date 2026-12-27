import type { Strategy } from "../Strategy.js";
import type { TradeSignal, MarketSnapshot, MarketRegime } from "../../core/types.js";

/**
 * Primary engine (70% research priority).
 * Focused on high-frequency, fee-aware, selective entries.
 *
 * This is a skeleton — concrete signal logic will be developed
 * and refined via the Strategy Tournament + Claude review cycle.
 */
export class ScalpingEngine implements Strategy {
  readonly id = "scalping-v1";
  readonly name = "Fee-Aware Scalper v1";
  readonly type = "scalping" as const;

  onMarketUpdate(snapshot: MarketSnapshot, regime: MarketRegime): TradeSignal | null {
    // Skeleton: real logic will live here and in strategy variants.
    // Key principles already enforced upstream:
    // - Prefer maker
    // - Require positive expected net edge
    // - Be willing to do nothing

    if (regime === "dead" || regime === "low_volatility") {
      return null; // deliberately idle
    }

    // Placeholder — no signal yet
    return null;
  }
}
