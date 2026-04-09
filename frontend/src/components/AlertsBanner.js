import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Warning, X } from '@phosphor-icons/react';
import api from '@/lib/api';

export default function AlertsBanner({ alerts, onDismiss }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="alerts-banner">
      <AnimatePresence>
        {alerts.map((alert) => (
          <motion.div
            key={alert.id}
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            className={`flex items-center justify-between rounded-xl px-5 py-3 border ${
              alert.severity === 'critical'
                ? 'bg-negative/10 border-negative/30 text-negative'
                : 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#F59E0B]'
            }`}
            data-testid={`alert-${alert.id}`}
          >
            <div className="flex items-center gap-3">
              <Warning size={20} weight="fill" />
              <span className="text-sm font-medium">{alert.message}</span>
            </div>
            <button
              data-testid={`dismiss-alert-${alert.id}`}
              onClick={() => onDismiss(alert.id)}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
