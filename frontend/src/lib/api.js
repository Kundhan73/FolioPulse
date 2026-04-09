import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function getHeaders() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

const api = {
  // Dashboard
  getDashboard: () => axios.get(`${API}/dashboard`, { headers: getHeaders(), withCredentials: true }),
  
  // Holdings
  getHoldings: () => axios.get(`${API}/holdings`, { headers: getHeaders(), withCredentials: true }),
  addHolding: (data) => axios.post(`${API}/holdings`, data, { headers: getHeaders(), withCredentials: true }),
  updateHolding: (id, data) => axios.put(`${API}/holdings/${id}`, data, { headers: getHeaders(), withCredentials: true }),
  deleteHolding: (id) => axios.delete(`${API}/holdings/${id}`, { headers: getHeaders(), withCredentials: true }),
  bulkAddHoldings: (holdings) => axios.post(`${API}/holdings/bulk`, { holdings }, { headers: getHeaders(), withCredentials: true }),
  refreshPrices: () => axios.post(`${API}/holdings/refresh-prices`, {}, { headers: getHeaders(), withCredentials: true }),
  
  // Prices
  getPopularCoins: () => axios.get(`${API}/prices/popular`),
  getCryptoPrices: (symbols) => axios.get(`${API}/prices/crypto?symbols=${symbols}`),
  searchCoins: (query) => axios.get(`${API}/prices/search?query=${query}`),
  
  // Exchange
  fetchExchange: (data) => axios.post(`${API}/exchange/fetch`, data, { headers: getHeaders(), withCredentials: true }),
  
  // Snapshots
  saveSnapshot: () => axios.post(`${API}/snapshots/save`, {}, { headers: getHeaders(), withCredentials: true }),
  getSnapshots: () => axios.get(`${API}/snapshots`, { headers: getHeaders(), withCredentials: true }),
  backfillSnapshots: () => axios.post(`${API}/snapshots/backfill`, {}, { headers: getHeaders(), withCredentials: true }),
  
  // Analytics
  getAnalytics: () => axios.get(`${API}/analytics`, { headers: getHeaders(), withCredentials: true }),

  // Stock prices
  getStockPrices: (symbols) => axios.get(`${API}/prices/stock?symbols=${symbols}`, { headers: getHeaders(), withCredentials: true }),

  // BTC Benchmark
  getBtcBenchmark: (days = 30) => axios.get(`${API}/prices/btc-benchmark?days=${days}`, { headers: getHeaders(), withCredentials: true }),

  // Alerts
  getAlerts: () => axios.get(`${API}/alerts`, { headers: getHeaders(), withCredentials: true }),
  checkAlerts: () => axios.post(`${API}/alerts/check`, {}, { headers: getHeaders(), withCredentials: true }),
  dismissAlert: (alertId) => axios.post(`${API}/alerts/dismiss`, { alert_id: alertId }, { headers: getHeaders(), withCredentials: true }),

  // CSV Import
  importCSV: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('token');
    return axios.post(`${API}/import/csv`, formData, {
      headers: { Authorization: `Bearer ${token}` },
      withCredentials: true
    });
  },
};

export default api;
