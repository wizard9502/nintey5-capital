import type { EdgeAssessment, ExpectedCosts } from "./types.js";

/**
 * Calculates whether a trade still has positive expected net profit
 * after fees, spread and expected slippage.
 */
export class EdgeCalculator {
  constructor(
    /** Typical taker fee in basis points (e.g. 5 = 0.05%) */
    private defaultTakerFeeBps = 5,
    /** Typical maker fee in basis points (can be negative / rebate) */
    private defaultMakerFeeBps = 2
  ) {}

  /**
   * @param expectedMoveBps   Expected favorable move in basis points
   * @param spreadBps         Current spread in basis points
   * @param expectedSlippageBps Expected slippage in basis points
   * @param preferMaker       Whether we intend to use maker execution
   */
  assess(
    expectedMoveBps: number,
    spreadBps: number,
    expectedSlippageBps: number,
    preferMaker = true
  ): EdgeAssessment {
    const feeBps = preferMaker ? this.defaultMakerFeeBps : this.defaultTakerFeeBps;

    // Round-trip fee approximation (entry + exit)
    const roundTripFeeBps = feeBps * 2;

    const costs: ExpectedCosts = {
      fees: roundTripFeeBps,
      spread: spreadBps,
      expectedSlippage: expectedSlippageBps,
      total: roundTripFeeBps + spreadBps + expectedSlippageBps,
    };

    const expectedNet = expectedMoveBps - costs.total;

    const hasEdge = expectedNet > 0;

    return {
      expectedMove: expectedMoveBps,
      expectedCosts: costs,
      expectedNetProfit: expectedNet,
      hasEdge,
      reason: hasEdge
        ? undefined
        : `Expected move ${expectedMoveBps.toFixed(1)} bps <= total costs ${costs.total.toFixed(1)} bps`,
    };
  }
}
