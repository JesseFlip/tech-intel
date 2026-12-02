import { useState, useEffect, lazy, Suspense } from 'react';
import Tooltip from './components/Tooltip';
import DataFreshnessIndicator from './components/DataFreshnessIndicator';
import useMacroData from './hooks/useMacroData';
import { buildTickerHeadlines, isNum } from './utils/numberGuard';

const ArchiveViewer = lazy(() => import('./components/ArchiveViewer'));

// --- INLINE CSS FOR TICKER ANIMATION ---
const styles = `
  @keyframes ticker {
    0% { transform: translate3d(0, 0, 0); }
    100% { transform: translate3d(-50%, 0, 0); }
  }
  .animate-ticker {
    animation: ticker 30s linear infinite;
  }
  .animate-ticker:hover {
    animation-play-state: paused;
  }
`;

// Only treat http(s) links as real sources. Placeholder values like "#" or a
// missing url must NOT render as a link — otherwise the browser opens the
// dashboard itself in a new tab instead of the article.
const isSourceUrl = (url) => typeof url === 'string' && /^https?:\/\//i.test(url.trim());

// Renders the "read the source" affordance only when a genuine source URL
// exists; otherwise shows a muted, non-clickable note.
function SourceLink({ url, text, className = 'text-indigo-400 hover:text-indigo-300' }) {
  if (!isSourceUrl(url)) {
    return <span className="inline-block text-xs font-semibold text-slate-600 mt-1">Source pending</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-block text-xs font-semibold transition mt-1 ${className}`}
    >
      {text || 'Read the source →'}
    </a>
  );
}


// One market tile. Shows the value with its observation date, or "--" if the
// pipeline has no real number. Never substitutes a placeholder figure.
function MarketTile({ label, value, change, date, digits = 2, suffix = '', tone }) {
  const has = isNum(value);
  const color = has && tone ? tone(value) : 'text-white';
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 w-full hover:border-indigo-500/50 transition">
      <div className="text-xs text-slate-400 font-semibold mb-1">{label}</div>
      <div className={`text-3xl font-mono ${color}`}>
        {has ? `${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${suffix}` : '--'}
      </div>
      <div className="text-[10px] text-slate-500 mt-1 flex gap-2">
        {isNum(change) && (
          <span className={change >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
            {change >= 0 ? '+' : ''}{change.toFixed(2)}%
          </span>
        )}
        <span>{date ? `Close · ${date}` : 'No data'}</span>
      </div>
    </div>
  );
}

function FeedStatus({ status, count }) {
  if (status === 'loading') return <p className="text-xs text-slate-500">Loading…</p>;
  if (status === 'error') return <p className="text-xs text-rose-400">Couldn't load this feed. Try again later.</p>;
  if (count === 0) return <p className="text-xs text-slate-500">No new items today.</p>;
  return null;
}

export default function App({ onOpenIdeaLab }) {
  const [tooltipsEnabled, setTooltipsEnabled] = useState(true);
  const [showCyberArchive, setShowCyberArchive] = useState(false);
  const [showAiArchive, setShowAiArchive] = useState(false);

  // Real macro-economic data from FRED API
  const { macroData, loading: macroLoading, lastUpdated: macroLastUpdated } = useMacroData();

  // Market closes come from the pipeline (FRED daily closes in macro-data.json).
  // Each value carries its own observation date; a missing value renders as "--".
  const markets = macroData?.markets ?? {};

  // Ticker headlines are built from REAL fetched market/macro numbers only —
  // never fabricated statistics. See utils/numberGuard.buildTickerHeadlines.
  const headlines = buildTickerHeadlines({ macroData });

  // News feeds start empty: never render placeholder headlines as if they were news.
  const [cyberIntel, setCyberIntel] = useState([]);
  const [aiIntel, setAiIntel] = useState([]);
  const [feedStatus, setFeedStatus] = useState({ cyber: 'loading', ai: 'loading' });

  // Load the pipeline-written feeds.
  useEffect(() => {
    const base = import.meta.env.BASE_URL;
    const load = (key, file, setItems) =>
      fetch(`${base}${file}`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (!Array.isArray(data)) throw new Error('Unexpected feed format');
          setItems(data);
          setFeedStatus((s) => ({ ...s, [key]: 'ready' }));
        })
        .catch((err) => {
          console.error(`Error loading ${file}:`, err);
          setFeedStatus((s) => ({ ...s, [key]: 'error' }));
        });

    load('cyber', 'cyber-intel.json', setCyberIntel);
    load('ai', 'ai-intel.json', setAiIntel);
  }, []);

  return (
    <div className="flex-grow bg-slate-950 text-slate-100 font-sans antialiased selection:bg-indigo-500 selection:text-white flex flex-col">
      <style>{styles}</style>
      
      {/* SCROLLING TICKER */}
      <div className="bg-indigo-950 border-b border-indigo-900 overflow-hidden flex items-center h-8">
        <div className="bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 h-full flex items-center z-10 whitespace-nowrap uppercase tracking-widest shadow-[4px_0_10px_rgba(0,0,0,0.5)]">
          MARKET &amp; MACRO
        </div>
        <div className="overflow-hidden w-full relative">
          <div className="whitespace-nowrap animate-ticker flex text-[11px] text-indigo-200 font-mono tracking-wide">
            {[...headlines, ...headlines].map((headline, i) => (
              <span key={i} className="mx-8 flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></span>
                {headline}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN HEADER */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-14 z-30 px-4 py-3">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                MACRO INTEL RECAP
              </h1>
              {macroLastUpdated && (
                <DataFreshnessIndicator lastUpdated={macroLastUpdated} label="Market & macro data" />
              )}
            </div>
            <p className="text-xs text-slate-400">Tracking the variables that price the market.</p>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Cross-link: turn a spotted signal into an evaluated idea */}
            {onOpenIdeaLab && (
              <button
                onClick={onOpenIdeaLab}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 px-3 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20 transition-colors"
                title="Pressure-test a business idea sparked by this intel"
              >
                💡 Spotted an opportunity? Idea Lab →
              </button>
            )}

          {/* Tooltip Toggle */}
          <div className="flex items-center gap-3 bg-slate-950 p-2 rounded-lg border border-slate-800">
            <span className="text-xs font-semibold text-slate-400">Expert Mode (Hide Intel Tooltips)</span>
            <button 
              onClick={() => setTooltipsEnabled(!tooltipsEnabled)}
              className={`w-10 h-5 rounded-full relative transition-colors ${!tooltipsEnabled ? 'bg-indigo-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${!tooltipsEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
          </div>
        </div>
      </header>

      {/* DASHBOARD GRID */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        
        {/* SECTION 1: LIVE WEATHER CHECK */}
        <div>
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Telemetry / The 20-Second Weather Check</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            <Tooltip enabled={tooltipsEnabled} title="10-Year Yield (US10Y)" content="The single most important number in finance. It's the 'risk-free rate'. When it rises sharply, growth stocks and long-duration assets get hit.">
              <MarketTile
                label="US 10Y Yield"
                value={macroData?.yield_curve?.ten_year}
                digits={2}
                suffix="%"
                date={macroData?.yield_curve?.date}
                tone={(v) => (v > 4.5 ? 'text-rose-400' : 'text-emerald-400')}
              />
            </Tooltip>

            <Tooltip enabled={tooltipsEnabled} title="VIX Fear Index" content="Below 15 = Complacency. 15-20 = Normal. Above 25 = Anxiety. Above 35 = Panic (historical buy signal).">
              <MarketTile
                label="VIX Index"
                value={markets.vix?.value}
                change={markets.vix?.change_pct}
                date={markets.vix?.date}
                tone={(v) => (v > 20 ? 'text-rose-400' : 'text-emerald-400')}
              />
            </Tooltip>

            <Tooltip enabled={tooltipsEnabled} title="S&P 500 Index" content="Broad US large-cap equity benchmark. Daily close.">
              <MarketTile
                label="S&P 500"
                value={markets.sp500?.value}
                change={markets.sp500?.change_pct}
                date={markets.sp500?.date}
              />
            </Tooltip>

            <Tooltip enabled={tooltipsEnabled} title="Broad Dollar Index" content="Fed's trade-weighted nominal broad US dollar index (not ICE DXY). A spiking dollar tightens global liquidity and usually precedes equity weakness.">
              <MarketTile
                label="Broad Dollar Index"
                value={markets.dollar_broad?.value}
                change={markets.dollar_broad?.change_pct}
                date={markets.dollar_broad?.date}
              />
            </Tooltip>

          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* SECTION 2: MACRO VARIABLES */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Downstream Macro Stack</h2>
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <Tooltip enabled={tooltipsEnabled} title="Federal Funds Rate" content="The current Federal Reserve interest rate. This is the actual rate, not market expectations.">
                    <h3 className="font-semibold text-white border-b border-dashed border-slate-600 cursor-help">Fed Funds Rate</h3>
                  </Tooltip>
                  <p className="text-xs text-slate-400 mt-1">Current Policy Rate</p>
                  {macroData?.fed_policy?.date && (
                    <p className="text-[10px] text-slate-500 mt-0.5">As of: {macroData.fed_policy.date}</p>
                  )}
                </div>
                <div className="text-right">
                  {!macroLoading && macroData?.fed_policy?.funds_rate ? (
                    <span className="text-xs font-mono bg-slate-950 border border-slate-800 px-2 py-1 rounded text-slate-300">
                      {macroData.fed_policy.funds_rate.toFixed(2)}%
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">{macroLoading ? 'Loading…' : '--'}</span>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div>
                  <Tooltip enabled={tooltipsEnabled} title="Inflation Prints" content="CPI (mid-month) and PCE (end of month). Hot prints = higher-for-longer rates = downward pressure on stock multiples.">
                    <h3 className="font-semibold text-white border-b border-dashed border-slate-600 cursor-help">Inflation Trajectory</h3>
                  </Tooltip>
                  <p className="text-xs text-slate-400 mt-1">Core PCE (YoY)</p>
                  {macroData?.inflation?.core_pce?.date && (
                    <p className="text-[10px] text-slate-500 mt-0.5">As of: {macroData.inflation.core_pce.date}</p>
                  )}
                </div>
                <div className="text-right">
                  {!macroLoading && macroData?.inflation?.core_pce?.yoy ? (
                    <span className={`text-xs font-mono bg-slate-950 border border-slate-800 px-2 py-1 rounded ${
                      macroData.inflation.core_pce.yoy > 3.0 ? 'text-red-400' :
                      macroData.inflation.core_pce.yoy > 2.5 ? 'text-yellow-400' :
                      'text-emerald-400'
                    }`}>
                      {macroData.inflation.core_pce.yoy.toFixed(2)}%
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">{macroLoading ? 'Loading…' : '--'}</span>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div>
                  <Tooltip enabled={tooltipsEnabled} title="Jobs Report" content="Counterintuitively, 'too strong' jobs data can hurt markets because it keeps the Fed hawkish and rates high.">
                    <h3 className="font-semibold text-white border-b border-dashed border-slate-600 cursor-help">Labor Market</h3>
                  </Tooltip>
                  <p className="text-xs text-slate-400 mt-1">Unemployment Rate</p>
                  {macroData?.labor?.date && (
                    <p className="text-[10px] text-slate-500 mt-0.5">As of: {macroData.labor.date}</p>
                  )}
                </div>
                <div className="text-right">
                  {!macroLoading && macroData?.labor?.unemployment_rate ? (
                    <span className={`text-xs font-mono bg-slate-950 border border-slate-800 px-2 py-1 rounded ${
                      macroData.labor.unemployment_rate > 5.0 ? 'text-red-400' :
                      macroData.labor.unemployment_rate < 4.0 ? 'text-emerald-400' :
                      'text-slate-300'
                    }`}>
                      {macroData.labor.unemployment_rate.toFixed(1)}%
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">{macroLoading ? 'Loading…' : '--'}</span>
                  )}
                </div>
              </div>

              {/* FRED Data Freshness Indicator */}
              {macroLastUpdated && (
                <div className="pt-3 border-t border-slate-800">
                  <DataFreshnessIndicator lastUpdated={macroLastUpdated} label="Economic data" />
                </div>
              )}

            </div>
          </div>

          {/* SECTION 3: VECTORS & ALERTS */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Active Vectors</h2>
            
            <div className="bg-rose-950/20 border border-rose-900/30 rounded-xl p-4">
              <Tooltip enabled={tooltipsEnabled} title="Red Flags (Threats)" content="Market conditions indicating structural risk. Examples: Yield curve inverted, credit spreads widening, hawkish Fed surprises, broad guidance cuts.">
                <h3 className="text-sm font-bold text-rose-400 mb-3 border-b border-dashed border-rose-900/50 inline-block cursor-help">🚨 Threat Radar</h3>
              </Tooltip>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center justify-between">
                  <span>Yield Curve (2y/10y)</span>
                  {!macroLoading && macroData?.yield_curve ? (
                    <span className={`font-mono ${macroData.yield_curve.inverted ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {macroData.yield_curve.inverted ? 'INVERTED' : 'NORMAL'}
                      {isNum(macroData.yield_curve.spread) && ` (${macroData.yield_curve.spread.toFixed(2)}%)`}
                    </span>
                  ) : (
                    <span className="font-mono text-slate-500">{macroLoading ? 'Loading…' : '--'}</span>
                  )}
                </li>
                <li className="flex items-center justify-between">
                  <span>Volatility regime (VIX)</span>
                  <span className={`font-mono ${isNum(markets.vix?.value) && markets.vix.value > 25 ? 'text-rose-400' : 'text-slate-400'}`}>
                    {!isNum(markets.vix?.value) ? '--' : markets.vix.value > 25 ? 'ELEVATED' : 'CALM'}
                  </span>
                </li>
              </ul>
            </div>

          </div>
        </div>

        {/* SECTION 4: TECH INTEL (CYBER & AI) */}
        <div className="pt-4">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Tech Intel: Cyber & AI Formations</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Cyber Intel Column */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-indigo-400 flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  Cyber Intelligence Brief
                </h3>
                <button
                  onClick={() => setShowCyberArchive(true)}
                  className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition flex items-center gap-1"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                  Archive
                </button>
              </div>
              <div className="space-y-6">
                <FeedStatus status={feedStatus.cyber} count={cyberIntel.length} />
                {cyberIntel.map((item, index) => (
                  <div key={index} className="border-l-2 border-slate-700 pl-4 space-y-2">
                    <h4 className="font-bold text-white text-sm leading-snug">{item.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.content}</p>
                    <SourceLink url={item.url} text={item.linkText} className="text-indigo-400 hover:text-indigo-300" />
                  </div>
                ))}
              </div>
            </div>

            {/* AI Intel Column */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  AI Intelligence Brief
                </h3>
                <button
                  onClick={() => setShowAiArchive(true)}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                  Archive
                </button>
              </div>
              <div className="space-y-6">
                <FeedStatus status={feedStatus.ai} count={aiIntel.length} />
                {aiIntel.map((item, index) => (
                  <div key={index} className="border-l-2 border-slate-700 pl-4 space-y-2">
                    <h4 className="font-bold text-white text-sm leading-snug">{item.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.content}</p>
                    <SourceLink url={item.url} text={item.linkText} className="text-emerald-400 hover:text-emerald-300" />
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

      </main>

      {/* Archive Viewers - Lazy Loaded */}
      <Suspense fallback={null}>
        {showCyberArchive && (
          <ArchiveViewer
            category="cyber"
            onClose={() => setShowCyberArchive(false)}
          />
        )}
        {showAiArchive && (
          <ArchiveViewer
            category="ai"
            onClose={() => setShowAiArchive(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
