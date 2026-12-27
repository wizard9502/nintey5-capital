import type { Strategy } from "../engines/Strategy.js";
import type { PerformanceMetrics, MarketSnapshot, MarketRegime } from "../core/types.js";

export interface TournamentResult {
  strategyId: string;
  name: string;
  metrics: PerformanceMetrics;
  rank: number;
}

/**
 * Runs multiple strategy variants in parallel (paper mode)
 * and ranks them purely on net profitability after costs.
 */
export class StrategyTournament {
  private strategies: Strategy[] = [];
  private results = new Map<string, PerformanceMetrics>();

  register(strategy: Strategy): void {
    this.strategies.push(strategy);
    this.results.set(strategy.id, this.emptyMetrics());
  }

  /** Feed the same market data to every registered strategy */
  onMarketUpdate(snapshot: MarketSnapshot, regime: MarketRegime): void {
    for (const strategy of this.strategies) {
      const signal = strategy.onMarketUpdate(snapshot, regime);
      // In a full implementation we would simulate fills,
      // apply costs, and update the metrics for that strategy.
      // For now this is the structural hook.
      if (signal) {
        // TODO: paper fill simulation + cost accounting
      }
    }
  }

  /** Rank strategies by net PnL (primary) then profit factor */
  getRankings(): TournamentResult[] {
    const ranked = Array.from(this.results.entries())
      .map(([id, metrics]) => {
        const strategy = this.strategies.find((s) => s.id === id)!;
        return {
          strategyId: id,
          name: strategy.name,
          metrics,
          rank: 0,
        };
      })
      .sort((a, b) => {
        if (b.metrics.netPnl !== a.metrics.netPnl) {
          return b.metrics.netPnl - a.metrics.netPnl;
        }
        return b.metrics.profitFactor - a.metrics.profitFactor;
      });

    ranked.forEach((r, i) => (r.rank = i + 1));
    return ranked;
  }

  private emptyMetrics(): PerformanceMetrics {
    return {
      netPnl: 0,
      grossPnl: 0,
      totalFees: 0,
      totalSlippage: 0,
      winRate: 0,
      profitFactor: 0,
      maxDrawdown: 0,
      trades: 0,
      avgExpectedEdge: 0,
      avgRealizedEdge: 0,
    };
  }
}
