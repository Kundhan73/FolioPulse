import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MagnifyingGlass } from '@phosphor-icons/react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function AddStockModal({ open, onClose, onRefresh }) {
  const [form, setForm] = useState({ symbol: '', name: '', quantity: '', average_cost: '', current_price: '' });
  const [adding, setAdding] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);

  const handleFetchPrice = async () => {
    if (!form.symbol) return;
    setFetchingPrice(true);
    try {
      const { data } = await api.getStockPrices(form.symbol.toUpperCase());
      const price = data.prices?.[form.symbol.toUpperCase()]?.price;
      if (price && price > 0) {
        setForm(prev => ({ ...prev, current_price: price.toString() }));
        toast.success(`Fetched ${form.symbol.toUpperCase()} price: $${price}`);
      } else {
        toast.error('Could not find price for this symbol');
      }
    } catch {
      toast.error('Failed to fetch stock price');
    }
    setFetchingPrice(false);
  };

  const handleAdd = async () => {
    if (!form.symbol || !form.quantity) return;
    setAdding(true);
    try {
      await api.addHolding({
        asset_type: 'stock',
        symbol: form.symbol.toUpperCase(),
        name: form.name || form.symbol.toUpperCase(),
        quantity: parseFloat(form.quantity),
        average_cost: parseFloat(form.average_cost) || 0,
        current_price: parseFloat(form.current_price) || 0
      });
      toast.success(`Added ${form.symbol.toUpperCase()}`);
      setForm({ symbol: '', name: '', quantity: '', average_cost: '', current_price: '' });
      onRefresh();
      onClose();
    } catch {
      toast.error('Failed to add stock');
    }
    setAdding(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="glass border-white/10 bg-bg-card text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">Add Stock</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Symbol</label>
              <input
                data-testid="stock-symbol-input"
                type="text"
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="AAPL"
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Name</label>
              <input
                data-testid="stock-name-input"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="Apple Inc"
              />
            </div>
          </div>
          <div>
            <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Quantity</label>
            <input
              data-testid="stock-quantity-input"
              type="number"
              step="any"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
              placeholder="10"
            />
          </div>
          <div>
            <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Avg Cost ($)</label>
            <input
              data-testid="stock-avg-cost-input"
              type="number"
              step="any"
              value={form.average_cost}
              onChange={(e) => setForm({ ...form, average_cost: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
              placeholder="150.00"
            />
          </div>
          <div>
            <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Current Price ($)</label>
            <div className="flex gap-2">
              <input
                data-testid="stock-current-price-input"
                type="number"
                step="any"
                value={form.current_price}
                onChange={(e) => setForm({ ...form, current_price: e.target.value })}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="175.00"
              />
              <button
                data-testid="fetch-stock-price-btn"
                onClick={handleFetchPrice}
                disabled={!form.symbol || fetchingPrice}
                className="px-3 py-2 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-lg hover:bg-accent/20 transition-all disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
              >
                <MagnifyingGlass size={14} />
                {fetchingPrice ? 'Fetching...' : 'Live Price'}
              </button>
            </div>
          </div>
          <button
            data-testid="confirm-add-stock-btn"
            onClick={handleAdd}
            disabled={adding || !form.symbol || !form.quantity}
            className="w-full bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all disabled:opacity-50 mt-2"
          >
            {adding ? 'Adding...' : 'Add Stock'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
