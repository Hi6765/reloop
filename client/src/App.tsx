import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  ExternalLink,
  Gauge,
  LayoutDashboard,
  LineChart,
  LockKeyhole,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  WalletCards,
  X,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Signal = "BUY SETUP" | "HOLD" | "REVIEW";
type Stock = {
  symbol: string;
  name: string;
  exchange: string;
  price: number;
  change: number;
  changePct: number;
  quantity?: number;
  avgPrice?: number;
  signal: Signal;
  confidence: number;
  reason: string;
  tags: string[];
  monitored?: boolean;
};

const initialPortfolio: Stock[] = [
  { symbol: "RELIANCE", name: "Reliance Industries", exchange: "NSE", price: 2_947.25, change: 38.4, changePct: 1.32, quantity: 18, avgPrice: 2_708.1, signal: "HOLD", confidence: 74, reason: "Trend remains constructive, but momentum is cooling near resistance.", tags: ["Above 50D MA", "Earnings in 12d"] },
  { symbol: "TCS", name: "Tata Consultancy Services", exchange: "NSE", price: 3_861.8, change: -21.6, changePct: -0.56, quantity: 12, avgPrice: 3_522.4, signal: "HOLD", confidence: 68, reason: "Relative strength is stable despite a soft session in IT.", tags: ["Stable RSI", "Dividend watch"] },
  { symbol: "HDFCBANK", name: "HDFC Bank", exchange: "NSE", price: 1_781.45, change: 24.75, changePct: 1.41, quantity: 32, avgPrice: 1_642.9, signal: "BUY SETUP", confidence: 82, reason: "Price reclaimed its 20D average with improving breadth and volume.", tags: ["Breakout watch", "Volume +18%"] },
  { symbol: "INFY", name: "Infosys", exchange: "NSE", price: 1_526.3, change: -8.2, changePct: -0.53, quantity: 20, avgPrice: 1_574.6, signal: "REVIEW", confidence: 63, reason: "The trend is below its 50D average; wait for confirmation before adding.", tags: ["Below 50D MA", "RSI 43"] },
];

const watchlistSeed: Stock[] = [
  { symbol: "BHARTIARTL", name: "Bharti Airtel", exchange: "NSE", price: 1_735.6, change: 26.2, changePct: 1.53, signal: "BUY SETUP", confidence: 78, reason: "Higher highs with healthy accumulation.", tags: ["Relative strength"] },
  { symbol: "ICICIBANK", name: "ICICI Bank", exchange: "NSE", price: 1_287.2, change: 4.1, changePct: 0.32, signal: "HOLD", confidence: 71, reason: "Positive trend, but no fresh entry trigger yet.", tags: ["Range bound"] },
  { symbol: "ZOMATO", name: "Eternal (Zomato)", exchange: "NSE", price: 264.9, change: -3.8, changePct: -1.41, signal: "REVIEW", confidence: 57, reason: "High volatility and fading momentum keep this on watch.", tags: ["High beta"] },
];

const chartData = [
  { day: "Jun 10", value: 100 }, { day: "Jun 14", value: 102.8 }, { day: "Jun 18", value: 101.4 },
  { day: "Jun 22", value: 105.9 }, { day: "Jun 26", value: 107.1 }, { day: "Jun 30", value: 106.3 },
  { day: "Jul 04", value: 110.7 }, { day: "Jul 08", value: 112.1 }, { day: "Jul 12", value: 109.8 },
  { day: "Jul 16", value: 115.6 }, { day: "Jul 20", value: 117.4 }, { day: "Jul 24", value: 119.8 },
  { day: "Jul 28", value: 118.2 }, { day: "Aug 01", value: 122.8 }, { day: "Aug 05", value: 124.1 },
  { day: "Aug 09", value: 126.8 },
];

