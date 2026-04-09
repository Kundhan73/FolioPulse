import React, { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function AddCryptoModal({ open, onClose, onRefresh }) {
  const [popularCoins, setPopularCoins] = useState([]);
  const [prices, setPrices] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedCoin, setSelectedCoin] = useState(null);
  const [quantity, setQuantity] = useState('');
  const [avgCost, setAvgCost] = useState('');
  const [adding, setAdding] = useState(false);

  const loadPopular = useCallback(async () => {
    try {
      const { data: coins } = await api.getPopularCoins();
      setPopularCoins(coins);
      const symbols = coins.map(c => c.symbol).join(',');
      const { data: priceData } = await api.getCryptoPrices(symbols);
      setPrices(priceData.prices || {});
    } catch {}
  }, []);

  useEffect(() => {
    if (open) loadPopular();
  }, [open, loadPopular]);

  const handleSearch = async (q) => {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const { data } = await api.searchCoins(q);
      setSearchResults(data.coins || []);
    } catch {}
    setSearching(false);
  };

  const selectCoin = async (coin) => {
    setSelectedCoin(coin);
    // Try to get price
    try {
      const { data } = await api.getCryptoPrices(coin.symbol);
      const price = data.prices?.[coin.symbol]?.price || 0;
      setAvgCost(price > 0 ? price.toString() : '');
    } catch {}
  };

  const handleAdd = async () => {
    if (!selectedCoin || !quantity) return;
    setAdding(true);
    try {
      const price = prices[selectedCoin.symbol]?.price || parseFloat(avgCost) || 0;
      await api.addHolding({
        asset_type: 'crypto',
        symbol: selectedCoin.symbol,
        name: selectedCoin.name,
        quantity: parseFloat(quantity),
        average_cost: parseFloat(avgCost) || price,
        current_price: price
      });
      toast.success(`Added ${selectedCoin.symbol}`);
      setSelectedCoin(null);
      setQuantity('');
      setAvgCost('');
      onRefresh();
      onClose();
    } catch {
      toast.error('Failed to add holding');
    }
    setAdding(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="glass border-white/10 bg-bg-card text-white max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Add Crypto</DialogTitle>
        </DialogHeader>

        {selectedCoin ? (
          <div className="space-y-4 mt-4">
            <div className="flex items-center justify-between bg-white/5 rounded-lg p-3">
              <div>
                <span className="text-white font-medium">{selectedCoin.symbol}</span>
                <span className="text-[#A1A1AA] text-sm ml-2">{selectedCoin.name}</span>
              </div>
              <button onClick={() => setSelectedCoin(null)} className="text-[#A1A1AA] hover:text-white"><X size={16} /></button>
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Quantity</label>
              <input
                data-testid="crypto-quantity-input"
                type="number"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="0.5"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Avg Cost (USD)</label>
              <input
                data-testid="crypto-avg-cost-input"
                type="number"
                step="any"
                value={avgCost}
                onChange={(e) => setAvgCost(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="Enter avg buy price"
              />
            </div>
            <button
              data-testid="confirm-add-crypto-btn"
              onClick={handleAdd}
              disabled={adding || !quantity}
              className="w-full bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all disabled:opacity-50"
            >
              {adding ? 'Adding...' : 'Add to Portfolio'}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Search */}
            <div className="relative">
              <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A1A1AA]" />
              <input
                data-testid="crypto-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-white text-sm focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="Search any coin..."
              />
            </div>

            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="space-y-1 max-h-[200px] overflow-y-auto">
                {searchResults.map((c, i) => (
                  <button
                    key={c.id || i}
                    data-testid={`search-result-${i}`}
                    onClick={() => selectCoin(c)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-left"
                  >
                    {c.thumb && <img src={c.thumb} alt="" className="w-5 h-5 rounded-full" />}
                    <span className="text-white text-sm font-medium">{c.symbol}</span>
                    <span className="text-[#A1A1AA] text-xs">{c.name}</span>
                    {c.market_cap_rank && <span className="text-[#A1A1AA] text-xs ml-auto">#{c.market_cap_rank}</span>}
                  </button>
                ))}
              </div>
            )}

            {searching && <p className="text-[#A1A1AA] text-xs text-center">Searching...</p>}

            {/* Popular coins grid */}
            {searchResults.length === 0 && (
              <>
                <p className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA]">Popular Coins</p>
                <div className="grid grid-cols-4 gap-2">
                  {popularCoins.map((coin, i) => {
                    const p = prices[coin.symbol];
                    return (
                      <motion.button
                        key={coin.symbol}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.02 }}
                        data-testid={`popular-coin-${coin.symbol}`}
                        onClick={() => selectCoin(coin)}
                        className="flex flex-col items-center gap-1 p-3 rounded-lg bg-white/[0.03] border border-white/5 hover:border-accent/30 hover:bg-accent/5 transition-all text-center"
                      >
                        <span className="text-white text-xs font-bold font-mono">{coin.symbol}</span>
                        {p && <span className="text-[#A1A1AA] text-[10px] font-mono">${p.price?.toFixed(p.price > 1 ? 2 : 4)}</span>}
                      </motion.button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
