import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SiCoinbase, SiBinance } from 'react-icons/si';
import { Snowflake } from '@phosphor-icons/react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const EXCHANGES = [
  { id: 'coinbase', name: 'Coinbase', icon: <SiCoinbase className="text-[#0052FF]" size={24} />, fields: ['api_key', 'api_secret'] },
  { id: 'binance', name: 'Binance', icon: <SiBinance className="text-[#F0B90B]" size={24} />, fields: ['api_key', 'api_secret'] },
  { id: 'kraken', name: 'Kraken', icon: <Snowflake size={24} className="text-[#5741D9]" weight="duotone" />, fields: ['api_key', 'api_secret'] },
];

function formatCurrency(val) {
  if (!val || isNaN(val)) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
}

export default function ExchangeImportModal({ open, onClose, onRefresh }) {
  const [step, setStep] = useState('select');
  const [selected, setSelected] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [fetching, setFetching] = useState(false);
  const [balances, setBalances] = useState([]);
  const [importing, setImporting] = useState(false);

  const reset = () => {
    setStep('select');
    setSelected(null);
    setApiKey('');
    setApiSecret('');
    setBalances([]);
  };

  const handleFetch = async () => {
    if (!apiKey || !apiSecret) return;
    setFetching(true);
    try {
      const { data } = await api.fetchExchange({
        exchange: selected.id,
        api_key: apiKey,
        api_secret: apiSecret
      });
      setBalances(data.balances || []);
      if (data.balances?.length > 0) {
        setStep('preview');
      } else {
        toast.info('No balances found on this exchange');
      }
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to fetch balances');
    }
    setFetching(false);
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      await api.bulkAddHoldings(balances.map(b => ({
        asset_type: 'crypto',
        symbol: b.symbol,
        name: b.name || b.symbol,
        quantity: b.quantity,
        average_cost: b.current_price || 0,
        current_price: b.current_price || 0
      })));
      toast.success(`Imported ${balances.length} assets from ${selected.name}`);
      onRefresh();
      onClose();
      reset();
    } catch {
      toast.error('Failed to import holdings');
    }
    setImporting(false);
  };

  const handleClose = () => {
    onClose();
    reset();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="glass border-white/10 bg-bg-card text-white max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            {step === 'select' && 'Import from Exchange'}
            {step === 'credentials' && `Connect ${selected?.name}`}
            {step === 'preview' && 'Preview Import'}
          </DialogTitle>
        </DialogHeader>

        {step === 'select' && (
          <div className="grid grid-cols-3 gap-3 mt-4">
            {EXCHANGES.map((ex) => (
              <motion.button
                key={ex.id}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                data-testid={`import-${ex.id}-button`}
                onClick={() => { setSelected(ex); setStep('credentials'); }}
                className="flex flex-col items-center gap-2 p-5 rounded-xl bg-white/[0.03] border border-white/5 hover:border-accent/30 hover:bg-accent/5 transition-all"
              >
                {ex.icon}
                <span className="text-white text-sm font-medium">{ex.name}</span>
              </motion.button>
            ))}
          </div>
        )}

        {step === 'credentials' && (
          <div className="space-y-4 mt-4">
            <div className="flex items-center gap-2 mb-2">
              {selected?.icon}
              <span className="text-white font-medium">{selected?.name}</span>
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">API Key</label>
              <input
                data-testid="exchange-api-key-input"
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-sm focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="Enter your API key"
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">API Secret</label>
              <input
                data-testid="exchange-api-secret-input"
                type="password"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-sm focus:ring-2 focus:ring-accent/50 focus:outline-none"
                placeholder="Enter your API secret"
              />
            </div>
            <p className="text-[#A1A1AA] text-xs">Your keys are used for this request only and are not stored.</p>
            <div className="flex gap-2">
              <button
                data-testid="exchange-back-btn"
                onClick={() => { setStep('select'); setApiKey(''); setApiSecret(''); }}
                className="flex-1 bg-transparent border border-white/10 text-white py-2.5 rounded-lg hover:border-accent/50 hover:text-accent transition-all"
              >
                Back
              </button>
              <button
                data-testid="exchange-fetch-btn"
                onClick={handleFetch}
                disabled={fetching || !apiKey || !apiSecret}
                className="flex-1 bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 transition-all disabled:opacity-50"
              >
                {fetching ? 'Fetching...' : 'Fetch Balances'}
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 mt-4">
            <p className="text-[#A1A1AA] text-sm">Found {balances.length} assets on {selected?.name}:</p>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {balances.map((b, i) => (
                <div key={i} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-lg p-3" data-testid={`preview-balance-${i}`}>
                  <div>
                    <span className="text-white font-medium text-sm">{b.symbol}</span>
                    <span className="text-[#A1A1AA] text-xs ml-2">{b.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm text-white">{b.quantity?.toFixed(4)}</div>
                    <div className="font-mono text-xs text-[#A1A1AA]">{formatCurrency(b.current_price * b.quantity)}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                data-testid="preview-back-btn"
                onClick={() => setStep('credentials')}
                className="flex-1 bg-transparent border border-white/10 text-white py-2.5 rounded-lg hover:border-accent/50 hover:text-accent transition-all"
              >
                Back
              </button>
              <button
                data-testid="confirm-import-btn"
                onClick={handleImport}
                disabled={importing}
                className="flex-1 bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 transition-all disabled:opacity-50"
              >
                {importing ? 'Importing...' : `Import ${balances.length} Assets`}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
