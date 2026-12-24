// ============================================
// DATA GENERATION & TECHNICAL INDICATORS
// ============================================

export interface CandleData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Trade {
  entryDate: string;
  exitDate: string;
  entryPrice: number;
  exitPrice: number;
  type: 'long' | 'short';
  pnl: number;
  pnlPercent: number;
  duration: number;
}

export interface BacktestResult {
  trades: Trade[];
  equityCurve: { date: string; equity: number; drawdown: number }[];
  stats: PerformanceStats;
  signals: { date: string; type: 'buy' | 'sell'; price: number }[];
}

export interface PerformanceStats {
  totalReturn: number;
  totalReturnPercent: number;
  winRate: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  avgWin: number;
  avgLoss: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  profitFactor: number;
  avgTradeDuration: number;
  annualizedReturn: number;
}

// Generate realistic price data using geometric Brownian motion
export function generatePriceData(days: number, startPrice: number = 100, volatility: number = 0.02, drift: number = 0.0005): CandleData[] {
  const data: CandleData[] = [];
  let price = startPrice;
  const startDate = new Date('2023-01-01');

  for (let i = 0; i < days; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);

    // Skip weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const dailyReturn = drift + volatility * gaussianRandom();
    const open = price;
    const close = price * (1 + dailyReturn);
    const high = Math.max(open, close) * (1 + Math.abs(gaussianRandom()) * volatility * 0.5);
    const low = Math.min(open, close) * (1 - Math.abs(gaussianRandom()) * volatility * 0.5);
    const volume = Math.floor(1000000 + Math.random() * 5000000);

    data.push({
      date: date.toISOString().split('T')[0],
      open: round2(open),
      high: round2(high),
      low: round2(low),
      close: round2(close),
      volume,
    });

    price = close;
  }

  return data;
}

function gaussianRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ============================================
// TECHNICAL INDICATORS
// ============================================

export function calculateSMA(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
    } else {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      result.push(sum / period);
    }
  }
  return result;
}

export function calculateEMA(data: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  const multiplier = 2 / (period + 1);

  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
    } else if (i === period - 1) {
      const sum = data.slice(0, period).reduce((a, b) => a + b, 0);
      result.push(sum / period);
    } else {
      const prev = result[i - 1] as number;
      result.push((data[i] - prev) * multiplier + prev);
    }
  }
  return result;
}

export function calculateRSI(data: number[], period: number = 14): (number | null)[] {
  const result: (number | null)[] = [];
  const gains: number[] = [];
  const losses: number[] = [];

  for (let i = 0; i < data.length; i++) {
    if (i === 0) {
      result.push(null);
      continue;
    }

    const change = data[i] - data[i - 1];
    gains.push(change > 0 ? change : 0);
    losses.push(change < 0 ? Math.abs(change) : 0);

    if (i < period) {
      result.push(null);
    } else if (i === period) {
      const avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
      const avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      result.push(100 - (100 / (1 + rs)));
    } else {
      const prevRSI = result[i - 1] as number;
      const prevAvgGain = gains.slice(i - period, i - 1).reduce((a, b) => a + b, 0) / period;
      const prevAvgLoss = losses.slice(i - period, i - 1).reduce((a, b) => a + b, 0) / period;
      const avgGain = (prevAvgGain * (period - 1) + gains[i - 1]) / period;
      const avgLoss = (prevAvgLoss * (period - 1) + losses[i - 1]) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      result.push(100 - (100 / (1 + rs)));
    }
  }

  return result;
}

export function calculateBollingerBands(data: number[], period: number = 20, stdDev: number = 2) {
  const sma = calculateSMA(data, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];

  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      upper.push(null);
      lower.push(null);
    } else {
      const slice = data.slice(i - period + 1, i + 1);
      const mean = sma[i] as number;
      const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
      const std = Math.sqrt(variance);
      upper.push(mean + stdDev * std);
      lower.push(mean - stdDev * std);
    }
  }

  return { middle: sma, upper, lower };
}

