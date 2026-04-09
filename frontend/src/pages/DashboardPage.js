import React, { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import SummaryCards from '@/components/SummaryCards';
import PerformanceChart from '@/components/PerformanceChart';
import AllocationChart from '@/components/AllocationChart';
import RiskAnalytics from '@/components/RiskAnalytics';
import HoldingsTable from '@/components/HoldingsTable';
import AddCryptoModal from '@/components/AddCryptoModal';
import AddStockModal from '@/components/AddStockModal';
import ExchangeImportModal from '@/components/ExchangeImportModal';
import CSVImportModal from '@/components/CSVImportModal';
import AlertsBanner from '@/components/AlertsBanner';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [snapshots, setSnapshots] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [btcBenchmark, setBtcBenchmark] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [change24h, setChange24h] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [showCryptoModal, setShowCryptoModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [showExchangeModal, setShowExchangeModal] = useState(false);
  const [showCSVModal, setShowCSVModal] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, snapRes, analyticsRes, btcRes, alertsRes] = await Promise.all([
        api.getDashboard(),
        api.getSnapshots(),
        api.getAnalytics(),
        api.getBtcBenchmark(90),
        api.getAlerts()
      ]);
      setDashboard(dashRes.data);
      setSnapshots(snapRes.data);
      setAnalytics(analyticsRes.data);
      setBtcBenchmark(btcRes.data.benchmark || []);
      setAlerts(alertsRes.data || []);

      // Calculate weighted 24h change from crypto holdings
      const cryptoHoldings = dashRes.data.holdings?.filter(h => h.asset_type === 'crypto') || [];
      if (cryptoHoldings.length > 0) {
        const symbols = [...new Set(cryptoHoldings.map(h => h.symbol))].join(',');
        try {
          const { data: priceData } = await api.getCryptoPrices(symbols);
          const prices = priceData.prices || {};
          let totalValue = 0;
          let weightedChange = 0;
          for (const h of cryptoHoldings) {
            const val = h.quantity * h.current_price;
            totalValue += val;
            weightedChange += val * (prices[h.symbol]?.change_pct_24h || 0);
          }
          setChange24h(totalValue > 0 ? weightedChange / totalValue : 0);
        } catch {}
      }

      // Save daily snapshot & check alerts, backfill if needed
      try {
        await api.saveSnapshot();
        await api.checkAlerts();
        // If fewer than 2 snapshots, backfill historical data for analytics
        if (snapRes.data.length < 2) {
          const backfillRes = await api.backfillSnapshots();
          if (backfillRes.data.count > 0) {
            // Re-fetch snapshots and analytics with new data
            const [newSnaps, newAnalytics] = await Promise.all([
              api.getSnapshots(),
              api.getAnalytics()
            ]);
            setSnapshots(newSnaps.data);
            setAnalytics(newAnalytics.data);
          }
        }
      } catch {}
    } catch (e) {
      console.error('Dashboard load error:', e);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    // Auto-refresh every 60s
    const interval = setInterval(async () => {
      try {
        await api.refreshPrices();
        await loadDashboard();
      } catch {}
    }, 60000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

  const handleRefreshPrices = async () => {
    setRefreshing(true);
    try {
      await api.refreshPrices();
      await loadDashboard();
      toast.success('Prices updated');
    } catch {
      toast.error('Failed to refresh prices');
    }
    setRefreshing(false);
  };

  const handleDismissAlert = async (alertId) => {
    try {
      await api.dismissAlert(alertId);
      setAlerts(prev => prev.filter(a => a.id !== alertId));
    } catch {}
  };

  return (
    <div className="min-h-screen bg-bg-primary">
      <Header
        onAddCrypto={() => setShowCryptoModal(true)}
        onAddStock={() => setShowStockModal(true)}
        onImportExchange={() => setShowExchangeModal(true)}
        onImportCSV={() => setShowCSVModal(true)}
        onRefreshPrices={handleRefreshPrices}
        refreshing={refreshing}
      />

      <main className="max-w-[1600px] mx-auto p-6 space-y-6" data-testid="dashboard-main">
        <AlertsBanner alerts={alerts} onDismiss={handleDismissAlert} />

        <SummaryCards dashboard={dashboard} change24h={change24h} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <PerformanceChart snapshots={snapshots} btcBenchmark={btcBenchmark} />
          </div>
          <div>
            <AllocationChart allocation={dashboard?.allocation} />
          </div>
        </div>

        <RiskAnalytics analytics={analytics} />

        <HoldingsTable holdings={dashboard?.holdings} onRefresh={loadDashboard} />
      </main>

      <AddCryptoModal open={showCryptoModal} onClose={() => setShowCryptoModal(false)} onRefresh={loadDashboard} />
      <AddStockModal open={showStockModal} onClose={() => setShowStockModal(false)} onRefresh={loadDashboard} />
      <ExchangeImportModal open={showExchangeModal} onClose={() => setShowExchangeModal(false)} onRefresh={loadDashboard} />
      <CSVImportModal open={showCSVModal} onClose={() => setShowCSVModal(false)} onRefresh={loadDashboard} />
    </div>
  );
}
