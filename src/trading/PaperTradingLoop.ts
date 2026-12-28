import type { MarketSnapshot, TradeDecision } from "../core/types.js";
import type { Strategy } from "../engines/Strategy.js";
import { RiskEngine } from "../core/RiskEngine.js";
import { LeverageManager } from "../core/LeverageManager.js";
import { CapitalLedger } from "../core/CapitalLedger.js";
import { MarketScanner } from "../scanner/MarketScanner.js";
import { ExecutionIntelligence } from "../execution/ExecutionIntelligence.js";
import type { Broker, MarketDataProvider } from "../market/types.js";

export interface LoopStatus {
  running: boolean;
  ticks: number;
  signalsGenerated: number;
  tradesApproved: number;
  tradesRejected: number;
  lastDecision?: TradeDecision;
  capital: ReturnType<CapitalLedger["snapshot"]>;
}

/**
 * Orchestrates the full paper-trading cycle:
 * Market data → Scanner → Strategies → RiskEngine → ExecutionIntelligence → Broker
 */
export class PaperTradingLoop {
  private running = false;
  private ticks = 0;
  private signalsGenerated = 0;
  private tradesApproved = 0;
  private tradesRejected = 0;
  private lastDecision?: TradeDecision;
  private openPaperPositions = new Map<string, { side: "long" | "short"; qty: number; entry: number; stop: number }>();

  constructor(
    private marketData: MarketDataProvider,
    private broker: Broker,
    private strategies: Strategy[],
    private riskEngine: RiskEngine,
    private leverageManager: LeverageManager,
    private ledger: CapitalLedger,
    private scanner: MarketScanner,
    private executionIntel: ExecutionIntelligence,
    private symbols: string[] = ["BTCUSDT", "ETHUSDT"]
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;

    this.marketData.subscribe(this.symbols, (snap) => this.onTick(snap));
    console.log("[PaperLoop] started");
  }

  stop(): void {
    this.running = false;
    this.marketData.disconnect();
    console.log("[PaperLoop] stopped");
  }

  getStatus(): LoopStatus {
    return {
      running: this.running,
      ticks: this.ticks,
      signalsGenerated: this.signalsGenerated,
      tradesApproved: this.tradesApproved,
      tradesRejected: this.tradesRejected,
      lastDecision: this.lastDecision,
      capital: this.ledger.snapshot(),
    };
  }

  private onTick(snapshot: MarketSnapshot): void {
    if (!this.running) return;
    this.ticks += 1;

    this.scanner.update(snapshot);
    const regime = this.scanner.getRegime(snapshot.symbol);

    // Manage open positions (simple stop / take-profit)
    this.manageOpenPositions(snapshot);

    for (const strategy of this.strategies) {
      const signal = strategy.onMarketUpdate(snapshot, regime);
      if (!signal) continue;

      this.signalsGenerated += 1;

      // Estimate slippage (simple)
      const expectedSlippageBps = snapshot.spreadBps * 0.3;

      const decision = this.riskEngine.evaluate(
        signal,
        snapshot.spreadBps,
        expectedSlippageBps
      );

      this.lastDecision = decision;

      if (!decision.approved || !decision.positionSize) {
        this.tradesRejected += 1;
        continue;
      }

      this.tradesApproved += 1;

      const execType = this.executionIntel.decide(decision, snapshot);
      const leverage = this.leverageManager.getCurrentLeverage({
        regime,
        recentPerformanceScore: 0, // placeholder
        opportunityQuality: decision.edge?.hasEdge ? 0.7 : 0.3,
        currentDrawdown: this.currentDrawdown(),
      });

      // Size in base currency (simplified)
      const qty = decision.positionSize;

      this.broker
        .placeOrder({
          symbol: signal.symbol,
          side: signal.side === "long" ? "buy" : "sell",
          type: execType === "maker" ? "limit" : "market",
          quantity: qty,
          price: execType === "maker" ? (signal.side === "long" ? snapshot.bid : snapshot.ask) : undefined,
        })
        .then((result) => {
          if (result.status === "filled") {
            this.openPaperPositions.set(signal.symbol, {
              side: signal.side,
              qty: result.filledQuantity,
              entry: result.averagePrice,
              stop: signal.side === "long"
                ? result.averagePrice - signal.stopDistance
                : result.averagePrice + signal.stopDistance,
            });
            console.log(
              `[Fill] ${signal.side.toUpperCase()} ${signal.symbol} @ ${result.averagePrice.toFixed(2)} | fee ${result.fee.toFixed(4)} | ${execType}`
            );
          }
        })
        .catch(console.error);
    }
  }

  private manageOpenPositions(snapshot: MarketSnapshot): void {
    const pos = this.openPaperPositions.get(snapshot.symbol);
    if (!pos) return;

    const hitStop =
      (pos.side === "long" && snapshot.mid <= pos.stop) ||
      (pos.side === "short" && snapshot.mid >= pos.stop);

    // Simple take-profit at ~0.7× the original stop distance
    const tpDistance = Math.abs(pos.entry - pos.stop) * 0.7;
    const hitTp =
      (pos.side === "long" && snapshot.mid >= pos.entry + tpDistance) ||
      (pos.side === "short" && snapshot.mid <= pos.entry - tpDistance);

    if (hitStop || hitTp) {
      const exitSide = pos.side === "long" ? "sell" : "buy";
      this.broker
        .placeOrder({
          symbol: snapshot.symbol,
          side: exitSide,
          type: "market",
          quantity: pos.qty,
        })
        .then((result) => {
          if (result.status === "filled") {
            const direction = pos.side === "long" ? 1 : -1;
            const gross = (result.averagePrice - pos.entry) * pos.qty * direction;
            const net = gross - result.fee;
            this.ledger.recordTradePnl(net);
            this.riskEngine.recordTradeResult(net > 0);
            this.openPaperPositions.delete(snapshot.symbol);
            console.log(
              `[Close] ${pos.side} ${snapshot.symbol} net PnL ${net.toFixed(4)} (${hitStop ? "stop" : "tp"})`
            );
          }
        })
        .catch(console.error);
    }
  }

  private currentDrawdown(): number {
    const snap = this.ledger.snapshot();
    if (snap.peakTradingEquity <= 0) return 0;
    return (snap.peakTradingEquity - snap.tradingEquity) / snap.peakTradingEquity;
  }
}
