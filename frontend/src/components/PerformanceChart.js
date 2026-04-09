import React from 'react';
import { motion } from 'framer-motion';
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart } from 'recharts';

function formatCurrency(val) {
  if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `$${(val / 1000).toFixed(1)}K`;
  return `$${val.toFixed(2)}`;
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-lg px-3 py-2 text-sm">
      <p className="text-[#A1A1AA] text-xs">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="font-mono font-semibold" style={{ color: p.color }}>
          {p.name === 'btc_price' ? `BTC: ${formatCurrency(p.value)}` : `Portfolio: ${formatCurrency(p.value)}`}
        </p>
      ))}
    </div>
  );
};

export default function PerformanceChart({ snapshots, btcBenchmark }) {
  // Merge portfolio snapshots with BTC benchmark data by date
  const dateMap = {};
  if (snapshots?.length > 0) {
    snapshots.forEach(s => {
      dateMap[s.date] = { date: s.date, value: s.value };
    });
  }
  if (btcBenchmark?.length > 0) {
    btcBenchmark.forEach(b => {
      if (dateMap[b.date]) {
        dateMap[b.date].btc_price = b.btc_price;
      } else {
        dateMap[b.date] = { date: b.date, value: null, btc_price: b.btc_price };
      }
    });
  }

  let data = Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));
  if (data.length === 0) {
    data = [{ date: 'Today', value: 0 }];
  }

  const hasBTC = data.some(d => d.btc_price > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="bg-bg-card border border-white/5 rounded-xl p-5"
      data-testid="performance-chart"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading text-sm font-semibold text-white">Portfolio Performance</h3>
        {hasBTC && (
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-accent rounded-full" />
              <span className="text-[#A1A1AA]">Portfolio</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#F59E0B] rounded-full" />
              <span className="text-[#A1A1AA]">BTC Benchmark</span>
            </div>
          </div>
        )}
      </div>
      <div className="h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data}>
            <defs>
              <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00F0FF" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00F0FF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#A1A1AA' }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} width={60} />
            {hasBTC && (
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#F59E0B' }} axisLine={false} tickLine={false} tickFormatter={formatCurrency} width={70} />
            )}
            <Tooltip content={<CustomTooltip />} />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="value"
              stroke="#00F0FF"
              strokeWidth={2}
              fill="url(#perfGrad)"
              name="value"
              connectNulls
              style={{ filter: 'drop-shadow(0 0 6px rgba(0, 240, 255, 0.5))' }}
            />
            {hasBTC && (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="btc_price"
                stroke="#F59E0B"
                strokeWidth={1.5}
                dot={false}
                name="btc_price"
                connectNulls
                strokeDasharray="4 2"
                style={{ filter: 'drop-shadow(0 0 4px rgba(245,158,11,0.4))' }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