const allSymbols = [
  ["ADANIENT", "Adani Enterprises"], ["ASIANPAINT", "Asian Paints"], ["AXISBANK", "Axis Bank"],
  ["BHARTIARTL", "Bharti Airtel"], ["COALINDIA", "Coal India"], ["HDFCBANK", "HDFC Bank"],
  ["ICICIBANK", "ICICI Bank"], ["INFY", "Infosys"], ["ITC", "ITC"], ["MARUTI", "Maruti Suzuki"],
  ["RELIANCE", "Reliance Industries"], ["SBIN", "State Bank of India"], ["TCS", "Tata Consultancy Services"],
  ["TITAN", "Titan Company"], ["ZOMATO", "Eternal (Zomato)"],
];

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const compactMoney = (n: number) => `₹${(n / 100000).toFixed(2)}L`;

function SignalPill({ signal }: { signal: Signal }) {
  const cls = signal === "BUY SETUP" ? "signal-buy" : signal === "REVIEW" ? "signal-review" : "signal-hold";
  return <span className={`signal-pill ${cls}`}><span className="signal-dot" />{signal}</span>;
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [portfolio, setPortfolio] = useState<Stock[]>(initialPortfolio);
  const [watchlist, setWatchlist] = useState<Stock[]>(watchlistSeed);
  const [showAdd, setShowAdd] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [search, setSearch] = useState("");
  const [monitoring, setMonitoring] = useState(true);
  const [connected, setConnected] = useState(false);
  const [range, setRange] = useState("3M");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const savedPortfolio = localStorage.getItem("signalnest-portfolio");
    const savedWatchlist = localStorage.getItem("signalnest-watchlist");
    if (savedPortfolio) setPortfolio(JSON.parse(savedPortfolio));
    if (savedWatchlist) setWatchlist(JSON.parse(savedWatchlist));
  }, []);

  useEffect(() => {
    localStorage.setItem("signalnest-portfolio", JSON.stringify(portfolio));
    localStorage.setItem("signalnest-watchlist", JSON.stringify(watchlist));
  }, [portfolio, watchlist]);

  const totalValue = portfolio.reduce((sum, item) => sum + (item.price * (item.quantity || 0)), 0);
  const totalCost = portfolio.reduce((sum, item) => sum + ((item.avgPrice || item.price) * (item.quantity || 0)), 0);
  const pnl = totalValue - totalCost;
  const filteredSearch = allSymbols.filter(([symbol, name]) => `${symbol} ${name}`.toLowerCase().includes(search.toLowerCase())).slice(0, 6);
  const title = activePage === "Dashboard" ? "Good morning, Arjun" : activePage;

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  };

  const addStock = (symbol: string, name: string) => {
    if (watchlist.some((item) => item.symbol === symbol) || portfolio.some((item) => item.symbol === symbol)) {
      showNotice(`${symbol} is already being monitored`);
      setShowAdd(false);
      return;
    }
    const newStock: Stock = { symbol, name, exchange: "NSE", price: 1_000 + symbol.length * 93.2, change: 0, changePct: 0, signal: "HOLD", confidence: 61, reason: "Collecting enough market history to generate a signal.", tags: ["New monitor"], monitored: true };
    setWatchlist((current) => [newStock, ...current]);
    setShowAdd(false);
    setSearch("");
    showNotice(`${symbol} added to your watchlist`);
  };

  const pageContent = activePage === "Watchlist" ? (
    <WatchlistPanel items={watchlist} onAdd={() => setShowAdd(true)} onRemove={(symbol) => setWatchlist((items) => items.filter((item) => item.symbol !== symbol))} />
  ) : activePage === "Portfolio" ? (
    <PortfolioPanel items={portfolio} totalValue={totalValue} pnl={pnl} onAdd={() => setShowAdd(true)} />
  ) : activePage === "Alerts" ? (
    <AlertsPanel />
  ) : activePage === "Settings" ? (
    <SettingsPanel connected={connected} monitoring={monitoring} onConnect={() => setShowConnect(true)} onMonitoring={() => setMonitoring(!monitoring)} />
  ) : (
    <DashboardContent portfolio={portfolio} watchlist={watchlist} totalValue={totalValue} pnl={pnl} range={range} setRange={setRange} onAdd={() => setShowAdd(true)} onView={(page) => setActivePage(page)} />
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "mobile-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><span /></div>
          <div><strong>signalnest</strong><small>market watchtower</small></div>
        </div>
        <div className="workspace-switcher"><div className="avatar">AS</div><div><span>Arjun’s portfolio</span><small>Personal workspace</small></div><ChevronDown size={15} /></div>
        <nav className="primary-nav">
          <div className="nav-label">WORKSPACE</div>
          <NavItem icon={<LayoutDashboard size={18} />} label="Dashboard" active={activePage === "Dashboard"} onClick={() => { setActivePage("Dashboard"); setMenuOpen(false); }} />
          <NavItem icon={<WalletCards size={18} />} label="Portfolio" count={portfolio.length} active={activePage === "Portfolio"} onClick={() => { setActivePage("Portfolio"); setMenuOpen(false); }} />
          <NavItem icon={<Eye size={18} />} label="Watchlist" count={watchlist.length} active={activePage === "Watchlist"} onClick={() => { setActivePage("Watchlist"); setMenuOpen(false); }} />
          <NavItem icon={<Bell size={18} />} label="Alerts" count={3} active={activePage === "Alerts"} onClick={() => { setActivePage("Alerts"); setMenuOpen(false); }} />
          <div className="nav-label nav-label-spaced">TOOLS</div>
          <NavItem icon={<BookOpen size={18} />} label="Signal journal" active={false} onClick={() => showNotice("Signal journal is coming next")} />
          <NavItem icon={<Settings2 size={18} />} label="Settings" active={activePage === "Settings"} onClick={() => { setActivePage("Settings"); setMenuOpen(false); }} />
        </nav>
        <div className="sidebar-bottom">
          <div className="broker-mini" onClick={() => setShowConnect(true)}>
            <div className="broker-icon"><ShieldCheck size={16} /></div>
            <div><small>Broker connection</small><span>{connected ? "Motilal Oswal connected" : "Not connected"}</span></div>
            <ChevronRight size={15} />
          </div>
          <div className="disclaimer-mini"><LockKeyhole size={13} /><span>Read-only monitoring.<br />No trades are placed.</span></div>
        </div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMenuOpen(!menuOpen)}><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{activePage}</strong></div>
          <div className="top-actions">
            <div className="market-status"><span className="status-pulse" />NIFTY 50 <b>24,363.30</b><em>+0.82%</em></div>
            <button className="icon-button" onClick={() => showNotice("All signals are up to date")} aria-label="Refresh signals"><RefreshCw size={17} /></button>
            <button className="icon-button notification-button" onClick={() => setActivePage("Alerts")} aria-label="Open alerts"><Bell size={17} /><i /></button>
            <div className="top-avatar">AS</div>
          </div>
        </header>
        <div className="page-wrap">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" />MARKETS OPEN <span className="muted-dot" /> NSE · 09:15–15:30 IST</div><h1>{title}</h1><p>{activePage === "Dashboard" ? "Here’s what your nest is seeing today." : activePage === "Settings" ? "Tune monitoring and manage your broker connection." : `Keep an eye on the signals that matter to you.`}</p></div>
            <div className="heading-actions"><div className="monitoring-toggle"><span className={`live-dot ${monitoring ? "" : "paused"}`} />{monitoring ? "Monitoring live" : "Monitoring paused"}<button onClick={() => setMonitoring(!monitoring)}>{monitoring ? "Pause" : "Resume"}</button></div><button className="button button-primary" onClick={() => setShowAdd(true)}><Plus size={17} />Add to watchlist</button></div>
          </div>
          {pageContent}
        </div>
      </main>
      {notice && <div className="toast"><Check size={16} />{notice}</div>}
      {showAdd && <AddModal search={search} setSearch={setSearch} results={filteredSearch} onClose={() => { setShowAdd(false); setSearch(""); }} onAdd={addStock} />}
      {showConnect && <ConnectModal connected={connected} onClose={() => setShowConnect(false)} onConnect={() => { setShowConnect(false); showNotice("Motilal Oswal opened in a new tab. SignalNest is not connected."); }} />}
    </div>
  );
}