export function calculateMACD(data: number[], fastPeriod: number = 12, slowPeriod: number = 26, signalPeriod: number = 9) {
  const fastEMA = calculateEMA(data, fastPeriod);
  const slowEMA = calculateEMA(data, slowPeriod);
  const macdLine: (number | null)[] = [];

  for (let i = 0; i < data.length; i++) {
    if (fastEMA[i] !== null && slowEMA[i] !== null) {
      macdLine.push((fastEMA[i] as number) - (slowEMA[i] as number));
    } else {
      macdLine.push(null);
    }
  }

  const macdValues = macdLine.filter(v => v !== null) as number[];
  const signalLine = calculateEMA(macdValues, signalPeriod);

  // Pad signal line
  const paddedSignal: (number | null)[] = [];
  let signalIdx = 0;
  for (let i = 0; i < data.length; i++) {
    if (macdLine[i] === null) {
      paddedSignal.push(null);
    } else {
      paddedSignal.push(signalLine[signalIdx] ?? null);
      signalIdx++;
    }
  }

  return { macdLine, signalLine: paddedSignal };
}

// ============================================
// TRADING STRATEGIES
// ============================================

export type StrategyType = 'sma_crossover' | 'ema_crossover' | 'rsi' | 'bollinger' | 'macd';

export interface StrategyConfig {
  type: StrategyType;
  params: Record<string, number>;
}

export function runBacktest(
  data: CandleData[],
  strategy: StrategyConfig,
  initialCapital: number = 10000,
  positionSize: number = 1.0
): BacktestResult {
  const closes = data.map(d => d.close);
  let signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  switch (strategy.type) {
    case 'sma_crossover':
      signals = generateSMASignals(data, strategy.params.fast || 10, strategy.params.slow || 30);
      break;
    case 'ema_crossover':
      signals = generateEMASignals(data, strategy.params.fast || 12, strategy.params.slow || 26);
      break;
    case 'rsi':
      signals = generateRSISignals(data, strategy.params.period || 14, strategy.params.oversold || 30, strategy.params.overbought || 70);
      break;
    case 'bollinger':
      signals = generateBollingerSignals(data, strategy.params.period || 20, strategy.params.stdDev || 2);
      break;
    case 'macd':
      signals = generateMACDSignals(data, strategy.params.fast || 12, strategy.params.slow || 26, strategy.params.signal || 9);
      break;
  }

  // Execute trades
  const trades: Trade[] = [];
  let inPosition = false;
  let entryTrade: Trade | null = null;
  let capital = initialCapital;
  const equityCurve: { date: string; equity: number; drawdown: number }[] = [];
  let peakEquity = initialCapital;

  for (const signal of signals) {
    if (signal.type === 'buy' && !inPosition) {
      const shares = Math.floor((capital * positionSize) / signal.price);
      if (shares > 0) {
        inPosition = true;
        entryTrade = {
          entryDate: signal.date,
          exitDate: '',
          entryPrice: signal.price,
          exitPrice: 0,
          type: 'long',
          pnl: 0,
          pnlPercent: 0,
          duration: 0,
        };
        capital -= shares * signal.price;
      }
    } else if (signal.type === 'sell' && inPosition && entryTrade) {
      const shares = Math.floor((initialCapital * positionSize) / entryTrade.entryPrice);
      const exitValue = shares * signal.price;
      const entryValue = shares * entryTrade.entryPrice;
      const pnl = exitValue - entryValue;
      const pnlPercent = (pnl / entryValue) * 100;

      const entryDate = new Date(entryTrade.entryDate);
      const exitDate = new Date(signal.date);
      const duration = Math.floor((exitDate.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));

      entryTrade.exitDate = signal.date;
      entryTrade.exitPrice = signal.price;
      entryTrade.pnl = round2(pnl);
      entryTrade.pnlPercent = round2(pnlPercent);
      entryTrade.duration = duration;

      trades.push({ ...entryTrade });
      capital += exitValue;
      inPosition = false;
      entryTrade = null;
    }

    // Calculate equity
    let equity = capital;
    if (inPosition && entryTrade) {
      const shares = Math.floor((initialCapital * positionSize) / entryTrade.entryPrice);
      equity += shares * signal.price;
    }

    if (equity > peakEquity) peakEquity = equity;
    const drawdown = ((peakEquity - equity) / peakEquity) * 100;

    equityCurve.push({ date: signal.date, equity: round2(equity), drawdown: round2(drawdown) });
  }

  // If still in position at the end, close it
  if (inPosition && entryTrade && data.length > 0) {
    const lastPrice = data[data.length - 1].close;
    const shares = Math.floor((initialCapital * positionSize) / entryTrade.entryPrice);
    const exitValue = shares * lastPrice;
    const entryValue = shares * entryTrade.entryPrice;
    const pnl = exitValue - entryValue;
    const pnlPercent = (pnl / entryValue) * 100;

    const entryDate = new Date(entryTrade.entryDate);
    const exitDate = new Date(data[data.length - 1].date);
    const duration = Math.floor((exitDate.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));

    entryTrade.exitDate = data[data.length - 1].date;
    entryTrade.exitPrice = lastPrice;
    entryTrade.pnl = round2(pnl);
    entryTrade.pnlPercent = round2(pnlPercent);
    entryTrade.duration = duration;
    trades.push({ ...entryTrade });
    capital += exitValue;
  }

  const stats = calculateStats(trades, initialCapital, equityCurve);

  return { trades, equityCurve, stats, signals };
}

