import React from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#00F0FF', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#6366F1', '#F472B6', '#34D399', '#FBBF24', '#A78BFA'];

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="glass rounded-lg px-3 py-2 text-sm">
      <p className="text-white font-medium">{d.symbol}</p>
      <p className="font-mono text-accent">{d.percentage.toFixed(1)}%</p>
    </div>
  );
};

export default function AllocationChart({ allocation }) {
  const data = allocation?.length > 0 ? allocation.filter(a => a.percentage > 0) : [];

  if (data.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="bg-bg-card border border-white/5 rounded-xl p-5 flex items-center justify-center"
        data-testid="allocation-chart"
      >
        <p className="text-[#A1A1AA] text-sm">Add assets to see allocation</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35 }}
      className="bg-bg-card border border-white/5 rounded-xl p-5"
      data-testid="allocation-chart"
    >
      <h3 className="font-heading text-sm font-semibold mb-4 text-white">Allocation</h3>
      <div className="flex items-center gap-4">
        <div className="h-[200px] w-[200px] flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                dataKey="percentage"
                nameKey="symbol"
                strokeWidth={0}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 space-y-1.5 overflow-auto max-h-[200px]">
          {data.map((item, i) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="text-white font-medium">{item.symbol}</span>
              </div>
              <span className="font-mono text-[#A1A1AA]">{item.percentage.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
