import type { MarketRegime, RiskLimits } from "./types.js";

export interface LeverageConfig {
  /** Hard maximum leverage the system may never exceed */
  maxLeverage: number;
  /** Optional minimum (for range mode). If omitted, system can go down to 1x */
  minLeverage?: number;
}

/**
 * Manages leverage within user-defined bounds.
 *
 * User sets either:
 *   - a hard max leverage, or
 *   - an allowed range [min, max]
 *
 * The system automatically selects a leverage *inside* those bounds
 * based on regime, performance and opportunity quality.
 * It never exceeds the configured maximum.
 */
export class LeverageManager {
  private config: LeverageConfig;

  constructor(config: LeverageConfig) {
    this.config = { ...config };
    if (this.config.minLeverage && this.config.minLeverage > this.config.maxLeverage) {
      throw new Error("minLeverage cannot be greater than maxLeverage");
    }
  }

  /** Update the allowed leverage bounds (user-controlled) */
  setConfig(config: Partial<LeverageConfig>): void {
    this.config = { ...this.config, ...config };
    if (this.config.minLeverage && this.config.minLeverage > this.config.maxLeverage) {
      throw new Error("minLeverage cannot be greater than maxLeverage");
    }
  }

  getConfig(): Readonly<LeverageConfig> {
    return this.config;
  }

  /**
   * Returns the leverage the system should use right now.
   * Always respects the hard max.
   */
  getCurrentLeverage(params: {
    regime: MarketRegime;
    recentPerformanceScore: number; // -1 (bad) to +1 (good)
    opportunityQuality: number;     // 0–1
    currentDrawdown: number;        // 0–1
  }): number {
    const { regime, recentPerformanceScore, opportunityQuality, currentDrawdown } = params;

    const min = this.config.minLeverage ?? 1;
    const max = this.config.maxLeverage;

    // Start from midpoint of allowed range
    let target = (min + max) / 2;

    // Regime adjustments
    switch (regime) {
      case "high_volatility":
        target *= 0.7; // reduce leverage when vol is high
        break;
      case "dead":
      case "low_volatility":
        target *= 0.5;
        break;
      case "normal":
      default:
        break;
    }

    // Performance & drawdown
    if (currentDrawdown > 0.03) {
      target *= 0.6;
    } else if (recentPerformanceScore < -0.3) {
      target *= 0.75;
    } else if (recentPerformanceScore > 0.4 && opportunityQuality > 0.7) {
      target *= 1.15; // slight increase only when both are good
    }

    // Opportunity quality floor
    if (opportunityQuality < 0.4) {
      target *= 0.7;
    }

    // Clamp strictly inside [min, max]
    return Math.max(min, Math.min(max, Number(target.toFixed(2))));
  }
}
