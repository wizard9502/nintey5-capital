import "dotenv/config";
import { RiskEngine } from "./core/RiskEngine.js";
import { LeverageManager } from "./core/LeverageManager.js";
import { CapitalLedger } from "./core/CapitalLedger.js";
import { EdgeCalculator } from "./core/EdgeCalculator.js";
import { MarketScanner } from "./scanner/MarketScanner.js";
import { ExecutionIntelligence } from "./execution/ExecutionIntelligence.js";
import { StrategyTournament } from "./tournament/StrategyTournament.js";
import { ClaudeReviewCycle } from "./review/ClaudeReviewCycle.js";
import { MeanReversionScalper } from "./engines/scalping/MeanReversionScalper.js";
import { IntradayEngine } from "./engines/intraday/IntradayEngine.js";
import { PaperMarketData } from "./market/PaperMarketData.js";
import { PaperBroker } from "./market/PaperBroker.js";
import { PaperTradingLoop } from "./trading/PaperTradingLoop.js";
import { startDashboard } from "./dashboard/server.js";

/**
 * Nintey5 Capital — Bootstrap
 *
 * Starts paper market data, risk-gated trading loop, and dashboard.
 */

async function main() {
  console.log("══════════════════════════════════════════");
  console.log("  Nintey5 Capital");
  console.log("  Fee-aware · Selective · Net-profit first");
  console.log("══════════════════════════════════════════\n");

  // --- Capital (two ledgers) ---
  const ledger = new CapitalLedger(100, 0); // $100 trading equity, $0 deposits

  // --- Risk & Edge ---
  const edgeCalculator = new EdgeCalculator(5, 2); // 5 bps taker, 2 bps maker

  const riskEngine = new RiskEngine(
    {
      minRiskPerTrade: 0.0025,
      maxRiskPerTrade: 0.005,
      maxDailyDrawdown: 0.03,
      maxWeeklyDrawdown: 0.07,
      maxLeverage: 5,
    },
    edgeCalculator,
    () => ledger.snapshot()
  );

  const leverageManager = new LeverageManager({
    maxLeverage: 5,
    minLeverage: 1,
  });

  // --- Market layer ---
  const symbols = ["BTCUSDT", "ETHUSDT"];
  const marketData = new PaperMarketData(symbols);
  const broker = new PaperBroker(100, (sym) => marketData.getSnapshot(sym));

  // --- Intelligence ---
  const scanner = new MarketScanner();
  const executionIntel = new ExecutionIntelligence(edgeCalculator);

  // --- Strategies ---
  const scalper = new MeanReversionScalper();
  const intraday = new IntradayEngine();

  const tournament = new StrategyTournament();
  tournament.register(scalper);
  tournament.register(intraday);

  // --- Claude review (analysis only) ---
  const reviewCycle = new ClaudeReviewCycle();

  // --- Paper trading loop ---
  const loop = new PaperTradingLoop(
    marketData,
    broker,
    [scalper], // start with scalper only
    riskEngine,
    leverageManager,
    ledger,
    scanner,
    executionIntel,
    symbols
  );

  // --- Dashboard ---
  const port = Number(process.env.PORT) || 3847;
  startDashboard(port, loop, ledger, riskEngine, leverageManager);

  // --- Start ---
  loop.start();

  const capital = ledger.snapshot();
  console.log("Capital");
  console.log(`  Trading equity : $${capital.tradingEquity.toFixed(2)}`);
  console.log(`  Deposited      : $${capital.depositedCapital.toFixed(2)}`);
  console.log("");
  console.log("Risk");
  console.log(`  Per trade      : 0.25% – 0.50%");
  console.log(`  Max leverage   : 5x (auto-adjusted inside range)");
  console.log("");
  console.log("Engines");
  console.log(`  • ${scalper.name}`);
  console.log(`  • ${intraday.name} (registered, not yet active in loop)");
  console.log("");
  console.log("Claude has zero execution or risk-override authority.");
  console.log(`Dashboard → http://localhost:${port}\n");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