function NavItem({ icon, label, count, active, onClick }: { icon: React.ReactNode; label: string; count?: number; active: boolean; onClick: () => void }) {
  return <button className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>{icon}<span>{label}</span>{count !== undefined && <b>{count}</b>}</button>;
}

function DashboardContent({ portfolio, watchlist, totalValue, pnl, range, setRange, onAdd, onView }: { portfolio: Stock[]; watchlist: Stock[]; totalValue: number; pnl: number; range: string; setRange: (v: string) => void; onAdd: () => void; onView: (v: string) => void }) {
  return <>
    <div className="stats-grid">
      <StatCard label="Portfolio value" value={compactMoney(totalValue)} meta="+8.42% all time" icon={<WalletCards size={17} />} tone="blue" />
      <StatCard label="Today’s change" value="+₹4,280" meta="+0.74% today" icon={<Activity size={17} />} tone="mint" />
      <StatCard label="Open P&L" value={`+${compactMoney(pnl)}`} meta="+12.18% since first buy" icon={<TrendingUp size={17} />} tone="violet" />
      <StatCard label="Signals to review" value="3" meta="2 buy setups · 1 review" icon={<Zap size={17} />} tone="amber" />
    </div>
    <div className="main-grid">
      <section className="panel performance-panel">
        <div className="panel-heading"><div><div className="section-kicker"><span className="tiny-live" />PORTFOLIO PERFORMANCE</div><div className="panel-value">+12.68% <span>vs. NIFTY +9.21%</span></div></div><div className="range-tabs">{["1W", "1M", "3M", "1Y"].map((item) => <button key={item} className={range === item ? "selected" : ""} onClick={() => setRange(item)}>{item}</button>)}</div></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height={228}><AreaChart data={chartData} margin={{ top: 15, right: 5, left: -20, bottom: 0 }}><defs><linearGradient id="performanceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#55d9b3" stopOpacity={0.3} /><stop offset="100%" stopColor="#55d9b3" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#203345" strokeDasharray="3 3" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#7890a3", fontSize: 10 }} interval={3} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#7890a3", fontSize: 10 }} tickFormatter={(value) => `${value}`} domain={["dataMin - 3", "dataMax + 2"]} /><Tooltip contentStyle={{ background: "#142535", border: "1px solid #2e4a60", borderRadius: 8, color: "#e8f0f5", fontSize: 12 }} labelStyle={{ color: "#91a8b8" }} formatter={(value) => [`${value}%`, "Portfolio"]} /><Area type="monotone" dataKey="value" stroke="#55d9b3" strokeWidth={2.5} fill="url(#performanceFill)" activeDot={{ r: 5, fill: "#55d9b3", stroke: "#0c1a28", strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div>
        <div className="chart-foot"><span><i className="legend-line" />Your portfolio</span><span><i className="legend-line benchmark" />NIFTY 50</span><span className="chart-updated"><Clock3 size={12} />Updated 2 min ago</span></div>
      </section>
      <section className="panel focus-panel">
        <div className="panel-heading simple"><div><div className="section-kicker">TODAY’S FOCUS</div><h2>Signals worth a second look</h2></div><button className="text-button" onClick={() => onView("Alerts")}>View all <ChevronRight size={15} /></button></div>
        <div className="signal-stack"><FocusSignal symbol="HDFCBANK" name="HDFC Bank" signal="BUY SETUP" confidence={82} detail="Momentum turning positive" color="mint" /><FocusSignal symbol="BHARTIARTL" name="Bharti Airtel" signal="BUY SETUP" confidence={78} detail="Accumulation detected" color="blue" /><FocusSignal symbol="INFY" name="Infosys" signal="REVIEW" confidence={63} detail="Below 50D moving average" color="coral" /></div>
        <div className="agent-note"><div className="agent-orb"><Sparkles size={15} /></div><p><strong>Why these signals?</strong> I combine trend, momentum, volume, and your personal watch rules. Signals are context—not commands.</p></div>
      </section>
    </div>
    <div className="section-row-heading"><div><div className="section-kicker">YOUR HOLDINGS</div><h2>Portfolio pulse</h2></div><button className="text-button" onClick={() => onView("Portfolio")}>Open portfolio <ChevronRight size={15} /></button></div>
    <PortfolioTable items={portfolio} />
    <div className="section-row-heading watch-heading"><div><div className="section-kicker">KEEP AN EYE ON</div><h2>Watchlist</h2></div><button className="button button-quiet" onClick={onAdd}><Plus size={15} /> Add stock</button></div>
    <WatchlistStrip items={watchlist} onView={() => onView("Watchlist")} />
    <div className="safety-banner"><ShieldCheck size={17} /><span><strong>Built for informed decisions.</strong> SignalNest is a read-only monitor. It never places trades or asks for your broker password.</span><button onClick={() => onView("Settings")}>Learn about safety <ChevronRight size={14} /></button></div>
  </>;
}

