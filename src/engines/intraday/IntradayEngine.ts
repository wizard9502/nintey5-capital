import type { Strategy } from "../Strategy.js";
import type { TradeSignal, MarketSnapshot, MarketRegime } from "../../core/types.js";

/**
 * Secondary engine (30% research priority).
 * Higher-conviction, slightly longer-horizon setups.
 */
export class IntradayEngine implements Strategy {
  readonly id = "intraday-v1";
  readonly name = "Intraday Momentum v1";
  readonly type = "intraday" as const;

  onMarketUpdate(snapshot: MarketSnapshot, regime: MarketRegime): TradeSignal | null {
    // Skeleton — to be developed later
    return null;
  }
}
