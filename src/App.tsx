import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, ReferenceLine, ComposedChart, Bar, Legend
} from 'recharts';
import {
  TrendingUp, TrendingDown, Activity, DollarSign, Target,
  BarChart3, Settings, Play, RotateCcw, Zap, AlertTriangle,
  ChevronDown, ChevronUp, Clock, Award, Minus
} from 'lucide-react';
import {
  generatePriceData, runBacktest, calculateSMA, calculateEMA,
  calculateRSI, calculateBollingerBands, calculateMACD,
  type StrategyType, type StrategyConfig, type BacktestResult, type CandleData
} from './lib/backtest-engine';

const STRATEGIES: { value: StrategyType; label: string; description: string; icon: string }[] = [
  { value: 'sma_crossover', label: 'SMA Crossover', description: 'Incrocio medie mobili semplici', icon: '📈' },
  { value: 'ema_crossover', label: 'EMA Crossover', description: 'Incrocio medie mobili esponenziali', icon: '📊' },
  { value: 'rsi', label: 'RSI', description: 'Relative Strength Index', icon: '⚡' },
  { value: 'bollinger', label: 'Bollinger Bands', description: 'Bande di Bollinger', icon: '🎯' },
  { value: 'macd', label: 'MACD', description: 'Moving Average Convergence Divergence', icon: '🔄' },
];

const STRATEGY_PARAMS: Record<StrategyType, { key: string; label: string; default: number; min: number; max: number }[]> = {
  sma_crossover: [
    { key: 'fast', label: 'Periodo Veloce', default: 10, min: 2, max: 50 },
    { key: 'slow', label: 'Periodo Lento', default: 30, min: 5, max: 200 },
  ],
  ema_crossover: [
    { key: 'fast', label: 'Periodo Veloce', default: 12, min: 2, max: 50 },
    { key: 'slow', label: 'Periodo Lento', default: 26, min: 5, max: 200 },
  ],
  rsi: [
    { key: 'period', label: 'Periodo', default: 14, min: 2, max: 50 },
    { key: 'oversold', label: 'Ipervenduto', default: 30, min: 5, max: 45 },
    { key: 'overbought', label: 'Ipercomprato', default: 70, min: 55, max: 95 },
  ],
  bollinger: [
    { key: 'period', label: 'Periodo', default: 20, min: 5, max: 50 },
    { key: 'stdDev', label: 'Dev. Standard', default: 2, min: 1, max: 4 },
  ],
  macd: [
    { key: 'fast', label: 'Veloce', default: 12, min: 2, max: 50 },
    { key: 'slow', label: 'Lento', default: 26, min: 5, max: 200 },
    { key: 'signal', label: 'Signal', default: 9, min: 2, max: 50 },
  ],
};

