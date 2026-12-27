import type { MarketSnapshot, MarketRegime, Instrument } from "../core/types.js";

export interface OpportunityScore {
  symbol: string;
  score: number;          // 0–100
  spreadBps: number;
  regime: MarketRegime;
  reasons: string[];
}

/**
 * Continuously ranks instruments by scalping quality.
 */
export class MarketScanner {
  private latest = new Map<string, MarketSnapshot>();
  private regimes = new Map<string, MarketRegime>();

  update(snapshot: MarketSnapshot): void {
    this.latest.set(snapshot.symbol, snapshot);
    this.regimes.set(snapshot.symbol, this.detectRegime(snapshot));
  }

  getRegime(symbol: string): MarketRegime {
    return this.regimes.get(symbol) ?? "normal";
  }

  /**
   * Returns instruments ranked best → worst for scalping right now.
   */
  rankOpportunities(symbols?: string[]): OpportunityScore[] {
    const candidates = symbols
      ? symbols.map((s) => this.latest.get(s)).filter(Boolean) as MarketSnapshot[]
      : Array.from(this.latest.values());

    const scored = candidates.map((snap) => this.score(snap));
    return scored.sort((a, b) => b.score - a.score);
  }

  private score(snap: MarketSnapshot): OpportunityScore {
    const reasons: string[] = [];
    let score = 50;

    // Tighter spreads are better
    if (snap.spreadBps < 5) {
      score += 25;
      reasons.push("Tight spread");
    } else if (snap.spreadBps < 12) {
      score += 10;
      reasons.push("Acceptable spread");
    } else if (snap.spreadBps > 25) {
      score -= 30;
      reasons.push("Wide spread — avoid");
    }

    const regime = this.getRegime(snap.symbol);
    if (regime === "high_volatility") {
      score += 15;
      reasons.push("Elevated volatility");
    } else if (regime === "dead" || regime === "low_volatility") {
      score -= 25;
      reasons.push("Low activity regime");
    }

    // Clamp
    score = Math.max(0, Math.min(100, score));

    return {
      symbol: snap.symbol,
      score,
      spreadBps: snap.spreadBps,
      regime,
      reasons,
    };
  }

  private detectRegime(snap: MarketSnapshot): MarketRegime {
    // Very rough placeholder — real implementation would use
    // realized vol, range, volume profile, etc.
    if (snap.spreadBps > 30) return "dead";
    if (snap.spreadBps > 18) return "low_volatility";
    // In future: compare current range / ATR vs historical
    return "normal";
  }
}
