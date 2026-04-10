# FolioPulse 📊

> A sleek, real-time crypto & stock portfolio tracker with risk analytics, price alerts, and multi-exchange import — built with a dark neon dashboard aesthetic.

---

## ✨ Features

- **Portfolio Dashboard** — Track your entire crypto and stock portfolio in one place with live P&L, allocation breakdowns, and net worth snapshots.
- **Real-Time Prices** — Live crypto prices (BTC, ETH, and more) and stock quotes with auto-refresh.
- **Risk Analytics** — Portfolio diversification scores, volatility metrics, and asset correlation data.
- **BTC Benchmark** — Compare your portfolio performance against Bitcoin over configurable time windows.
- **Price Alerts** — Set threshold-based alerts for any asset; get notified when targets are hit.
- **Exchange Import** — Connect directly to Coinbase, Binance, or Kraken via API keys to auto-sync holdings.
- **CSV Import** — Import transaction history from Coinbase-format CSVs.
- **Portfolio Snapshots** — Save timestamped snapshots to track historical net worth over time.
- **JWT Authentication** — Secure user registration, login, and session management.
- **Dark Neon UI** — Glassmorphism modals, neon-glow charts, and a dense "control room" grid layout.

---

## 🛠 Tech Stack

| Layer      | Technology                                           |
|------------|------------------------------------------------------|
| Frontend   | React, Tailwind CSS, Recharts, Framer Motion, Shadcn |
| Backend    | Node.js (Express)                                    |
| Auth       | JWT (JSON Web Tokens)                                |
| Testing    | Python (`requests`) — `backend_test.py`              |
| Fonts      | Unbounded, IBM Plex Sans, JetBrains Mono             |
| Icons      | Phosphor Icons, React Icons (SI)                     |

---

## 📁 Project Structure

```
FolioPulse/
├── backend/              # Node.js/Express API server
├── frontend/             # React app
├── memory/               # Persistent agent memory / state
├── tests/                # Test suites
├── backend_test.py       # Python API test runner
├── backend_test_results.json
└── design_guidelines.json
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 18
- Python ≥ 3.9 (for running API tests)
- npm or yarn

### Installation

```bash
# Clone the repo
git clone https://github.com/Kundhan73/FolioPulse.git
cd FolioPulse
```

#### Backend

```bash
cd backend
npm install
npm start
```

The API server will start on `http://localhost:8001` by default.

#### Frontend

```bash
cd frontend
npm install
npm start
```

The React app will start on `http://localhost:3000`.

## 🧪 Running Tests

FolioPulse includes a comprehensive Python API test suite covering auth, CRUD, pricing, analytics, alerts, CSV import, and exchange integration.

```bash
# Install dependencies
pip install requests

# Run the test suite
python backend_test.py
```

Test results are saved to `backend_test_results.json` with a full pass/fail summary and timestamps.

---

## 🎨 Design System

FolioPulse uses a bespoke dark neon design system defined in `design_guidelines.json`.

| Token            | Value                        |
|------------------|------------------------------|
| Background       | `#050505`                    |
| Card Surface     | `#0A0A0B`                    |
| Accent (Neon)    | `#00F0FF`                    |
| Positive         | `#10B981`                    |
| Negative         | `#EF4444`                    |
| Heading Font     | Unbounded                    |
| Body Font        | IBM Plex Sans                |
| Numbers Font     | JetBrains Mono               |

Cards use a flat solid surface; modals and the header use Glassmorphism (`backdrop-blur`). Charts have neon glow via SVG drop-shadow filters. All interactive elements include `data-testid` attributes for testability.

---

## 📦 CSV Import Format

FolioPulse supports Coinbase-style CSV transaction exports. The expected columns are:

```
Timestamp, Transaction Type, Asset, Quantity Transacted,
Spot Price Currency, Spot Price at Transaction, Subtotal, Total, Fees, Notes
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to open a pull request or file an issue.

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push to the branch: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 📄 License

This project is open source. See the [LICENSE](LICENSE) file for details.

---

<p align="center">Built by <a href="https://github.com/Kundhan73">Kundhan</a></p>
