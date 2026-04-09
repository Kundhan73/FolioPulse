import React, { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FileArrowUp, File, X } from '@phosphor-icons/react';
import api from '@/lib/api';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

function formatCurrency(val) {
  if (!val || isNaN(val)) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
}

export default function CSVImportModal({ open, onClose, onRefresh }) {
  const [step, setStep] = useState('upload');
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [preview, setPreview] = useState([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef(null);

  const reset = () => {
    setStep('upload');
    setFile(null);
    setPreview([]);
  };

  const handleFileSelect = (e) => {
    const selected = e.target.files?.[0];
    if (selected && selected.name.endsWith('.csv')) {
      setFile(selected);
    } else {
      toast.error('Please select a CSV file');
    }
  };

  const handleParse = async () => {
    if (!file) return;
    setParsing(true);
    try {
      const { data } = await api.importCSV(file);
      if (data.holdings?.length > 0) {
        setPreview(data.holdings);
        setStep('preview');
      } else {
        toast.info('No holdings found in this CSV. Make sure it\'s a Coinbase transaction history export.');
      }
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to parse CSV');
    }
    setParsing(false);
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      await api.bulkAddHoldings(preview);
      toast.success(`Imported ${preview.length} assets from Coinbase CSV`);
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
            {step === 'upload' ? 'Import Coinbase CSV' : 'Preview Import'}
          </DialogTitle>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-4 mt-4">
            <p className="text-[#A1A1AA] text-sm">
              Upload your Coinbase transaction history CSV. Go to Coinbase &rarr; Taxes &rarr; Download CSV.
            </p>

            <div
              className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center hover:border-accent/30 transition-colors cursor-pointer"
              onClick={() => fileRef.current?.click()}
              data-testid="csv-drop-zone"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="csv-file-input"
              />
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <File size={24} className="text-accent" weight="duotone" />
                  <div className="text-left">
                    <p className="text-white text-sm font-medium">{file.name}</p>
                    <p className="text-[#A1A1AA] text-xs">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                    className="text-[#A1A1AA] hover:text-white ml-2"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <FileArrowUp size={32} className="text-[#A1A1AA] mx-auto mb-3" />
                  <p className="text-white text-sm font-medium">Click to select CSV file</p>
                  <p className="text-[#A1A1AA] text-xs mt-1">Coinbase transaction history format</p>
                </>
              )}
            </div>

            <button
              data-testid="csv-parse-btn"
              onClick={handleParse}
              disabled={!file || parsing}
              className="w-full bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 hover:shadow-[0_0_20px_rgba(0,240,255,0.4)] transition-all disabled:opacity-50"
            >
              {parsing ? 'Parsing...' : 'Parse CSV'}
            </button>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 mt-4">
            <p className="text-[#A1A1AA] text-sm">Found {preview.length} assets in your Coinbase CSV:</p>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {preview.map((h, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-lg p-3"
                  data-testid={`csv-preview-${i}`}
                >
                  <div>
                    <span className="text-white font-medium text-sm font-mono">{h.symbol}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm text-white">{h.quantity?.toFixed(6)}</div>
                    <div className="font-mono text-xs text-[#A1A1AA]">
                      Avg: {formatCurrency(h.average_cost)} · Now: {formatCurrency(h.current_price)}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                data-testid="csv-back-btn"
                onClick={() => { setStep('upload'); setPreview([]); }}
                className="flex-1 bg-transparent border border-white/10 text-white py-2.5 rounded-lg hover:border-accent/50 hover:text-accent transition-all"
              >
                Back
              </button>
              <button
                data-testid="csv-confirm-import-btn"
                onClick={handleImport}
                disabled={importing}
                className="flex-1 bg-accent text-bg-primary font-bold py-2.5 rounded-lg hover:bg-accent/80 transition-all disabled:opacity-50"
              >
                {importing ? 'Importing...' : `Import ${preview.length} Assets`}
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
