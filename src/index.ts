import "dotenv/config";
import { RiskEngine } from "./core/RiskEngine.js";
import { LeverageManager } from "./core/LeverageManager.js";
import { CapitalLedger } from "./core/CapitalLedger.js";
import { EdgeCalculator } from "./core/EdgeCalculator.js";
import { MarketScanner } from "./scanner/MarketScanner.js";
import { ExecutionIntelligence } from "./execution/ExecutionIntelligence.js";
import { StrategyTournament } from "./tournament/StrategyTournament.js";
import { ClaudeReviewCycle } from "./review/ClaudeReviewCycle.js";
import { ScalpingEngine } from "./engines/scalping/ScalpingEngine.js";
import { IntradayEngine } from "./engines/intraday/IntradayEngine.js";

/**
 * Nintey5 Capital — System Bootstrap
 *
 * This file wires the core components together.
 * No live trading happens here yet — it establishes the architecture.
 */

async function main() {
  console.log("Nintey5 Capital — initializing...\n");

  // --- Capital ---
  const ledger = new CapitalLedger(100, 0); // start with $100 trading equity, $0 deposits

  // --- Risk & Edge ---
  const edgeCalculator = new EdgeCalculator(5, 2); // 5 bps taker, 2 bps maker

  const riskEngine = new RiskEngine(
    {
      minRiskPerTrade: 0.0025,   // 0.25%
      maxRiskPerTrade: 0.005,    // 0.5%
      maxDailyDrawdown: 0.03,    // 3%
      maxWeeklyDrawdown: 0.07,   // 7%
      maxLeverage: 5,
    },
    edgeCalculator,
    () => ledger.snapshot()
  );

  // --- Leverage ---
  const leverageManager = new LeverageManager({
    maxLeverage: 5,
    minLeverage: 1,
  });

  // --- Market intelligence ---
  const scanner = new MarketScanner();
  const executionIntel = new ExecutionIntelligence(edgeCalculator);

  // --- Strategies ---
  const scalper = new ScalpingEngine();
  const intraday = new IntradayEngine();

  const tournament = new StrategyTournament();
  tournament.register(scalper);
  tournament.register(intraday);

  // --- Claude review (analysis only) ---
  const reviewCycle = new ClaudeReviewCycle();

  // --- Status ---
  const capital = ledger.snapshot();
  console.log("Capital Ledger");
  console.log(`  Trading equity : $${capital.tradingEquity.toFixed(2)}`);
  console.log(`  Deposited      : $${capital.depositedCapital.toFixed(2)}`);
  console.log(`  Total          : $${capital.totalEquity.toFixed(2)}`);
  console.log("");

  console.log("Risk Limits");
  const limits = riskEngine.getLimits();
  console.log(`  Risk per trade : ${(limits.minRiskPerTrade * 100).toFixed(2)}% – ${(limits.maxRiskPerTrade * 100).toFixed(2)}%`);
  console.log(`  Max daily DD   : ${(limits.maxDailyDrawdown * 100).toFixed(1)}%`);
  console.log(`  Max weekly DD  : ${(limits.maxWeeklyDrawdown * 100).toFixed(1)}%`);
  console.log(`  Max leverage   : ${limits.maxLeverage}x`);
  console.log("");

  console.log("Leverage Manager");
  const levCfg = leverageManager.getConfig();
  console.log(`  Allowed range  : ${levCfg.minLeverage ?? 1}x – ${levCfg.maxLeverage}x`);
  console.log("");

  console.log("Engines registered");
  console.log(`  • ${scalper.name} (${scalper.type})`);
  console.log(`  • ${intraday.name} (${intraday.type})`);
  console.log("");

  console.log("System ready. Hard rules active. Claude has no execution authority.");
  console.log("Waiting for market data / strategy development...\n");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
