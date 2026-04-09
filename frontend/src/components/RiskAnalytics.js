import React from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

const GlassTooltip = ({ active, payload, label, suffix = '' }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg px-3 py-2 text-sm">
      <p className="text-[#A1A1AA] text-xs">{label}</p>
      <p className="font-mono text-accent font-semibold">{payload[0].value}{suffix}</p>
    </div>
  );
};

function MetricCard({ label, value, positive }) {
  return (
    <div className="bg-white/[0.03] border border-white/5 rounded-lg p-3">
      <div className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] mb-1">{label}</div>
      <div className={`font-mono text-lg font-bold ${positive === undefined ? 'text-white' : positive ? 'text-positive' : 'text-negative'}`}>
        {value}
      </div>
    </div>
  );
}

export default function RiskAnalytics({ analytics }) {
  if (!analytics) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="bg-bg-card border border-white/5 rounded-xl p-5"
      data-testid="risk-analytics-panel"
    >
      <h3 className="font-heading text-sm font-semibold mb-4 text-white">Risk & Analytics</h3>

      {/* Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <MetricCard label="Sharpe Ratio" value={analytics.sharpe_ratio?.toFixed(2) || '0'} positive={analytics.sharpe_ratio > 0} />
        <MetricCard label="Sortino Ratio" value={analytics.sortino_ratio?.toFixed(2) || '0'} positive={analytics.sortino_ratio > 0} />
        <MetricCard label="Ann. Volatility" value={`${analytics.annualized_volatility?.toFixed(1) || '0'}%`} />
        <MetricCard label="Max Drawdown" value={`${analytics.max_drawdown?.toFixed(1) || '0'}%`} positive={false} />
        <MetricCard label="VaR 95%" value={`${analytics.var_95?.toFixed(2) || '0'}%`} positive={false} />
        <MetricCard label="CVaR" value={`${analytics.cvar_95?.toFixed(2) || '0'}%`} positive={false} />
        <MetricCard label="Win Rate" value={`${analytics.win_rate?.toFixed(1) || '0'}%`} positive={analytics.win_rate > 50} />
        <MetricCard label="Profit Factor" value={analytics.profit_factor?.toFixed(2) || '0'} positive={analytics.profit_factor > 1} />
      </div>

      {/* 4 Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Drawdown Curve */}
        <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4" data-testid="drawdown-chart">
          <h4 className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] mb-3">Drawdown Curve</h4>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.drawdown_curve || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip content={<GlassTooltip suffix="%" />} />
                <defs>
                  <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="drawdown" stroke="#EF4444" strokeWidth={1.5} fill="url(#ddGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Return Distribution */}
        <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4" data-testid="return-distribution-chart">
          <h4 className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] mb-3">Return Distribution</h4>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.return_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="range" tick={{ fontSize: 8, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <Tooltip content={<GlassTooltip />} />
                <Bar dataKey="count" fill="#8B5CF6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Rolling Volatility */}
        <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4" data-testid="rolling-volatility-chart">
          <h4 className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] mb-3">Rolling Volatility (20d)</h4>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.rolling_volatility || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip content={<GlassTooltip suffix="%" />} />
                <Line type="monotone" dataKey="volatility" stroke="#F59E0B" strokeWidth={1.5} dot={false} style={{ filter: 'drop-shadow(0 0 4px rgba(245,158,11,0.5))' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Returns */}
        <div className="bg-white/[0.02] border border-white/5 rounded-lg p-4" data-testid="daily-returns-chart">
          <h4 className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] mb-3">Daily Returns</h4>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.daily_returns || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#A1A1AA' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
                <Tooltip content={<GlassTooltip suffix="%" />} />
                <Bar dataKey="return" fill="#00F0FF" radius={[2, 2, 0, 0]}>
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