function generateSMASignals(data: CandleData[], fastPeriod: number, slowPeriod: number) {
  const closes = data.map(d => d.close);
  const fastSMA = calculateSMA(closes, fastPeriod);
  const slowSMA = calculateSMA(closes, slowPeriod);
  const signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  for (let i = 1; i < data.length; i++) {
    if (fastSMA[i] !== null && slowSMA[i] !== null && fastSMA[i - 1] !== null && slowSMA[i - 1] !== null) {
      if ((fastSMA[i] as number) > (slowSMA[i] as number) && (fastSMA[i - 1] as number) <= (slowSMA[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'buy', price: data[i].close });
      } else if ((fastSMA[i] as number) < (slowSMA[i] as number) && (fastSMA[i - 1] as number) >= (slowSMA[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'sell', price: data[i].close });
      }
    }
  }

  return signals;
}

function generateEMASignals(data: CandleData[], fastPeriod: number, slowPeriod: number) {
  const closes = data.map(d => d.close);
  const fastEMA = calculateEMA(closes, fastPeriod);
  const slowEMA = calculateEMA(closes, slowPeriod);
  const signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  for (let i = 1; i < data.length; i++) {
    if (fastEMA[i] !== null && slowEMA[i] !== null && fastEMA[i - 1] !== null && slowEMA[i - 1] !== null) {
      if ((fastEMA[i] as number) > (slowEMA[i] as number) && (fastEMA[i - 1] as number) <= (slowEMA[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'buy', price: data[i].close });
      } else if ((fastEMA[i] as number) < (slowEMA[i] as number) && (fastEMA[i - 1] as number) >= (slowEMA[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'sell', price: data[i].close });
      }
    }
  }

  return signals;
}

function generateRSISignals(data: CandleData[], period: number, oversold: number, overbought: number) {
  const closes = data.map(d => d.close);
  const rsi = calculateRSI(closes, period);
  const signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  for (let i = 1; i < data.length; i++) {
    if (rsi[i] !== null && rsi[i - 1] !== null) {
      if ((rsi[i] as number) > oversold && (rsi[i - 1] as number) <= oversold) {
        signals.push({ date: data[i].date, type: 'buy', price: data[i].close });
      } else if ((rsi[i] as number) < overbought && (rsi[i - 1] as number) >= overbought) {
        signals.push({ date: data[i].date, type: 'sell', price: data[i].close });
      }
    }
  }

  return signals;
}

function generateBollingerSignals(data: CandleData[], period: number, stdDev: number) {
  const closes = data.map(d => d.close);
  const bands = calculateBollingerBands(closes, period, stdDev);
  const signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  for (let i = 1; i < data.length; i++) {
    if (bands.lower[i] !== null && bands.upper[i] !== null) {
      if (closes[i] <= (bands.lower[i] as number) && closes[i - 1] > (bands.lower[i - 1] as number || Infinity)) {
        signals.push({ date: data[i].date, type: 'buy', price: data[i].close });
      } else if (closes[i] >= (bands.upper[i] as number) && closes[i - 1] < (bands.upper[i - 1] as number || -Infinity)) {
        signals.push({ date: data[i].date, type: 'sell', price: data[i].close });
      }
    }
  }

  return signals;
}

