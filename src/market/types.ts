import type { MarketSnapshot } from "../core/types.js";

export interface OrderRequest {
  symbol: string;
  side: "buy" | "sell";
  type: "limit" | "market";
  quantity: number;
  price?: number;          // required for limit
  reduceOnly?: boolean;
}

export interface OrderResult {
  orderId: string;
  status: "filled" | "partial" | "rejected" | "open";
  filledQuantity: number;
  averagePrice: number;
  fee: number;
  timestamp: number;
}

export interface Position {
  symbol: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  unrealizedPnl: number;
}

/**
 * Abstraction over any exchange or paper broker.
 */
export interface MarketDataProvider {
  subscribe(symbols: string[], onUpdate: (snap: MarketSnapshot) => void): void;
  getSnapshot(symbol: string): MarketSnapshot | null;
  disconnect(): void;
}

export interface Broker {
  placeOrder(order: OrderRequest): Promise<OrderResult>;
  getPositions(): Position[];
  getBalance(): number;
}
