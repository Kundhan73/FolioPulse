import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Pencil, Trash, CaretUp, CaretDown } from '@phosphor-icons/react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';
import { toast } from 'sonner';

function formatCurrency(val) {
  if (val === undefined || val === null || isNaN(val)) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(val);
}

export default function HoldingsTable({ holdings, onRefresh }) {
  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deleting, setDeleting] = useState(null);

  const handleDelete = async (id) => {
    setDeleting(id);
    try {
      await api.deleteHolding(id);
      toast.success('Holding deleted');
      onRefresh();
    } catch {
      toast.error('Failed to delete');
    }
    setDeleting(null);
  };

  const handleEdit = (h) => {
    setEditItem(h);
    setEditForm({ quantity: h.quantity, average_cost: h.average_cost, current_price: h.current_price, name: h.name });
  };

  const handleSaveEdit = async () => {
    try {
      await api.updateHolding(editItem.id, editForm);
      toast.success('Holding updated');
      setEditItem(null);
      onRefresh();
    } catch {
      toast.error('Failed to update');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45 }}
      className="bg-bg-card border border-white/5 rounded-xl p-5"
      data-testid="holdings-table"
    >
      <h3 className="font-heading text-sm font-semibold mb-4 text-white">Holdings</h3>

      {(!holdings || holdings.length === 0) ? (
        <p className="text-[#A1A1AA] text-sm text-center py-8">No holdings yet. Add crypto or stocks to get started.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase">Asset</TableHead>
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase text-right">Price</TableHead>
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase text-right">Qty</TableHead>
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase text-right">Value</TableHead>
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase text-right">P&L</TableHead>
                <TableHead className="text-[#A1A1AA] text-xs tracking-wider uppercase text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {holdings.map((h, i) => {
                const value = (h.quantity || 0) * (h.current_price || 0);
                const cost = (h.quantity || 0) * (h.average_cost || 0);
                const pnl = value - cost;
                const pnlPct = cost > 0 ? ((pnl / cost) * 100) : 0;
                const isPositive = pnl >= 0;
                return (
                  <TableRow key={h.id || i} className="border-white/5 hover:bg-white/[0.02]" data-testid={`holding-row-${i}`}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${h.asset_type === 'crypto' ? 'bg-accent/10 text-accent' : 'bg-purple-500/10 text-purple-400'}`}>
                          {h.asset_type === 'crypto' ? 'C' : 'S'}
                        </span>
                        <div>
                          <div className="text-white text-sm font-medium">{h.symbol}</div>
                          <div className="text-[#A1A1AA] text-xs">{h.name}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-white">{formatCurrency(h.current_price)}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-[#A1A1AA]">{h.quantity?.toFixed(4)}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-white">{formatCurrency(value)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isPositive ? <CaretUp size={12} className="text-positive" weight="fill" /> : <CaretDown size={12} className="text-negative" weight="fill" />}
                        <span className={`font-mono text-sm ${isPositive ? 'text-positive' : 'text-negative'}`}>
                          {formatCurrency(Math.abs(pnl))}
                        </span>
                        <span className={`font-mono text-xs ${isPositive ? 'text-positive/70' : 'text-negative/70'}`}>
                          ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(1)}%)
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          data-testid={`edit-holding-${i}`}
                          onClick={() => handleEdit(h)}
                          className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-accent hover:bg-accent/10 transition-all"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          data-testid={`delete-holding-${i}`}
                          onClick={() => handleDelete(h.id)}
                          disabled={deleting === h.id}
                          className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-negative hover:bg-negative/10 transition-all disabled:opacity-50"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Edit Modal */}
      <Dialog open={!!editItem} onOpenChange={() => setEditItem(null)}>
        <DialogContent className="glass border-white/10 bg-bg-card text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">Edit {editItem?.symbol}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Quantity</label>
              <input
                data-testid="edit-quantity-input"
                type="number"
                step="any"
                value={editForm.quantity || ''}
                onChange={(e) => setEditForm({ ...editForm, quantity: parseFloat(e.target.value) || 0 })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Average Cost</label>
              <input
                data-testid="edit-avg-cost-input"
                type="number"
                step="any"
                value={editForm.average_cost || ''}
                onChange={(e) => setEditForm({ ...editForm, average_cost: parseFloat(e.target.value) || 0 })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs tracking-[0.15em] uppercase text-[#A1A1AA] block mb-1">Current Price</label>
              <input
                data-testid="edit-price-input"
                type="number"
                step="any"
                value={editForm.current_price || ''}
                onChange={(e) => setEditForm({ ...editForm, current_price: parseFloat(e.target.value) || 0 })}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono focus:ring-2 focus:ring-accent/50 focus:outline-none"
              />
            </div>
            <button
              data-testid="save-edit-btn"
              onClick={handleSaveEdit}
              className="w-full bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all mt-2"
            >
              Save Changes
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