function generateMACDSignals(data: CandleData[], fastPeriod: number, slowPeriod: number, signalPeriod: number) {
  const closes = data.map(d => d.close);
  const { macdLine, signalLine } = calculateMACD(closes, fastPeriod, slowPeriod, signalPeriod);
  const signals: { date: string; type: 'buy' | 'sell'; price: number }[] = [];

  for (let i = 1; i < data.length; i++) {
    if (macdLine[i] !== null && signalLine[i] !== null && macdLine[i - 1] !== null && signalLine[i - 1] !== null) {
      if ((macdLine[i] as number) > (signalLine[i] as number) && (macdLine[i - 1] as number) <= (signalLine[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'buy', price: data[i].close });
      } else if ((macdLine[i] as number) < (signalLine[i] as number) && (macdLine[i - 1] as number) >= (signalLine[i - 1] as number)) {
        signals.push({ date: data[i].date, type: 'sell', price: data[i].close });
      }
    }
  }

  return signals;
}

// ============================================
// PERFORMANCE STATISTICS
// ============================================

function calculateStats(
  trades: Trade[],
  initialCapital: number,
  equityCurve: { date: string; equity: number; drawdown: number }[]
): PerformanceStats {
  if (trades.length === 0) {
    return {
      totalReturn: 0,
      totalReturnPercent: 0,
      winRate: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      avgWin: 0,
      avgLoss: 0,
      maxDrawdown: 0,
      maxDrawdownPercent: 0,
      sharpeRatio: 0,
      profitFactor: 0,
      avgTradeDuration: 0,
      annualizedReturn: 0,
    };
  }

  const winningTrades = trades.filter(t => t.pnl > 0);
  const losingTrades = trades.filter(t => t.pnl <= 0);
  const totalPnl = trades.reduce((sum, t) => sum + t.pnl, 0);
  const finalEquity = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].equity : initialCapital;
  const maxDrawdown = Math.max(...equityCurve.map(e => e.drawdown), 0);

  const avgWin = winningTrades.length > 0 ? winningTrades.reduce((s, t) => s + t.pnl, 0) / winningTrades.length : 0;
  const avgLoss = losingTrades.length > 0 ? Math.abs(losingTrades.reduce((s, t) => s + t.pnl, 0) / losingTrades.length) : 0;

  const grossProfit = winningTrades.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losingTrades.reduce((s, t) => s + t.pnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

  // Calculate daily returns for Sharpe ratio
  const dailyReturns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const ret = (equityCurve[i].equity - equityCurve[i - 1].equity) / equityCurve[i - 1].equity;
    dailyReturns.push(ret);
  }

  const avgDailyReturn = dailyReturns.length > 0 ? dailyReturns.reduce((s, r) => s + r, 0) / dailyReturns.length : 0;
  const dailyStdDev = dailyReturns.length > 0
    ? Math.sqrt(dailyReturns.reduce((s, r) => s + Math.pow(r - avgDailyReturn, 2), 0) / dailyReturns.length)
    : 0;

  const sharpeRatio = dailyStdDev > 0 ? (avgDailyReturn / dailyStdDev) * Math.sqrt(252) : 0;

  // Annualized return
  const totalDays = equityCurve.length > 0 ? equityCurve.length : 1;
  const years = totalDays / 252;
  const totalReturnPercent = ((finalEquity - initialCapital) / initialCapital) * 100;
  const annualizedReturn = years > 0 ? (Math.pow(finalEquity / initialCapital, 1 / years) - 1) * 100 : 0;

  const avgTradeDuration = trades.length > 0 ? trades.reduce((s, t) => s + t.duration, 0) / trades.length : 0;

  return {
    totalReturn: round2(totalPnl),
    totalReturnPercent: round2(totalReturnPercent),
    winRate: round2((winningTrades.length / trades.length) * 100),
    totalTrades: trades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    avgWin: round2(avgWin),
    avgLoss: round2(avgLoss),
    maxDrawdown: round2(maxDrawdown),
    maxDrawdownPercent: round2(maxDrawdown),
    sharpeRatio: round2(sharpeRatio),
    profitFactor: round2(profitFactor),
    avgTradeDuration: round2(avgTradeDuration),
    annualizedReturn: round2(annualizedReturn),
  };
}
