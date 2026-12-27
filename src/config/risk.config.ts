import type { RiskLimits } from "../core/types.js";

/**
 * Default risk configuration.
 * These values can be overridden at runtime through controlled channels,
 * never by Claude.
 */
export const defaultRiskLimits: RiskLimits = {
  minRiskPerTrade: 0.0025,  // 0.25%
  maxRiskPerTrade: 0.005,   // 0.5%
  maxDailyDrawdown: 0.03,   // 3%
  maxWeeklyDrawdown: 0.07,  // 7%
  maxLeverage: 5,
  minLeverage: 1,
};
