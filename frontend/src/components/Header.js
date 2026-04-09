import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { CurrencyBtc, SignOut, Plus, ArrowsClockwise, CloudArrowDown, FileArrowUp } from '@phosphor-icons/react';

export default function Header({ onAddCrypto, onAddStock, onImportExchange, onImportCSV, onRefreshPrices, refreshing }) {
  const { user, logout } = useAuth();

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="glass sticky top-0 z-50 px-6 py-3"
    >
      <div className="max-w-[1600px] mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
              <CurrencyBtc size={22} weight="bold" className="text-accent" />
            </div>
            <h1 className="font-heading text-xl font-bold tracking-tight">
              Folio<span className="text-accent">Pulse</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            data-testid="refresh-prices-btn"
            onClick={onRefreshPrices}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-transparent border border-white/10 text-white rounded-lg hover:border-accent/50 hover:text-accent transition-all disabled:opacity-50"
            title="Refresh crypto prices"
          >
            <ArrowsClockwise size={16} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            data-testid="add-crypto-btn"
            onClick={onAddCrypto}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-accent text-bg-primary font-bold rounded-lg hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all"
          >
            <Plus size={16} weight="bold" />
            <span className="hidden sm:inline">Crypto</span>
          </button>
          <button
            data-testid="add-stock-btn"
            onClick={onAddStock}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-transparent border border-white/10 text-white rounded-lg hover:border-accent/50 hover:text-accent transition-all"
          >
            <Plus size={16} weight="bold" />
            <span className="hidden sm:inline">Stock</span>
          </button>
          <button
            data-testid="import-exchange-btn"
            onClick={onImportExchange}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-transparent border border-white/10 text-white rounded-lg hover:border-accent/50 hover:text-accent transition-all"
          >
            <CloudArrowDown size={16} />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            data-testid="import-csv-btn"
            onClick={onImportCSV}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-transparent border border-white/10 text-white rounded-lg hover:border-accent/50 hover:text-accent transition-all"
          >
            <FileArrowUp size={16} />
            <span className="hidden sm:inline">CSV</span>
          </button>
          <div className="w-px h-6 bg-white/10 mx-1" />
          <span className="text-[#A1A1AA] text-xs font-body hidden md:inline">{user?.email}</span>
          <button
            data-testid="logout-btn"
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#A1A1AA] hover:text-negative transition-colors"
            title="Sign out"
          >
            <SignOut size={16} />
          </button>
        </div>
      </div>
    </motion.header>
  );
}
