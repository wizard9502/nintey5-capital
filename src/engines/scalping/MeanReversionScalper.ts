import type { Strategy } from "../Strategy.js";
import type { TradeSignal, MarketSnapshot, MarketRegime } from "../../core/types.js";

interface PricePoint {
  mid: number;
  ts: number;
}

/**
 * Concrete scalping strategy: short-term mean reversion.
 *
 * Logic (simplified but realistic):
 * - Maintain a short rolling window of mid prices
 * - When price deviates beyond a threshold from the recent mean
 *   *and* spread is tight *and* regime is acceptable → signal a reversion trade
 * - Always requires enough expected move to cover costs (enforced upstream)
 * - Deliberately returns null most of the time (selectivity)
 */
export class MeanReversionScalper implements Strategy {
  readonly id = "scalp-meanrev-v1";
  readonly name = "Mean Reversion Scalper v1";
  readonly type = "scalping" as const;

  private history = new Map<string, PricePoint[]>();
  private readonly windowMs = 45_000;       // 45s lookback
  private readonly minPoints = 12;
  private readonly deviationThreshold = 0.0009; // 9 bps from mean
  private readonly maxSpreadBps = 8;
  private readonly cooldownMs = 12_000;
  private lastSignalTs = new Map<string, number>();

  onMarketUpdate(snapshot: MarketSnapshot, regime: MarketRegime): TradeSignal | null {
    if (regime === "dead" || regime === "low_volatility") {
      return null;
    }

    if (snapshot.spreadBps > this.maxSpreadBps) {
      return null; // never chase wide spreads
    }

    const now = snapshot.timestamp;
    const last = this.lastSignalTs.get(snapshot.symbol) ?? 0;
    if (now - last < this.cooldownMs) {
      return null;
    }

    // Update history
    let points = this.history.get(snapshot.symbol) ?? [];
    points.push({ mid: snapshot.mid, ts: now });
    points = points.filter((p) => now - p.ts <= this.windowMs);
    this.history.set(snapshot.symbol, points);

    if (points.length < this.minPoints) return null;

    const mean = points.reduce((s, p) => s + p.mid, 0) / points.length;
    const deviation = (snapshot.mid - mean) / mean; // signed

    // Need clear deviation
    if (Math.abs(deviation) < this.deviationThreshold) return null;

    const side = deviation > 0 ? "short" : "long"; // fade the move
    const expectedMoveBps = Math.abs(deviation) * 10_000 * 0.55; // expect partial reversion

    // Stop roughly 1.2× the deviation (tight for scalping)
    const stopDistance = Math.abs(snapshot.mid - mean) * 1.2;

    this.lastSignalTs.set(snapshot.symbol, now);

    return {
      id: `mr-${snapshot.symbol}-${now}`,
      strategyId: this.id,
      symbol: snapshot.symbol,
      side,
      confidence: Math.min(0.85, 0.55 + Math.abs(deviation) * 200),
      expectedMove: expectedMoveBps,
      stopDistance,
      timestamp: now,
      metadata: {
        mean,
        deviationBps: deviation * 10_000,
        spreadBps: snapshot.spreadBps,
      },
    };
  }
}
