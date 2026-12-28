import type { MarketSnapshot } from "../core/types.js";
import type { MarketDataProvider } from "./types.js";

/**
 * Simulated market data for paper trading.
 * Generates realistic bid/ask with varying spreads and mild random walk.
 */
export class PaperMarketData implements MarketDataProvider {
  private prices = new Map<string, number>();
  private timers = new Map<string, NodeJS.Timeout>();
  private callbacks: Array<(snap: MarketSnapshot) => void> = [];

  constructor(private symbols: string[] = ["BTCUSDT", "ETHUSDT"]) {
    // Seed prices
    this.prices.set("BTCUSDT", 95_000);
    this.prices.set("ETHUSDT", 3_400);
  }

  subscribe(symbols: string[], onUpdate: (snap: MarketSnapshot) => void): void {
    this.callbacks.push(onUpdate);

    for (const symbol of symbols) {
      if (this.timers.has(symbol)) continue;

      const tick = () => {
        const snap = this.generateTick(symbol);
        for (const cb of this.callbacks) cb(snap);
      };

      // ~2–4 updates per second
      const id = setInterval(tick, 300 + Math.random() * 400);
      this.timers.set(symbol, id);
      tick(); // immediate first tick
    }
  }

  getSnapshot(symbol: string): MarketSnapshot | null {
    const mid = this.prices.get(symbol);
    if (!mid) return null;
    return this.buildSnapshot(symbol, mid);
  }

  disconnect(): void {
    for (const id of this.timers.values()) clearInterval(id);
    this.timers.clear();
    this.callbacks = [];
  }

  private generateTick(symbol: string): MarketSnapshot {
    let mid = this.prices.get(symbol) ?? 100;

    // Mild random walk + occasional larger moves
    const shock = Math.random() < 0.03 ? (Math.random() - 0.5) * 0.004 : 0;
    const noise = (Math.random() - 0.5) * 0.0008;
    mid = mid * (1 + noise + shock);

    this.prices.set(symbol, mid);
    return this.buildSnapshot(symbol, mid);
  }

  private buildSnapshot(symbol: string, mid: number): MarketSnapshot {
    // Spread varies: tight most of the time, occasionally widens
    const baseSpreadBps = symbol.startsWith("BTC") ? 1.5 : 2.5;
    const widen = Math.random() < 0.08 ? 8 + Math.random() * 15 : 0;
    const spreadBps = baseSpreadBps + widen;
    const half = (mid * spreadBps) / 10_000 / 2;

    return {
      symbol,
      bid: mid - half,
      ask: mid + half,
      mid,
      spread: half * 2,
      spreadBps,
      timestamp: Date.now(),
    };
  }
}
