import type { OrderType, TradeDecision, MarketSnapshot } from "../core/types.js";
import { EdgeCalculator } from "../core/EdgeCalculator.js";

/**
 * Decides whether maker or taker execution makes economic sense
 * for a given approved trade.
 */
export class ExecutionIntelligence {
  constructor(private edgeCalculator: EdgeCalculator) {}

  decide(decision: TradeDecision, snapshot: MarketSnapshot): OrderType {
    if (!decision.approved || !decision.edge) {
      return "maker"; // safe default
    }

    // Re-evaluate edge under both fee regimes
    const makerEdge = this.edgeCalculator.assess(
      decision.edge.expectedMove,
      snapshot.spreadBps,
      decision.edge.expectedCosts.expectedSlippage,
      true // maker
    );

    const takerEdge = this.edgeCalculator.assess(
      decision.edge.expectedMove,
      snapshot.spreadBps,
      decision.edge.expectedCosts.expectedSlippage * 1.3, // assume worse slippage as taker
      false // taker
    );

    // Prefer maker if it still has edge
    if (makerEdge.hasEdge) {
      return "maker";
    }

    // Only take liquidity if taker still has meaningful edge
    // and the signal confidence is high
    if (takerEdge.hasEdge && decision.signal.confidence >= 0.75) {
      return "taker";
    }

    // Otherwise stay passive or skip (upstream already approved,
    // but we still prefer not to cross if edge is marginal)
    return "maker";
  }
}
