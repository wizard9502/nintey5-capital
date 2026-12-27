import type { TournamentResult, PerformanceMetrics } from "../tournament/StrategyTournament.js";
import type { CapitalSnapshot } from "../core/types.js";

export interface ReviewInput {
  tournamentRankings: TournamentResult[];
  capital: CapitalSnapshot;
  recentExecutionQuality: {
    avgExpectedEdgeBps: number;
    avgRealizedEdgeBps: number;
    fillRate: number;
  };
  period: {
    from: string;
    to: string;
  };
}

export interface ReviewProposal {
  id: string;
  timestamp: number;
  summary: string;
  suggestedChanges: string[];
  riskImpact: "none" | "low" | "medium" | "high";
  requiresHumanApproval: true; // always true by design
}

/**
 * Claude Review Cycle
 *
 * Claude may analyze performance and propose improvements.
 * It has zero execution authority and cannot change risk limits.
 * Every proposal requires explicit human (or gated) approval.
 */
export class ClaudeReviewCycle {
  private proposals: ReviewProposal[] = [];

  /**
   * Prepare a structured review package that can be sent to Claude.
   * The actual LLM call lives outside this class (or behind an interface)
   * so that the core system stays free of direct model dependencies.
   */
  prepareReviewPackage(input: ReviewInput): string {
    const lines: string[] = [
      "# Nintey5 Capital — Strategy Review Package",
      `Period: ${input.period.from} → ${input.period.to}`,
      "",
      "## Capital",
      `- Trading equity: ${input.capital.tradingEquity.toFixed(2)}`,
      `- Deposited capital: ${input.capital.depositedCapital.toFixed(2)}`,
      `- Peak trading equity: ${input.capital.peakTradingEquity.toFixed(2)}`,
      "",
      "## Tournament Rankings (by net PnL after costs)",
    ];

    for (const r of input.tournamentRankings) {
      lines.push(
        `${r.rank}. ${r.name} (${r.strategyId}) → Net PnL: ${r.metrics.netPnl.toFixed(2)} | PF: ${r.metrics.profitFactor.toFixed(2)} | Trades: ${r.metrics.trades}`
      );
    }

    lines.push(
      "",
      "## Execution Quality",
      `- Avg expected edge: ${input.recentExecutionQuality.avgExpectedEdgeBps.toFixed(1)} bps`,
      `- Avg realized edge: ${input.recentExecutionQuality.avgRealizedEdgeBps.toFixed(1)} bps`,
      `- Fill rate: ${(input.recentExecutionQuality.fillRate * 100).toFixed(1)}%`,
      "",
      "## Instructions for Claude",
      "- Propose concrete, testable improvements only.",
      "- Never suggest loosening risk limits or giving the model execution rights.",
      "- Rank proposals by expected impact on net profitability after costs.",
      "- Prefer changes that improve selectivity and cost awareness over increasing trade frequency."
    );

    return lines.join("\n");
  }

  /** Record a proposal that came back from Claude (always requires approval) */
  recordProposal(proposal: Omit<ReviewProposal, "requiresHumanApproval">): ReviewProposal {
    const full: ReviewProposal = {
      ...proposal,
      requiresHumanApproval: true,
    };
    this.proposals.push(full);
    return full;
  }

  getPendingProposals(): ReviewProposal[] {
    return [...this.proposals];
  }
}