export default function App() {
  const [strategy, setStrategy] = useState<StrategyType>('sma_crossover');
  const [params, setParams] = useState<Record<string, number>>({ fast: 10, slow: 30 });
  const [initialCapital, setInitialCapital] = useState(10000);
  const [positionSize, setPositionSize] = useState(1.0);
  const [volatility, setVolatility] = useState(0.02);
  const [drift, setDrift] = useState(0.0005);
  const [dataDays, setDataDays] = useState(500);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [priceData, setPriceData] = useState<CandleData[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'chart' | 'equity' | 'trades'>('chart');

  const handleStrategyChange = (type: StrategyType) => {
    setStrategy(type);
    const defaultParams: Record<string, number> = {};
    STRATEGY_PARAMS[type].forEach(p => {
      defaultParams[p.key] = p.default;
    });
    setParams(defaultParams);
  };

  const handleParamChange = (key: string, value: number) => {
    setParams(prev => ({ ...prev, [key]: value }));
  };

  const handleRunBacktest = () => {
    setIsRunning(true);
    setTimeout(() => {
      const data = generatePriceData(dataDays, 100, volatility, drift);
      setPriceData(data);
      const config: StrategyConfig = { type: strategy, params };
      const res = runBacktest(data, config, initialCapital, positionSize);
      setResult(res);
      setIsRunning(false);
    }, 100);
  };

  const handleReset = () => {
    setResult(null);
    setPriceData([]);
  };

  // Chart data with indicators
  const chartData = useMemo(() => {
    if (priceData.length === 0) return [];

    const closes = priceData.map(d => d.close);
    let indicator1: (number | null)[] = [];
    let indicator2: (number | null)[] = [];
    let indicator3: (number | null)[] = [];
    let indicator4: (number | null)[] = [];

    switch (strategy) {
      case 'sma_crossover':
        indicator1 = calculateSMA(closes, params.fast || 10);
        indicator2 = calculateSMA(closes, params.slow || 30);
        break;
      case 'ema_crossover':
        indicator1 = calculateEMA(closes, params.fast || 12);
        indicator2 = calculateEMA(closes, params.slow || 26);
        break;
      case 'bollinger':
        const bands = calculateBollingerBands(closes, params.period || 20, params.stdDev || 2);
        indicator1 = bands.upper;
        indicator2 = bands.middle;
        indicator3 = bands.lower;
        break;
      default:
        break;
    }

    return priceData.map((d, i) => ({
      date: d.date,
      price: d.close,
      high: d.high,
      low: d.low,
      indicator1: indicator1[i] ? Math.round(indicator1[i]! * 100) / 100 : null,
      indicator2: indicator2[i] ? Math.round(indicator2[i]! * 100) / 100 : null,
      indicator3: indicator3[i] ? Math.round(indicator3[i]! * 100) / 100 : null,
      indicator4: indicator4[i] ? Math.round(indicator4[i]! * 100) / 100 : null,
    }));
  }, [priceData, strategy, params]);

  // Buy/Sell signals on chart
  const buySignals = useMemo(() => {
    if (!result) return [];
    return result.signals.filter(s => s.type === 'buy').map(s => ({
      date: s.date,
      price: s.price,
    }));
  }, [result]);

  const sellSignals = useMemo(() => {
    if (!result) return [];
    return result.signals.filter(s => s.type === 'sell').map(s => ({
      date: s.date,
      price: s.price,
    }));
  }, [result]);

  const indicatorLabels: Record<string, string[]> = {
    sma_crossover: [`SMA(${params.fast || 10})`, `SMA(${params.slow || 30})`],
    ema_crossover: [`EMA(${params.fast || 12})`, `EMA(${params.slow || 26})`],
    bollinger: ['Upper', 'Middle', 'Lower'],
    rsi: [],
    macd: [],
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-lg flex items-center justify-center">
              <Activity className="w-5 h-5 text-gray-900" />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Trading Backtester
            </h1>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors text-sm"
          >
            <Settings className="w-4 h-4" />
            Impostazioni
            {showSettings ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Settings Panel */}
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5"
          >
            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Parametri Dati di Mercato</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Capitale Iniziale (€)</label>
                <input
                  type="number"
                  value={initialCapital}
                  onChange={e => setInitialCapital(Number(e.target.value))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Dimensione Posizione (%)</label>
                <input
                  type="number"
                  value={positionSize * 100}
                  onChange={e => setPositionSize(Number(e.target.value) / 100)}
                  min={10}
                  max={100}
                  step={10}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Giorni di Dati</label>
                <input
                  type="number"
                  value={dataDays}
                  onChange={e => setDataDays(Number(e.target.value))}
                  min={100}
                  max={2000}
                  step={100}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Volatilità</label>
                <input
                  type="number"
                  value={volatility}
                  onChange={e => setVolatility(Number(e.target.value))}
                  min={0.005}
                  max={0.05}
                  step={0.005}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 mb-1 block">Drift (Trend)</label>
                <input
                  type="number"
                  value={drift}
                  onChange={e => setDrift(Number(e.target.value))}
                  min={-0.002}
                  max={0.002}
                  step={0.0001}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* Strategy Selection */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Strategia di Trading</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
            {STRATEGIES.map(s => (
              <button
                key={s.value}
                onClick={() => handleStrategyChange(s.value)}
                className={`p-3 rounded-lg border text-left transition-all ${
                  strategy === s.value
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                    : 'border-gray-700 bg-gray-800/50 hover:border-gray-600 text-gray-300'
                }`}
              >
                <div className="text-lg mb-1">{s.icon}</div>
                <div className="text-xs font-semibold">{s.label}</div>
                <div className="text-[10px] text-gray-500 mt-0.5">{s.description}</div>
              </button>
            ))}
          </div>

          {/* Strategy Parameters */}
          <div className="flex flex-wrap gap-4 items-end">
            {STRATEGY_PARAMS[strategy].map(p => (
              <div key={p.key} className="flex-1 min-w-[120px]">
                <label className="text-xs text-gray-400 mb-1 block">{p.label}</label>
                <input
                  type="number"
                  value={params[p.key] ?? p.default}
                  onChange={e => handleParamChange(p.key, Number(e.target.value))}
                  min={p.min}
                  max={p.max}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            ))}
            <div className="flex gap-2">
              <button
                onClick={handleRunBacktest}
                disabled={isRunning}
                className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-emerald-500 to-cyan-500 text-gray-900 font-semibold rounded-lg hover:from-emerald-400 hover:to-cyan-400 transition-all disabled:opacity-50"
              >
                {isRunning ? (
                  <RotateCcw className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {isRunning ? 'Esecuzione...' : 'Esegui Backtest'}
              </button>
              {result && (
                <button
                  onClick={handleReset}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg hover:bg-gray-700 transition-colors text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Results */}
        {result && (
          <>
            {/* Performance Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3"
            >
              <StatCard
                icon={<DollarSign className="w-4 h-4" />}
                label="Ritorno Totale"
                value={`€${result.stats.totalReturn.toLocaleString()}`}
                subValue={`${result.stats.totalReturnPercent > 0 ? '+' : ''}${result.stats.totalReturnPercent}%`}
                positive={result.stats.totalReturnPercent > 0}
              />
              <StatCard
                icon={<Target className="w-4 h-4" />}
                label="Win Rate"
                value={`${result.stats.winRate}%`}
                subValue={`${result.stats.winningTrades}W / ${result.stats.losingTrades}L`}
                positive={result.stats.winRate > 50}
              />
              <StatCard
                icon={<TrendingDown className="w-4 h-4" />}
                label="Max Drawdown"
                value={`${result.stats.maxDrawdown}%`}
                subValue="Peak to trough"
                positive={result.stats.maxDrawdown < 15}
              />
              <StatCard
                icon={<Zap className="w-4 h-4" />}
                label="Sharpe Ratio"
                value={result.stats.sharpeRatio.toFixed(2)}
                subValue="Risk-adjusted"
                positive={result.stats.sharpeRatio > 1}
              />
              <StatCard
                icon={<BarChart3 className="w-4 h-4" />}
                label="Profit Factor"
                value={result.stats.profitFactor === Infinity ? '∞' : result.stats.profitFactor.toFixed(2)}
                subValue="Gross P/L ratio"
                positive={result.stats.profitFactor > 1.5}
              />
              <StatCard
                icon={<Clock className="w-4 h-4" />}
                label="Ritorno Annuo"
                value={`${result.stats.annualizedReturn > 0 ? '+' : ''}${result.stats.annualizedReturn}%`}
                subValue={`${result.stats.totalTrades} trades`}
                positive={result.stats.annualizedReturn > 0}
              />
            </motion.div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1">
              {(['chart', 'equity', 'trades'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === tab
                      ? 'bg-gray-800 text-emerald-400'
                      : 'text-gray-400 hover:text-gray-300'
                  }`}
                >
                  {tab === 'chart' ? '📈 Grafico Prezzo' : tab === 'equity' ? '💰 Equity Curve' : '📋 Trade Log'}
                </button>
              ))}
            </div>

            {/* Chart Area */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-gray-900 border border-gray-800 rounded-xl p-5"
            >
              {activeTab === 'chart' && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-400 mb-4">
                    Grafico Prezzo con Indicatori
                    {indicatorLabels[strategy]?.length > 0 && (
                      <span className="ml-3 text-xs text-gray-500">
                        {indicatorLabels[strategy].map((l, i) => (
                          <span key={i} className={`ml-2 ${i === 0 ? 'text-orange-400' : i === 1 ? 'text-purple-400' : 'text-cyan-400'}`}>
                            ● {l}
                          </span>
                        ))}
                      </span>
                    )}
                  </h3>
                  <ResponsiveContainer width="100%" height={400}>
                    <ComposedChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                      <XAxis
                        dataKey="date"
                        stroke="#4b5563"
                        fontSize={10}
                        tickFormatter={(v) => v.slice(5)}
                        interval={Math.floor(chartData.length / 10)}
                      />
                      <YAxis stroke="#4b5563" fontSize={10} domain={['auto', 'auto']} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }}
                        labelStyle={{ color: '#9ca3af' }}
                      />
                      <Line type="monotone" dataKey="price" stroke="#10b981" strokeWidth={1.5} dot={false} name="Prezzo" />
                      {indicatorLabels[strategy]?.[0] && (
                        <Line type="monotone" dataKey="indicator1" stroke="#f97316" strokeWidth={1.5} dot={false} name={indicatorLabels[strategy][0]} connectNulls />
                      )}
                      {indicatorLabels[strategy]?.[1] && (
                        <Line type="monotone" dataKey="indicator2" stroke="#a855f7" strokeWidth={1.5} dot={false} name={indicatorLabels[strategy][1]} connectNulls />
                      )}
                      {indicatorLabels[strategy]?.[2] && (
                        <Line type="monotone" dataKey="indicator3" stroke="#06b6d4" strokeWidth={1.5} dot={false} name={indicatorLabels[strategy][2]} connectNulls />
                      )}
                      {/* Buy signals */}
                      {buySignals.map((s, i) => (
                        <ReferenceLine
                          key={`buy-${i}`}
                          x={s.date}
                          stroke="#10b981"
                          strokeDasharray="3 3"
                          strokeWidth={1}
                        />
                      ))}
                      {/* Sell signals */}
                      {sellSignals.map((s, i) => (
                        <ReferenceLine
                          key={`sell-${i}`}
                          x={s.date}
                          stroke="#ef4444"
                          strokeDasharray="3 3"
                          strokeWidth={1}
                        />
                      ))}
                    </ComposedChart>
                  </ResponsiveContainer>
                  <div className="flex gap-4 mt-3 justify-center">
                    <span className="flex items-center gap-1 text-xs text-emerald-400">
                      <div className="w-2 h-2 rounded-full bg-emerald-400" /> Buy Signal
                    </span>
                    <span className="flex items-center gap-1 text-xs text-red-400">
                      <div className="w-2 h-2 rounded-full bg-red-400" /> Sell Signal
                    </span>
                  </div>
                </div>
              )}

              {activeTab === 'equity' && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-400 mb-4">Curva Equity & Drawdown</h3>
                  <ResponsiveContainer width="100%" height={400}>
                    <ComposedChart data={result.equityCurve}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                      <XAxis
                        dataKey="date"
                        stroke="#4b5563"
                        fontSize={10}
                        tickFormatter={(v) => v.slice(5)}
                        interval={Math.floor(result.equityCurve.length / 10)}
                      />
                      <YAxis yAxisId="left" stroke="#4b5563" fontSize={10} />
                      <YAxis yAxisId="right" orientation="right" stroke="#4b5563" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }}
                        labelStyle={{ color: '#9ca3af' }}
                      />
                      <Legend />
                      <Area yAxisId="left" type="monotone" dataKey="equity" stroke="#10b981" fill="#10b98120" name="Equity (€)" />
                      <Area yAxisId="right" type="monotone" dataKey="drawdown" stroke="#ef4444" fill="#ef444420" name="Drawdown (%)" />
                      <ReferenceLine yAxisId="left" y={initialCapital} stroke="#6b7280" strokeDasharray="5 5" label={{ value: 'Capitale Iniziale', fill: '#6b7280', fontSize: 10 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}

              {activeTab === 'trades' && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-400 mb-4">
                    Registro Trade ({result.trades.length} operazioni)
                  </h3>
                  <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-gray-900">
                        <tr className="border-b border-gray-700">
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">#</th>
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">Tipo</th>
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">Entrata</th>
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">Prezzo Entrata</th>
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">Uscita</th>
                          <th className="text-left py-2 px-3 text-gray-400 font-medium">Prezzo Uscita</th>
                          <th className="text-right py-2 px-3 text-gray-400 font-medium">P&L (€)</th>
                          <th className="text-right py-2 px-3 text-gray-400 font-medium">P&L (%)</th>
                          <th className="text-right py-2 px-3 text-gray-400 font-medium">Durata (gg)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.trades.map((trade, i) => (
                          <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/50">
                            <td className="py-2 px-3 text-gray-500">{i + 1}</td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/20 text-emerald-400">
                                LONG
                              </span>
                            </td>
                            <td className="py-2 px-3 text-gray-300">{trade.entryDate}</td>
                            <td className="py-2 px-3 text-gray-300">€{trade.entryPrice.toFixed(2)}</td>
                            <td className="py-2 px-3 text-gray-300">{trade.exitDate}</td>
                            <td className="py-2 px-3 text-gray-300">€{trade.exitPrice.toFixed(2)}</td>
                            <td className={`py-2 px-3 text-right font-medium ${trade.pnl > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {trade.pnl > 0 ? '+' : ''}{trade.pnl.toFixed(2)}
                            </td>
                            <td className={`py-2 px-3 text-right font-medium ${trade.pnlPercent > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {trade.pnlPercent > 0 ? '+' : ''}{trade.pnlPercent.toFixed(2)}%
                            </td>
                            <td className="py-2 px-3 text-right text-gray-400">{trade.duration}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>

            {/* Trade Distribution */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Distribuzione P&L per Trade</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <ComposedChart data={result.trades.map((t, i) => ({ name: `#${i + 1}`, pnl: t.pnl }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                    <XAxis dataKey="name" stroke="#4b5563" fontSize={9} interval={Math.max(0, Math.floor(result.trades.length / 15))} />
                    <YAxis stroke="#4b5563" fontSize={10} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }}
                    />
                    <Bar dataKey="pnl" name="P&L (€)">
                      {result.trades.map((t, i) => (
                        <rect key={i} fill={t.pnl > 0 ? '#10b981' : '#ef4444'} />
                      ))}
                    </Bar>
                    <ReferenceLine y={0} stroke="#6b7280" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-400 mb-4">Statistiche Dettagliate</h3>
                <div className="space-y-3">
                  <DetailRow label="Trade Totali" value={result.stats.totalTrades.toString()} />
                  <DetailRow label="Trade Vincenti" value={result.stats.winningTrades.toString()} color="text-emerald-400" />
                  <DetailRow label="Trade Perdenti" value={result.stats.losingTrades.toString()} color="text-red-400" />
                  <DetailRow label="Vincita Media" value={`€${result.stats.avgWin.toFixed(2)}`} color="text-emerald-400" />
                  <DetailRow label="Perdita Media" value={`€${result.stats.avgLoss.toFixed(2)}`} color="text-red-400" />
                  <DetailRow label="Durata Media Trade" value={`${result.stats.avgTradeDuration.toFixed(1)} giorni`} />
                  <DetailRow label="Ritorno Annuo" value={`${result.stats.annualizedReturn > 0 ? '+' : ''}${result.stats.annualizedReturn}%`} color={result.stats.annualizedReturn > 0 ? 'text-emerald-400' : 'text-red-400'} />
                  <DetailRow label="Max Drawdown" value={`${result.stats.maxDrawdown}%`} color="text-red-400" />
                </div>
              </div>
            </motion.div>
          </>
        )}

        {/* Empty State */}
        {!result && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20"
          >
            <div className="text-6xl mb-4">📊</div>
            <h2 className="text-xl font-semibold text-gray-300 mb-2">Pronto per il Backtest</h2>
            <p className="text-gray-500 max-w-md mx-auto">
              Seleziona una strategia, configura i parametri e clicca "Esegui Backtest" per vedere i risultati della simulazione sui dati di mercato generati.
            </p>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl mx-auto">
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="text-2xl mb-2">🎯</div>
                <h3 className="text-sm font-semibold text-gray-300">5 Strategie</h3>
                <p className="text-xs text-gray-500 mt-1">SMA, EMA, RSI, Bollinger, MACD</p>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="text-2xl mb-2">📈</div>
                <h3 className="text-sm font-semibold text-gray-300">Grafici Interattivi</h3>
                <p className="text-xs text-gray-500 mt-1">Price chart, equity curve, drawdown</p>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="text-2xl mb-2">📋</div>
                <h3 className="text-sm font-semibold text-gray-300">Statistiche Complete</h3>
                <p className="text-xs text-gray-500 mt-1">Sharpe ratio, win rate, profit factor</p>
              </div>
            </div>
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 mt-12 py-4 text-center text-xs text-gray-600">
        Trading Backtester — Simulazione con dati generati. Non costituisce consiglio finanziario.
      </footer>
    </div>
  );
}

// ============================================
// COMPONENTS
// ============================================

function StatCard({ icon, label, value, subValue, positive }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subValue: string;
  positive: boolean;
}) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`${positive ? 'text-emerald-400' : 'text-red-400'}`}>{icon}</div>
        <span className="text-xs text-gray-500">{label}</span>
      </div>
      <div className={`text-lg font-bold ${positive ? 'text-emerald-400' : 'text-red-400'}`}>{value}</div>
      <div className="text-xs text-gray-500 mt-1">{subValue}</div>
    </div>
  );
}

function DetailRow({ label, value, color = 'text-gray-300' }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex justify-between items-center py-1 border-b border-gray-800/50">
      <span className="text-xs text-gray-500">{label}</span>
      <span className={`text-sm font-medium ${color}`}>{value}</span>
    </div>
  );
}
