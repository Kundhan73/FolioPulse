import React from 'react';
import { motion } from 'framer-motion';
import { Wallet, TrendUp, TrendDown, Clock, Cube } from '@phosphor-icons/react';

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } }
};
const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 25 } }
};

function formatCurrency(val) {
  if (val === undefined || val === null) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
}

export default function SummaryCards({ dashboard, change24h }) {
  const cards = [
    {
      label: 'TOTAL VALUE',
      value: formatCurrency(dashboard?.total_value),
      icon: <Wallet size={20} weight="duotone" />,
      color: 'text-accent'
    },
    {
      label: 'TOTAL P&L',
      value: formatCurrency(dashboard?.pnl),
      sub: dashboard?.pnl_pct !== undefined ? `${dashboard.pnl_pct >= 0 ? '+' : ''}${dashboard.pnl_pct.toFixed(2)}%` : '',
      icon: dashboard?.pnl >= 0 ? <TrendUp size={20} weight="duotone" /> : <TrendDown size={20} weight="duotone" />,
      color: dashboard?.pnl >= 0 ? 'text-positive' : 'text-negative'
    },
    {
      label: '24H CHANGE',
      value: change24h !== undefined ? `${change24h >= 0 ? '+' : ''}${change24h.toFixed(2)}%` : '0.00%',
      icon: <Clock size={20} weight="duotone" />,
      color: (change24h || 0) >= 0 ? 'text-positive' : 'text-negative'
    },
    {
      label: 'ASSETS',
      value: dashboard?.asset_count || 0,
      icon: <Cube size={20} weight="duotone" />,
      color: 'text-accent'
    }
  ];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, i) => (
        <motion.div
          key={i}
          variants={item}
          className="bg-bg-card border border-white/5 rounded-xl p-5 hover:-translate-y-1 hover:shadow-[0_0_15px_rgba(0,240,255,0.1)] hover:border-accent/30 transition-all duration-300"
          data-testid={`summary-card-${i}`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs tracking-[0.2em] uppercase text-[#A1A1AA]">{card.label}</span>
            <span className={card.color}>{card.icon}</span>
          </div>
          <div className={`font-mono text-2xl font-bold ${card.color}`}>
            {card.value}
          </div>
          {card.sub && (
            <div className={`font-mono text-sm mt-1 ${dashboard?.pnl >= 0 ? 'text-positive' : 'text-negative'}`}>
              {card.sub}
            </div>
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}