function StatCard({ label, value, meta, icon, tone }: { label: string; value: string; meta: string; icon: React.ReactNode; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className={`stat-meta ${meta.startsWith("+") ? "positive" : ""}`}><TrendingUp size={13} />{meta}</div></div>;
}

function FocusSignal({ symbol, name, signal, confidence, detail, color }: { symbol: string; name: string; signal: Signal; confidence: number; detail: string; color: string }) {
  return <div className="focus-signal"><div className={`stock-avatar ${color}`}>{symbol.slice(0, 2)}</div><div className="signal-main"><div><strong>{symbol}</strong><span>{name}</span></div><small>{detail}</small></div><div className="signal-score"><SignalPill signal={signal} /><span>{confidence}% confidence</span></div></div>;
}

function PortfolioTable({ items }: { items: Stock[] }) {
  return <div className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Stock</th><th>Price</th><th>Today</th><th>Avg. buy</th><th>Position</th><th>Signal</th><th /></tr></thead><tbody>{items.map((item) => <tr key={item.symbol}><td><div className="stock-cell"><div className={`stock-avatar ${item.symbol === "INFY" ? "coral" : item.symbol === "HDFCBANK" ? "blue" : "violet"}`}>{item.symbol.slice(0, 2)}</div><div><strong>{item.symbol}</strong><span>{item.name}</span></div></div></td><td><strong>{money(item.price)}</strong><span className="exchange">{item.exchange}</span></td><td className={item.changePct >= 0 ? "positive" : "negative"}>{item.changePct >= 0 ? "+" : ""}{item.changePct.toFixed(2)}%</td><td>{money(item.avgPrice || item.price)}</td><td><strong>{compactMoney(item.price * (item.quantity || 0))}</strong><span className="exchange">{item.quantity} shares</span></td><td><SignalPill signal={item.signal} /></td><td><button className="row-menu"><ChevronRight size={16} /></button></td></tr>)}</tbody></table></div><div className="table-footer"><span>Showing {items.length} holdings</span><span><span className="sync-dot" />Synced 2 min ago</span></div></div>;
}

function WatchlistStrip({ items, onView }: { items: Stock[]; onView: () => void }) {
  return <div className="watch-grid">{items.slice(0, 3).map((item, index) => <div className="watch-card" key={item.symbol}><div className="watch-card-top"><div className={`stock-avatar ${index === 0 ? "mint" : index === 1 ? "blue" : "coral"}`}>{item.symbol.slice(0, 2)}</div><button className="row-menu"><EyeOff size={15} /></button></div><strong>{item.symbol}</strong><span>{item.name}</span><div className="watch-price"><b>{money(item.price)}</b><em className={item.changePct >= 0 ? "positive" : "negative"}>{item.changePct >= 0 ? "+" : ""}{item.changePct.toFixed(2)}%</em></div><div className="watch-card-bottom"><SignalPill signal={item.signal} /><span>{item.confidence}%</span></div></div>)}<button className="watch-add" onClick={onView}><div><Plus size={19} /></div><strong>Manage watchlist</strong><span>Add stocks, ETFs, and custom rules</span><ChevronRight size={16} /></button></div>;
}

function PortfolioPanel({ items, totalValue, pnl, onAdd }: { items: Stock[]; totalValue: number; pnl: number; onAdd: () => void }) {
  return <><div className="subpage-summary"><div className="summary-intro"><span className="section-kicker">ALL POSITIONS</span><h2>Your portfolio, at a glance</h2><p>Positions are locally saved until you connect an approved read-only broker API.</p></div><div className="summary-metrics"><div><span>Total value</span><strong>{compactMoney(totalValue)}</strong></div><div><span>Open P&amp;L</span><strong className="positive">+{compactMoney(pnl)}</strong></div><div><span>Holdings</span><strong>{items.length}</strong></div></div></div><div className="section-row-heading"><div><div className="section-kicker">POSITIONS</div><h2>Holdings and signals</h2></div><button className="button button-primary" onClick={onAdd}><Plus size={16} />Add position</button></div><PortfolioTable items={items} /></>;
}

function WatchlistPanel({ items, onAdd, onRemove }: { items: Stock[]; onAdd: () => void; onRemove: (symbol: string) => void }) {
  return <><div className="subpage-summary"><div className="summary-intro"><span className="section-kicker">MONITORING {items.length} STOCKS</span><h2>Your watchtower</h2><p>We’ll surface a signal when trend, momentum, and volume line up.</p></div><div className="watchlist-rule"><SlidersHorizontal size={16} /><div><strong>Default rule set</strong><span>Trend + momentum · Medium risk</span></div><ChevronRight size={16} /></div></div><div className="watch-list-grid">{items.map((item) => <div className="watch-list-row" key={item.symbol}><div className={`stock-avatar ${item.signal === "BUY SETUP" ? "mint" : item.signal === "REVIEW" ? "coral" : "blue"}`}>{item.symbol.slice(0, 2)}</div><div className="watch-list-name"><strong>{item.symbol}</strong><span>{item.name} · {item.exchange}</span></div><div className="watch-list-price"><strong>{money(item.price)}</strong><span className={item.changePct >= 0 ? "positive" : "negative"}>{item.changePct >= 0 ? "+" : ""}{item.changePct.toFixed(2)}%</span></div><div className="watch-list-reason"><SignalPill signal={item.signal} /><span>{item.reason}</span></div><button className="icon-button small" onClick={() => onRemove(item.symbol)} aria-label={`Remove ${item.symbol}`}><X size={15} /></button></div>)}<button className="add-row" onClick={onAdd}><Plus size={17} />Add another stock to monitor</button></div></>;
}

function AlertsPanel() {
  return <><div className="alert-intro"><div><span className="section-kicker">ALERT CENTER</span><h2>Signals, not noise</h2><p>Three updates need your attention. Nothing here can place a trade for you.</p></div><button className="button button-quiet"><Check size={15} />Mark all read</button></div><div className="alerts-list"><AlertRow type="buy" time="12 min ago" symbol="HDFCBANK" title="Momentum moved into a buy setup" detail="Price crossed above the 20D moving average with volume 18% above its 20-day average." /><AlertRow type="buy" time="34 min ago" symbol="BHARTIARTL" title="Accumulation detected" detail="Relative strength is improving against NIFTY 50. Confidence: 78%." /><AlertRow type="review" time="1 hr ago" symbol="INFY" title="Trend needs review" detail="Price remains below its 50D moving average. This is a watch signal, not a sell instruction." /></div></>;
}

function AlertRow({ type, time, symbol, title, detail }: { type: "buy" | "review"; time: string; symbol: string; title: string; detail: string }) {
  return <div className="alert-row"><div className={`alert-icon ${type}`}><Bell size={17} /></div><div className="alert-copy"><div><strong>{title}</strong><span>{time}</span></div><p><b>{symbol}</b> · {detail}</p></div><ChevronRight size={17} className="alert-chevron" /></div>;
}

function SettingsPanel({ connected, monitoring, onConnect, onMonitoring }: { connected: boolean; monitoring: boolean; onConnect: () => void; onMonitoring: () => void }) {
  return <div className="settings-layout"><div className="settings-main"><div className="settings-section"><div className="section-kicker">DATA &amp; CONNECTIONS</div><h2>Keep your data in your hands</h2><p className="settings-copy">SignalNest is designed for read-only market monitoring. Connect only through an approved broker API flow; never paste passwords, PINs, or OTPs here.</p><button className={`connection-card ${connected ? "is-connected" : ""}`} onClick={onConnect}><div className="connection-logo">MO</div><div><strong>Motilal Oswal</strong><span>{connected ? "Connection request saved · API authorization pending" : "Connect a read-only API account"}</span></div><div className={`connection-status ${connected ? "connected" : ""}`}><span />{connected ? "Pending" : "Not connected"}</div><ChevronRight size={17} /></button></div><div className="settings-section"><div className="section-kicker">MONITORING PREFERENCES</div><h2>How SignalNest watches</h2><PreferenceRow icon={<Activity size={17} />} title="Live monitoring" detail="Check supported market data while the market is open." enabled={monitoring} onClick={onMonitoring} /><PreferenceRow icon={<Bell size={17} />} title="Signal notifications" detail="Notify me when a watchlist rule changes state." enabled={true} onClick={() => undefined} /><PreferenceRow icon={<Gauge size={17} />} title="Risk context" detail="Show volatility and downside context beside every signal." enabled={true} onClick={() => undefined} /></div></div><div className="settings-aside"><div className="privacy-card"><LockKeyhole size={19} /><h3>Your privacy boundary</h3><p>We don’t need your broker password. A future connection must use an official token or OAuth-style authorization with read-only permissions.</p><a href="https://www.motilaloswal.com" target="_blank" rel="noreferrer">Visit Motilal Oswal <ChevronRight size={14} /></a></div><div className="disclaimer-card"><CircleHelp size={17} /><strong>Important</strong><p>Signals are informational and may be wrong or delayed. Review independent research and consult a licensed advisor before making investment decisions.</p></div></div></div>;
}

function PreferenceRow({ icon, title, detail, enabled, onClick }: { icon: React.ReactNode; title: string; detail: string; enabled: boolean; onClick: () => void }) {
  return <div className="preference-row"><div className="preference-icon">{icon}</div><div><strong>{title}</strong><span>{detail}</span></div><button className={`switch ${enabled ? "on" : ""}`} onClick={onClick}><i /></button></div>;
}

function AddModal({ search, setSearch, results, onClose, onAdd }: { search: string; setSearch: (v: string) => void; results: string[][]; onClose: () => void; onAdd: (symbol: string, name: string) => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><div className="modal-header"><div><span className="section-kicker">NEW MONITOR</span><h2>Add a stock</h2><p>We’ll watch it for your next signal.</p></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div><div className="search-box"><Search size={17} /><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search NSE stocks..." /></div><div className="search-results">{results.map(([symbol, name]) => <button key={symbol} onClick={() => onAdd(symbol, name)}><div className="stock-avatar blue">{symbol.slice(0, 2)}</div><div><strong>{symbol}</strong><span>{name}</span></div><Plus size={16} /></button>)}{results.length === 0 && <div className="empty-search">No matching stock found. Try a listed NSE symbol.</div>}</div><div className="modal-footnote"><ShieldCheck size={14} />Monitoring only · No trade will be placed</div></div></div>;
}

function ConnectModal({ connected, onClose, onConnect }: { connected: boolean; onClose: () => void; onConnect: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal connect-modal" onMouseDown={(event) => event.stopPropagation()}><button className="icon-button modal-close" onClick={onClose}><X size={18} /></button><div className="connect-illustration"><div className="connection-logo">MO</div><div className="connect-line"><span /><span /><span /></div><div className="signal-logo"><span /></div></div><span className="section-kicker">BROKER CONNECTION</span><h2>Open Motilal Oswal</h2><p className="connect-lead">Log in on the official Motilal Oswal website. SignalNest will not see or store your brokerage credentials.</p><div className="connect-steps"><div><b>1</b><span>Open the official Motilal Oswal login in a new tab</span></div><div><b>2</b><span>Use your normal password, PIN, and OTP only there</span></div><div><b>3</b><span>Return here when you are ready to connect an approved read-only API</span></div></div><div className="connect-warning"><LockKeyhole size={15} /><span>Never enter your Motilal Oswal password, PIN, or OTP in SignalNest.</span></div><a className="button button-primary full-button official-login-link" href="https://www.motilaloswal.com" target="_blank" rel="noreferrer" onClick={onConnect}>Open official Motilal Oswal site <ExternalLink size={16} /></a><button className="modal-link" onClick={onClose}>I’ll do this later</button></div></div>;
}

export default App;