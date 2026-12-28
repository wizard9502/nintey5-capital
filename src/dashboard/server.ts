import http from "node:http";
import type { PaperTradingLoop } from "../trading/PaperTradingLoop.js";
import type { CapitalLedger } from "../core/CapitalLedger.js";
import type { RiskEngine } from "../core/RiskEngine.js";
import type { LeverageManager } from "../core/LeverageManager.js";

/**
 * Minimal HTTP dashboard + status API.
 * Serves a single-page status view and JSON endpoints.
 */
export function startDashboard(
  port: number,
  loop: PaperTradingLoop,
  ledger: CapitalLedger,
  riskEngine: RiskEngine,
  leverageManager: LeverageManager
): http.Server {
  const server = http.createServer((req, res) => {
    const url = req.url ?? "/";

    // CORS for local development
    res.setHeader("Access-Control-Allow-Origin", "*");

    if (url === "/api/status") {
      const status = loop.getStatus();
      const limits = riskEngine.getLimits();
      const lev = leverageManager.getConfig();

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify(
          {
            ...status,
            riskLimits: limits,
            leverageConfig: lev,
            timestamp: Date.now(),
          },
          null,
          2
        )
      );
      return;
    }

    if (url === "/api/capital") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(ledger.snapshot(), null, 2));
      return;
    }

    // Default: HTML dashboard
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(dashboardHtml());
  });

  server.listen(port, () => {
    console.log(`[Dashboard] http://localhost:${port}`);
  });

  return server;
}

function dashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Nintey5 Capital</title>
  <style>
    :root {
      --bg: #0b0f14;
      --card: #12181f;
      --border: #1e2833;
      --text: #e6edf3;
      --muted: #8b9cb3;
      --green: #3dd68c;
      --red: #f87171;
      --accent: #5b9fd4;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      padding: 2rem;
    }
    h1 { font-size: 1.5rem; font-weight: 600; margin-bottom: 0.25rem; }
    .sub { color: var(--muted); font-size: 0.875rem; margin-bottom: 2rem; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.25rem;
    }
    .card h2 {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      margin-bottom: 0.75rem;
    }
    .value { font-size: 1.75rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .value.green { color: var(--green); }
    .value.red { color: var(--red); }
    .row { display: flex; justify-content: space-between; padding: 0.4rem 0; font-size: 0.9rem; }
    .row span:first-child { color: var(--muted); }
    .status-dot {
      display: inline-block;
      width: 8px; height: 8px;
      border-radius: 50%;
      margin-right: 6px;
    }
    .status-dot.on { background: var(--green); box-shadow: 0 0 8px var(--green); }
    .status-dot.off { background: var(--red); }
    pre {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1rem;
      font-size: 0.8rem;
      overflow-x: auto;
      color: var(--muted);
    }
    .section-title { font-size: 1rem; margin: 1.5rem 0 0.75rem; color: var(--muted); }
  </style>
</head>
<body>
  <h1>Nintey5 Capital</h1>
  <p class="sub">Fee-aware · Selective · Net-profit optimized</p>

  <div class="grid">
    <div class="card">
      <h2>Trading Equity</h2>
      <div class="value" id="tradingEquity">—</div>
    </div>
    <div class="card">
      <h2>Deposited Capital</h2>
      <div class="value" id="deposited">—</div>
    </div>
    <div class="card">
      <h2>Total Equity</h2>
      <div class="value" id="totalEquity">—</div>
    </div>
    <div class="card">
      <h2>Daily PnL</h2>
      <div class="value" id="dailyPnl">—</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>System</h2>
      <div class="row"><span>Status</span><span id="running"><span class="status-dot off"></span>—</span></div>
      <div class="row"><span>Ticks</span><span id="ticks">—</span></div>
      <div class="row"><span>Signals</span><span id="signals">—</span></div>
      <div class="row"><span>Approved</span><span id="approved">—</span></div>
      <div class="row"><span>Rejected</span><span id="rejected">—</span></div>
    </div>
    <div class="card">
      <h2>Risk Limits</h2>
      <div class="row"><span>Risk / trade</span><span id="riskPerTrade">—</span></div>
      <div class="row"><span>Max daily DD</span><span id="maxDailyDd">—</span></div>
      <div class="row"><span>Max weekly DD</span><span id="maxWeeklyDd">—</span></div>
      <div class="row"><span>Max leverage</span><span id="maxLev">—</span></div>
    </div>
    <div class="card">
      <h2>Last Decision</h2>
      <div id="lastDecision" style="font-size:0.85rem;color:var(--muted)">Waiting…</div>
    </div>
  </div>

  <p class="section-title">Raw status</p>
  <pre id="raw">Loading…</pre>

  <script>
    async function refresh() {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();

        const c = data.capital;
        document.getElementById("tradingEquity").textContent = "$" + c.tradingEquity.toFixed(2);
        document.getElementById("deposited").textContent = "$" + c.depositedCapital.toFixed(2);
        document.getElementById("totalEquity").textContent = "$" + c.totalEquity.toFixed(2);

        const daily = c.dailyPnl;
        const dailyEl = document.getElementById("dailyPnl");
        dailyEl.textContent = (daily >= 0 ? "+" : "") + daily.toFixed(4);
        dailyEl.className = "value " + (daily >= 0 ? "green" : "red");

        const running = data.running;
        document.getElementById("running").innerHTML =
          '<span class="status-dot ' + (running ? "on" : "off") + '"></span>' +
          (running ? "Running" : "Stopped");

        document.getElementById("ticks").textContent = data.ticks;
        document.getElementById("signals").textContent = data.signalsGenerated;
        document.getElementById("approved").textContent = data.tradesApproved;
        document.getElementById("rejected").textContent = data.tradesRejected;

        const lim = data.riskLimits;
        document.getElementById("riskPerTrade").textContent =
          (lim.minRiskPerTrade * 100).toFixed(2) + "% – " + (lim.maxRiskPerTrade * 100).toFixed(2) + "%";
        document.getElementById("maxDailyDd").textContent = (lim.maxDailyDrawdown * 100).toFixed(1) + "%";
        document.getElementById("maxWeeklyDd").textContent = (lim.maxWeeklyDrawdown * 100).toFixed(1) + "%";
        document.getElementById("maxLev").textContent = lim.maxLeverage + "x";

        const ld = data.lastDecision;
        if (ld) {
          document.getElementById("lastDecision").innerHTML =
            (ld.approved ? "✅ Approved" : "❌ Rejected") +
            " — " + ld.reason +
            (ld.signal ? "<br>" + ld.signal.side.toUpperCase() + " " + ld.signal.symbol : "");
        }

        document.getElementById("raw").textContent = JSON.stringify(data, null, 2);
      } catch (e) {
        console.error(e);
      }
    }

    refresh();
    setInterval(refresh, 1500);
  </script>
</body>
</html>`;
}
