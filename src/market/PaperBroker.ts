import type { OrderRequest, OrderResult, Position, Broker } from "./types.js";
import type { MarketSnapshot } from "../core/types.js";

/**
 * Simple paper broker.
 * - Market orders fill at current ask (buy) / bid (sell) + small slippage
 * - Limit (maker) orders fill if price is touchable, otherwise stay open (simplified: we only support immediate logic for now)
 * - Tracks fees and positions
 */
export class PaperBroker implements Broker {
  private balance: number;
  private positions = new Map<string, Position>();
  private orderCounter = 0;
  private getSnapshot: (symbol: string) => MarketSnapshot | null;

  // Fee schedule in bps
  private makerFeeBps = 2;
  private takerFeeBps = 5;

  constructor(initialBalance: number, getSnapshot: (symbol: string) => MarketSnapshot | null) {
    this.balance = initialBalance;
    this.getSnapshot = getSnapshot;
  }

  async placeOrder(order: OrderRequest): Promise<OrderResult> {
    const snap = this.getSnapshot(order.symbol);
    if (!snap) {
      return this.reject("No market data");
    }

    const isBuy = order.side === "buy";
    const isMaker = order.type === "limit";

    let fillPrice: number;
    if (isMaker && order.price !== undefined) {
      // Very simplified: assume maker fills at the limit price if it is on the correct side of mid
      if (isBuy && order.price >= snap.bid) {
        fillPrice = order.price;
      } else if (!isBuy && order.price <= snap.ask) {
        fillPrice = order.price;
      } else {
        // Would rest on book — for paper loop we treat as not filled for now
        return {
          orderId: this.nextId(),
          status: "open",
          filledQuantity: 0,
          averagePrice: 0,
          fee: 0,
          timestamp: Date.now(),
        };
      }
    } else {
      // Taker / market
      const slipBps = 1 + Math.random() * 2;
      const slip = (snap.mid * slipBps) / 10_000;
      fillPrice = isBuy ? snap.ask + slip : snap.bid - slip;
    }

    const feeBps = isMaker ? this.makerFeeBps : this.takerFeeBps;
    const notional = fillPrice * order.quantity;
    const fee = (notional * feeBps) / 10_000;

    // Update position
    this.applyFill(order.symbol, isBuy ? "long" : "short", order.quantity, fillPrice);

    // Balance is simplified (we track equity via CapitalLedger primarily)
    this.balance -= fee;

    return {
      orderId: this.nextId(),
      status: "filled",
      filledQuantity: order.quantity,
      averagePrice: fillPrice,
      fee,
      timestamp: Date.now(),
    };
  }

  getPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  getBalance(): number {
    return this.balance;
  }

  private applyFill(symbol: string, side: "long" | "short", qty: number, price: number): void {
    const existing = this.positions.get(symbol);

    if (!existing) {
      this.positions.set(symbol, {
        symbol,
        side,
        quantity: qty,
        entryPrice: price,
        unrealizedPnl: 0,
      });
      return;
    }

    // Same direction → average in
    if (existing.side === side) {
      const totalQty = existing.quantity + qty;
      existing.entryPrice =
        (existing.entryPrice * existing.quantity + price * qty) / totalQty;
      existing.quantity = totalQty;
    } else {
      // Opposite → reduce or flip
      if (qty < existing.quantity) {
        existing.quantity -= qty;
      } else if (qty === existing.quantity) {
        this.positions.delete(symbol);
      } else {
        const remaining = qty - existing.quantity;
        this.positions.set(symbol, {
          symbol,
          side,
          quantity: remaining,
          entryPrice: price,
          unrealizedPnl: 0,
        });
      }
    }
  }

  private nextId(): string {
    this.orderCounter += 1;
    return `paper-${this.orderCounter}`;
  }

  private reject(reason: string): OrderResult {
    return {
      orderId: this.nextId(),
      status: "rejected",
      filledQuantity: 0,
      averagePrice: 0,
      fee: 0,
      timestamp: Date.now(),
    };
  }
}
