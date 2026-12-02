// numberGuard.js
// Frontend counterpart to the pipeline's adversarial verifier: make sure every
// number the UI shows is real, in-range, and never a fabricated placeholder.
// A displayed "--" is always better than an invented figure.

export function isNum(x) {
  return typeof x === 'number' && Number.isFinite(x);
}

// Format a number or return an em-dash placeholder — never a made-up value.
export function fmt(x, digits = 2) {
  return isNum(x) ? x.toFixed(digits) : '--';
}

// Clamp into a plausible range; returns null if the input isn't a real number,
// so callers render "--" rather than an out-of-range artifact.
export function clamp(x, lo, hi) {
  if (!isNum(x)) return null;
  return Math.min(hi, Math.max(lo, x));
}

// Build the macro ticker from REAL pipeline data only. Each figure is included
// only when it is a real number; when nothing is available we show honest,
// number-free lines instead of invented statistics.
export function buildTickerHeadlines({ macroData = null } = {}) {
  const live = [];

  if (macroData) {
    const m = macroData.markets ?? {};
    const ten = macroData?.yield_curve?.ten_year;
    if (isNum(ten)) live.push(`US 10Y TREASURY YIELD: ${ten.toFixed(2)}%`);
    if (isNum(m.vix?.value)) live.push(`VIX CLOSE: ${m.vix.value.toFixed(2)}`);
    if (isNum(m.sp500?.value)) live.push(`S&P 500 CLOSE: ${m.sp500.value.toFixed(2)}`);

    const funds = macroData?.fed_policy?.funds_rate;
    if (isNum(funds)) live.push(`FED FUNDS RATE: ${funds.toFixed(2)}%`);

    const unemployment = macroData?.labor?.unemployment_rate;
    if (isNum(unemployment)) live.push(`UNEMPLOYMENT RATE: ${unemployment.toFixed(1)}%`);

    const cpiYoy = macroData?.inflation?.cpi?.yoy;
    if (isNum(cpiYoy)) live.push(`CPI INFLATION (YoY): ${cpiYoy.toFixed(1)}%`);

    const spread = macroData?.yield_curve?.spread;
    if (isNum(spread)) {
      live.push(`2s10s SPREAD: ${spread > 0 ? '+' : ''}${spread.toFixed(2)}% ${spread < 0 ? '(INVERTED)' : ''}`.trim());
    }
  }

  return live.length ? live : ['AWAITING MARKET & MACRO DATA…'];
}
