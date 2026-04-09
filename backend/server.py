from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os, logging, uuid, secrets, hashlib, hmac, time, base64, urllib.parse
import bcrypt
import jwt
import numpy as np
import httpx
import yfinance as yf
import io
import csv
from fastapi import UploadFile, File

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# JWT Config
JWT_ALGORITHM = "HS256"

def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=72), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def set_auth_cookies(response: Response, access_token: str, refresh_token: str):
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=259200, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

# ----- Pydantic Models -----
class RegisterRequest(BaseModel):
    email: str
    password: str
    name: str = "User"

class LoginRequest(BaseModel):
    email: str
    password: str

class HoldingCreate(BaseModel):
    asset_type: str  # "crypto" or "stock"
    symbol: str
    name: str
    quantity: float
    average_cost: float
    current_price: float = 0

class HoldingUpdate(BaseModel):
    quantity: Optional[float] = None
    average_cost: Optional[float] = None
    current_price: Optional[float] = None
    name: Optional[str] = None

class ExchangeImportRequest(BaseModel):
    exchange: str  # "coinbase", "binance", "kraken"
    api_key: str
    api_secret: str
    passphrase: Optional[str] = None

class ImportHoldingsRequest(BaseModel):
    holdings: List[dict]

class AlertDismissRequest(BaseModel):
    alert_id: str

# ----- AUTH ENDPOINTS -----
@api_router.post("/auth/register")
async def register(req: RegisterRequest, response: Response):
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(req.password),
        "name": req.name,
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"id": user_id, "email": email, "name": req.name, "role": "user", "token": access}

@api_router.post("/auth/login")
async def login(req: LoginRequest, request: Request, response: Response):
    email = req.email.lower().strip()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    # Brute force check
    attempt = await db.login_attempts.find_one({"identifier": identifier}, {"_id": 0})
    if attempt and attempt.get("count", 0) >= 5:
        lockout_until = attempt.get("locked_until")
        if lockout_until and datetime.now(timezone.utc).isoformat() < lockout_until:
            raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
        else:
            await db.login_attempts.delete_one({"identifier": identifier})

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")

    await db.login_attempts.delete_one({"identifier": identifier})
    user_id = str(user["_id"])
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"id": user_id, "email": email, "name": user.get("name", ""), "role": user.get("role", "user"), "token": access}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        new_access = create_access_token(user_id, user["email"])
        set_auth_cookies(response, new_access, token)
        return {"token": new_access}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ----- HOLDINGS CRUD -----
@api_router.get("/holdings")
async def get_holdings(request: Request):
    user = await get_current_user(request)
    holdings = await db.holdings.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    return holdings

@api_router.post("/holdings")
async def add_holding(req: HoldingCreate, request: Request):
    user = await get_current_user(request)
    holding_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "asset_type": req.asset_type,
        "symbol": req.symbol.upper(),
        "name": req.name,
        "quantity": req.quantity,
        "average_cost": req.average_cost,
        "current_price": req.current_price,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.holdings.insert_one(holding_doc)
    holding_doc.pop("_id", None)
    return holding_doc

@api_router.put("/holdings/{holding_id}")
async def update_holding(holding_id: str, req: HoldingUpdate, request: Request):
    user = await get_current_user(request)
    update_data = {k: v for k, v in req.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.holdings.update_one(
        {"id": holding_id, "user_id": user["_id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Holding not found")
    updated = await db.holdings.find_one({"id": holding_id}, {"_id": 0})
    return updated

@api_router.delete("/holdings/{holding_id}")
async def delete_holding(holding_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.holdings.delete_one({"id": holding_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Holding not found")
    return {"message": "Holding deleted"}

@api_router.post("/holdings/bulk")
async def bulk_add_holdings(req: ImportHoldingsRequest, request: Request):
    user = await get_current_user(request)
    added = []
    for h in req.holdings:
        holding_doc = {
            "id": str(uuid.uuid4()),
            "user_id": user["_id"],
            "asset_type": h.get("asset_type", "crypto"),
            "symbol": h.get("symbol", "").upper(),
            "name": h.get("name", h.get("symbol", "")),
            "quantity": float(h.get("quantity", 0)),
            "average_cost": float(h.get("average_cost", 0)),
            "current_price": float(h.get("current_price", 0)),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.holdings.insert_one(holding_doc)
        holding_doc.pop("_id", None)
        added.append(holding_doc)
    return added

# ----- PRICE DATA -----
POPULAR_COINS = [
    {"symbol": "BTC", "name": "Bitcoin"}, {"symbol": "ETH", "name": "Ethereum"},
    {"symbol": "BNB", "name": "Binance Coin"}, {"symbol": "SOL", "name": "Solana"},
    {"symbol": "XRP", "name": "Ripple"}, {"symbol": "ADA", "name": "Cardano"},
    {"symbol": "DOGE", "name": "Dogecoin"}, {"symbol": "AVAX", "name": "Avalanche"},
    {"symbol": "DOT", "name": "Polkadot"}, {"symbol": "MATIC", "name": "Polygon"},
    {"symbol": "LINK", "name": "Chainlink"}, {"symbol": "UNI", "name": "Uniswap"},
    {"symbol": "ATOM", "name": "Cosmos"}, {"symbol": "LTC", "name": "Litecoin"},
    {"symbol": "FIL", "name": "Filecoin"}, {"symbol": "NEAR", "name": "NEAR Protocol"},
    {"symbol": "APT", "name": "Aptos"}, {"symbol": "OP", "name": "Optimism"},
    {"symbol": "ARB", "name": "Arbitrum"}, {"symbol": "SHIB", "name": "Shiba Inu"}
]

@api_router.get("/prices/popular")
async def get_popular_coins():
    return POPULAR_COINS

@api_router.get("/prices/crypto")
async def get_crypto_prices(symbols: str = "BTC,ETH"):
    """Fetch live crypto prices from CryptoCompare"""
    try:
        async with httpx.AsyncClient(timeout=15) as client_http:
            url = f"https://min-api.cryptocompare.com/data/pricemultifull?fsyms={symbols}&tsyms=USD"
            resp = await client_http.get(url)
            data = resp.json()
        if "RAW" not in data:
            return {"prices": {}}
        prices = {}
        for sym, info in data["RAW"].items():
            usd = info.get("USD", {})
            prices[sym] = {
                "price": usd.get("PRICE", 0),
                "change_24h": usd.get("CHANGE24HOUR", 0),
                "change_pct_24h": usd.get("CHANGEPCT24HOUR", 0),
                "market_cap": usd.get("MKTCAP", 0),
                "volume_24h": usd.get("TOTALVOLUME24HTO", 0),
                "high_24h": usd.get("HIGH24HOUR", 0),
                "low_24h": usd.get("LOW24HOUR", 0),
                "image": "https://www.cryptocompare.com" + usd.get("IMAGEURL", "")
            }
        return {"prices": prices}
    except Exception as e:
        logger.error(f"CryptoCompare error: {e}")
        return {"prices": {}}

@api_router.get("/prices/search")
async def search_coins(query: str = ""):
    """Search coins via CoinGecko"""
    if not query or len(query) < 2:
        return {"coins": []}
    try:
        async with httpx.AsyncClient(timeout=10) as client_http:
            url = f"https://api.coingecko.com/api/v3/search?query={query}"
            resp = await client_http.get(url)
            data = resp.json()
        coins = []
        for c in data.get("coins", [])[:20]:
            coins.append({
                "id": c.get("id", ""),
                "symbol": c.get("symbol", "").upper(),
                "name": c.get("name", ""),
                "thumb": c.get("thumb", ""),
                "market_cap_rank": c.get("market_cap_rank")
            })
        return {"coins": coins}
    except Exception as e:
        logger.error(f"CoinGecko search error: {e}")
        return {"coins": []}

# ----- STOCK PRICES (yfinance) -----
@api_router.get("/prices/stock")
async def get_stock_prices(symbols: str = "AAPL"):
    """Fetch live stock prices from Yahoo Finance"""
    import asyncio
    sym_list = [s.strip().upper() for s in symbols.split(",") if s.strip()]
    if not sym_list:
        return {"prices": {}}
    try:
        def _fetch():
            results = {}
            for sym in sym_list:
                try:
                    ticker = yf.Ticker(sym)
                    info = ticker.fast_info
                    last_price = float(info.last_price) if hasattr(info, 'last_price') else 0
                    prev_close = float(info.previous_close) if hasattr(info, 'previous_close') else last_price
                    change = last_price - prev_close
                    change_pct = (change / prev_close * 100) if prev_close > 0 else 0
                    results[sym] = {
                        "price": round(last_price, 2),
                        "change": round(change, 2),
                        "change_pct": round(change_pct, 2),
                        "prev_close": round(prev_close, 2),
                        "market_cap": float(info.market_cap) if hasattr(info, 'market_cap') else 0,
                    }
                except Exception as e:
                    logger.warning(f"yfinance error for {sym}: {e}")
                    results[sym] = {"price": 0, "change": 0, "change_pct": 0, "prev_close": 0, "market_cap": 0}
            return results
        prices = await asyncio.get_event_loop().run_in_executor(None, _fetch)
        return {"prices": prices}
    except Exception as e:
        logger.error(f"Stock price error: {e}")
        return {"prices": {}}

# ----- BTC BENCHMARK -----
@api_router.get("/prices/btc-benchmark")
async def get_btc_benchmark(days: int = 30):
    """Fetch BTC historical daily prices from CryptoCompare for benchmark overlay"""
    try:
        async with httpx.AsyncClient(timeout=15) as client_http:
            url = f"https://min-api.cryptocompare.com/data/v2/histoday?fsym=BTC&tsym=USD&limit={days}"
            resp = await client_http.get(url)
            data = resp.json()
        points = data.get("Data", {}).get("Data", [])
        if not points:
            return {"benchmark": []}
        # Normalize to percentage change from first point
        first_price = points[0].get("close", 1) or 1
        benchmark = []
        for p in points:
            ts = p.get("time", 0)
            date = datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")
            close = p.get("close", 0)
            pct_change = ((close - first_price) / first_price) * 100
            benchmark.append({"date": date, "btc_price": round(close, 2), "btc_change_pct": round(pct_change, 2)})
        return {"benchmark": benchmark}
    except Exception as e:
        logger.error(f"BTC benchmark error: {e}")
        return {"benchmark": []}

# ----- ALERTS -----
@api_router.get("/alerts")
async def get_alerts(request: Request):
    user = await get_current_user(request)
    alerts = await db.alerts.find(
        {"user_id": user["_id"], "dismissed": {"$ne": True}},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    return alerts

@api_router.post("/alerts/check")
async def check_alerts(request: Request):
    """Check for portfolio drop alerts (>10% daily drop)"""
    user = await get_current_user(request)
    snapshots = await db.snapshots.find(
        {"user_id": user["_id"]}, {"_id": 0}
    ).sort("date", -1).to_list(2)

    alerts_created = []
    if len(snapshots) >= 2:
        today_val = snapshots[0].get("value", 0)
        prev_val = snapshots[1].get("value", 0)
        if prev_val > 0:
            daily_change_pct = ((today_val - prev_val) / prev_val) * 100
            if daily_change_pct <= -10:
                alert_id = str(uuid.uuid4())
                alert_doc = {
                    "id": alert_id,
                    "user_id": user["_id"],
                    "type": "portfolio_drop",
                    "severity": "critical",
                    "message": f"Portfolio dropped {abs(daily_change_pct):.1f}% today (${prev_val:,.2f} -> ${today_val:,.2f})",
                    "change_pct": round(daily_change_pct, 2),
                    "dismissed": False,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                # Don't create duplicate alerts for same day
                today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
                existing = await db.alerts.find_one({
                    "user_id": user["_id"],
                    "type": "portfolio_drop",
                    "created_at": {"$regex": f"^{today}"}
                })
                if not existing:
                    await db.alerts.insert_one(alert_doc)
                    alert_doc.pop("_id", None)
                    alerts_created.append(alert_doc)
    return {"alerts": alerts_created}

@api_router.post("/alerts/dismiss")
async def dismiss_alert(req: AlertDismissRequest, request: Request):
    user = await get_current_user(request)
    await db.alerts.update_one(
        {"id": req.alert_id, "user_id": user["_id"]},
        {"$set": {"dismissed": True}}
    )
    return {"message": "Alert dismissed"}

# ----- CSV IMPORT (Coinbase) -----
@api_router.post("/import/csv")
async def import_coinbase_csv(file: UploadFile = File(...), request: Request = None):
    user = await get_current_user(request)
    content = await file.read()
    text = content.decode("utf-8")
    # Coinbase CSVs start with metadata rows, find the header row
    lines = text.strip().split("\n")
    header_idx = -1
    for i, line in enumerate(lines):
        lower = line.lower()
        if "timestamp" in lower and "asset" in lower:
            header_idx = i
            break
        if "transaction type" in lower or "asset" in lower:
            header_idx = i
            break
    if header_idx == -1:
        # Fallback: try to find any CSV-like header
        for i, line in enumerate(lines):
            if "," in line and any(kw in line.lower() for kw in ["quantity", "amount", "asset", "symbol"]):
                header_idx = i
                break
    if header_idx == -1:
        raise HTTPException(status_code=400, detail="Could not find CSV header. Expected Coinbase transaction history format.")

    csv_text = "\n".join(lines[header_idx:])
    reader = csv.DictReader(io.StringIO(csv_text))

    # Aggregate trades by asset
    holdings_map = {}
    for row in reader:
        # Coinbase CSV columns: Timestamp, Transaction Type, Asset, Quantity Transacted, Spot Price Currency, Spot Price at Transaction, Subtotal, Total, Fees, Notes
        asset = row.get("Asset", row.get("asset", row.get("Symbol", ""))).strip().upper()
        tx_type = row.get("Transaction Type", row.get("transaction type", row.get("Type", ""))).strip().lower()
        quantity_str = row.get("Quantity Transacted", row.get("quantity transacted", row.get("Quantity", row.get("quantity", "0"))))
        spot_price_str = row.get("Spot Price at Transaction", row.get("spot price at transaction", row.get("Spot Price", row.get("Price", "0"))))
        subtotal_str = row.get("Subtotal", row.get("subtotal", row.get("Total", "0")))

        # Clean numeric values
        def clean_num(s):
            if not s:
                return 0.0
            return float(str(s).replace(",", "").replace("$", "").replace('"', '').strip() or "0")

        quantity = clean_num(quantity_str)
        spot_price = clean_num(spot_price_str)
        subtotal = clean_num(subtotal_str)

        if not asset or quantity <= 0:
            continue

        # Only process buys/receives (not sells/sends)
        if tx_type in ("buy", "receive", "staking income", "rewards income", "earn", "advanced trade buy", "learning reward"):
            if asset not in holdings_map:
                holdings_map[asset] = {"symbol": asset, "total_quantity": 0, "total_cost": 0}
            holdings_map[asset]["total_quantity"] += quantity
            holdings_map[asset]["total_cost"] += subtotal if subtotal > 0 else (quantity * spot_price)
        elif tx_type in ("sell", "send", "advanced trade sell"):
            if asset in holdings_map:
                holdings_map[asset]["total_quantity"] -= quantity
                # Don't reduce below 0
                if holdings_map[asset]["total_quantity"] < 0:
                    holdings_map[asset]["total_quantity"] = 0

    # Build preview list
    preview = []
    symbols_to_price = []
    for sym, data in holdings_map.items():
        if data["total_quantity"] > 0.00001:
            avg_cost = data["total_cost"] / data["total_quantity"] if data["total_quantity"] > 0 else 0
            preview.append({
                "symbol": sym,
                "name": sym,
                "quantity": round(data["total_quantity"], 8),
                "average_cost": round(avg_cost, 2),
                "current_price": 0,
                "asset_type": "crypto"
            })
            symbols_to_price.append(sym)

    # Look up current prices
    if symbols_to_price:
        try:
            symbols_str = ",".join(symbols_to_price)
            async with httpx.AsyncClient(timeout=15) as client_http:
                url = f"https://min-api.cryptocompare.com/data/pricemultifull?fsyms={symbols_str}&tsyms=USD"
                resp = await client_http.get(url)
                price_data = resp.json()
            raw = price_data.get("RAW", {})
            for item in preview:
                sym_data = raw.get(item["symbol"], {}).get("USD", {})
                item["current_price"] = sym_data.get("PRICE", 0)
        except Exception as e:
            logger.warning(f"Price lookup error during CSV import: {e}")

    return {"holdings": preview, "count": len(preview)}

# ----- EXCHANGE IMPORTS -----
@api_router.post("/exchange/fetch")
async def fetch_exchange_balances(req: ExchangeImportRequest, request: Request):
    user = await get_current_user(request)
    try:
        if req.exchange == "coinbase":
            balances = await fetch_coinbase(req.api_key, req.api_secret)
        elif req.exchange == "binance":
            balances = await fetch_binance(req.api_key, req.api_secret)
        elif req.exchange == "kraken":
            balances = await fetch_kraken(req.api_key, req.api_secret)
        else:
            raise HTTPException(status_code=400, detail="Unsupported exchange")

        # Filter zero balances and look up prices
        non_zero = [b for b in balances if float(b.get("quantity", 0)) > 0.00001]
        if non_zero:
            symbols = ",".join([b["symbol"] for b in non_zero])
            async with httpx.AsyncClient(timeout=15) as client_http:
                url = f"https://min-api.cryptocompare.com/data/pricemultifull?fsyms={symbols}&tsyms=USD"
                resp = await client_http.get(url)
                price_data = resp.json()
            raw = price_data.get("RAW", {})
            for b in non_zero:
                sym_data = raw.get(b["symbol"], {}).get("USD", {})
                b["current_price"] = sym_data.get("PRICE", 0)
                b["change_24h"] = sym_data.get("CHANGEPCT24HOUR", 0)
        return {"balances": non_zero, "exchange": req.exchange}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Exchange fetch error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch from {req.exchange}: {str(e)}")

async def fetch_coinbase(api_key: str, api_secret: str) -> list:
    timestamp = str(int(time.time()))
    method = "GET"
    path = "/api/v3/brokerage/accounts"
    message = f"{timestamp}{method}{path}"
    signature = hmac.new(api_secret.encode(), message.encode(), hashlib.sha256).hexdigest()
    headers = {
        "CB-ACCESS-KEY": api_key,
        "CB-ACCESS-SIGN": signature,
        "CB-ACCESS-TIMESTAMP": timestamp,
        "Content-Type": "application/json"
    }
    async with httpx.AsyncClient(timeout=15) as c:
        resp = await c.get(f"https://api.coinbase.com{path}", headers=headers)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=f"Coinbase error: {resp.text}")
    data = resp.json()
    balances = []
    for acc in data.get("accounts", []):
        bal = float(acc.get("available_balance", {}).get("value", 0))
        if bal > 0:
            balances.append({
                "symbol": acc.get("currency", ""),
                "name": acc.get("name", acc.get("currency", "")),
                "quantity": bal,
                "average_cost": 0,
                "asset_type": "crypto"
            })
    return balances

async def fetch_binance(api_key: str, api_secret: str) -> list:
    timestamp = str(int(time.time() * 1000))
    query = f"timestamp={timestamp}"
    signature = hmac.new(api_secret.encode(), query.encode(), hashlib.sha256).hexdigest()
    headers = {"X-MBX-APIKEY": api_key}
    url = f"https://api.binance.com/api/v3/account?{query}&signature={signature}"
    async with httpx.AsyncClient(timeout=15) as c:
        resp = await c.get(url, headers=headers)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=f"Binance error: {resp.text}")
    data = resp.json()
    balances = []
    for b in data.get("balances", []):
        free = float(b.get("free", 0))
        locked = float(b.get("locked", 0))
        total = free + locked
        if total > 0:
            balances.append({
                "symbol": b.get("asset", ""),
                "name": b.get("asset", ""),
                "quantity": total,
                "average_cost": 0,
                "asset_type": "crypto"
            })
    return balances

async def fetch_kraken(api_key: str, api_secret: str) -> list:
    url_path = "/0/private/Balance"
    nonce = str(int(time.time() * 1000))
    post_data = f"nonce={nonce}"
    encoded = (nonce + post_data).encode()
    message = url_path.encode() + hashlib.sha256(encoded).digest()
    signature = base64.b64encode(hmac.new(base64.b64decode(api_secret), message, hashlib.sha512).digest()).decode()
    headers = {"API-Key": api_key, "API-Sign": signature, "Content-Type": "application/x-www-form-urlencoded"}
    async with httpx.AsyncClient(timeout=15) as c:
        resp = await c.post(f"https://api.kraken.com{url_path}", headers=headers, content=post_data)
    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=f"Kraken error: {resp.text}")
    data = resp.json()
    if data.get("error"):
        raise HTTPException(status_code=400, detail=f"Kraken: {data['error']}")
    balances = []
    kraken_map = {"XXBT": "BTC", "XETH": "ETH", "XXRP": "XRP", "XLTC": "LTC", "XXDG": "DOGE", "XSOL": "SOL", "XXLM": "XLM", "ZUSD": "USD", "ZEUR": "EUR"}
    for asset, amount in data.get("result", {}).items():
        amt = float(amount)
        if amt > 0.00001:
            symbol = kraken_map.get(asset, asset)
            if symbol in ("USD", "EUR", "GBP"):
                continue
            balances.append({
                "symbol": symbol,
                "name": symbol,
                "quantity": amt,
                "average_cost": 0,
                "asset_type": "crypto"
            })
    return balances

# ----- PORTFOLIO SNAPSHOTS -----
@api_router.post("/snapshots/save")
async def save_snapshot(request: Request):
    user = await get_current_user(request)
    holdings = await db.holdings.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    total_value = sum(h.get("quantity", 0) * h.get("current_price", 0) for h in holdings)
    total_cost = sum(h.get("quantity", 0) * h.get("average_cost", 0) for h in holdings)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    await db.snapshots.update_one(
        {"user_id": user["_id"], "date": today},
        {"$set": {"value": total_value, "cost": total_cost, "asset_count": len(holdings), "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    return {"message": "Snapshot saved", "date": today, "value": total_value}

@api_router.get("/snapshots")
async def get_snapshots(request: Request):
    user = await get_current_user(request)
    snapshots = await db.snapshots.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(365)
    return snapshots

@api_router.post("/snapshots/backfill")
async def backfill_snapshots(request: Request):
    """Generate historical snapshots using real price history for analytics"""
    import asyncio
    user = await get_current_user(request)

    existing = await db.snapshots.count_documents({"user_id": user["_id"]})
    if existing >= 30:
        return {"message": "Sufficient history exists", "count": existing}

    holdings = await db.holdings.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    if not holdings:
        return {"message": "No holdings to backfill", "count": 0}

    days = 30
    today = datetime.now(timezone.utc)

    # Fetch historical crypto prices
    crypto_symbols = list(set(h["symbol"] for h in holdings if h.get("asset_type") == "crypto"))
    crypto_history = {}
    if crypto_symbols:
        for sym in crypto_symbols:
            try:
                async with httpx.AsyncClient(timeout=15) as c:
                    url = f"https://min-api.cryptocompare.com/data/v2/histoday?fsym={sym}&tsym=USD&limit={days}"
                    resp = await c.get(url)
                    data = resp.json()
                points = data.get("Data", {}).get("Data", [])
                for p in points:
                    date = datetime.fromtimestamp(p["time"], tz=timezone.utc).strftime("%Y-%m-%d")
                    if date not in crypto_history:
                        crypto_history[date] = {}
                    crypto_history[date][sym] = p.get("close", 0)
            except Exception as e:
                logger.warning(f"Backfill price fetch error for {sym}: {e}")

    # Fetch historical stock prices
    stock_symbols = list(set(h["symbol"] for h in holdings if h.get("asset_type") == "stock"))
    stock_history = {}
    if stock_symbols:
        def _fetch_stock_hist():
            results = {}
            for sym in stock_symbols:
                try:
                    ticker = yf.Ticker(sym)
                    hist = ticker.history(period="1mo")
                    for idx, row in hist.iterrows():
                        date = idx.strftime("%Y-%m-%d")
                        if date not in results:
                            results[date] = {}
                        results[date][sym] = float(row["Close"])
                except Exception as e:
                    logger.warning(f"Stock history error for {sym}: {e}")
            return results
        stock_history = await asyncio.get_event_loop().run_in_executor(None, _fetch_stock_hist)

    # Generate snapshots for each day
    created = 0
    for day_offset in range(days, -1, -1):
        date = (today - timedelta(days=day_offset)).strftime("%Y-%m-%d")

        # Check if snapshot already exists
        existing_snap = await db.snapshots.find_one({"user_id": user["_id"], "date": date})
        if existing_snap:
            continue

        total_value = 0
        total_cost = 0
        for h in holdings:
            qty = h.get("quantity", 0)
            avg_cost = h.get("average_cost", 0)
            total_cost += qty * avg_cost

            if h.get("asset_type") == "crypto":
                price = crypto_history.get(date, {}).get(h["symbol"], h.get("current_price", 0))
            else:
                price = stock_history.get(date, {}).get(h["symbol"], h.get("current_price", 0))
            total_value += qty * price

        if total_value > 0:
            await db.snapshots.update_one(
                {"user_id": user["_id"], "date": date},
                {"$set": {"value": round(total_value, 2), "cost": round(total_cost, 2), "asset_count": len(holdings), "updated_at": datetime.now(timezone.utc).isoformat()}},
                upsert=True
            )
            created += 1

    return {"message": f"Backfilled {created} snapshots", "count": created}

# ----- RISK ANALYTICS -----
@api_router.get("/analytics")
async def get_analytics(request: Request):
    user = await get_current_user(request)
    snapshots = await db.snapshots.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(365)
    if len(snapshots) < 2:
        return {
            "sharpe_ratio": 0, "sortino_ratio": 0, "annualized_volatility": 0,
            "max_drawdown": 0, "var_95": 0, "cvar_95": 0,
            "win_rate": 0, "profit_factor": 0,
            "daily_returns": [], "drawdown_curve": [],
            "return_distribution": [], "rolling_volatility": []
        }
    values = np.array([s["value"] for s in snapshots])
    daily_returns = np.diff(values) / values[:-1]
    daily_returns = np.nan_to_num(daily_returns, nan=0.0, posinf=0.0, neginf=0.0)

    # Sharpe (annualized, rf=0)
    mean_r = np.mean(daily_returns)
    std_r = np.std(daily_returns) if np.std(daily_returns) > 0 else 1e-10
    sharpe = (mean_r / std_r) * np.sqrt(252)

    # Sortino
    downside = daily_returns[daily_returns < 0]
    downside_std = np.std(downside) if len(downside) > 0 and np.std(downside) > 0 else 1e-10
    sortino = (mean_r / downside_std) * np.sqrt(252)

    # Annualized volatility
    ann_vol = std_r * np.sqrt(252)

    # Max drawdown
    cummax = np.maximum.accumulate(values)
    drawdowns = (values - cummax) / cummax
    max_dd = float(np.min(drawdowns))

    # VaR 95%
    var_95 = float(np.percentile(daily_returns, 5))

    # CVaR
    cvar_95 = float(np.mean(daily_returns[daily_returns <= var_95])) if len(daily_returns[daily_returns <= var_95]) > 0 else 0

    # Win rate
    wins = daily_returns[daily_returns > 0]
    win_rate = len(wins) / len(daily_returns) if len(daily_returns) > 0 else 0

    # Profit factor
    total_gains = float(np.sum(wins)) if len(wins) > 0 else 0
    losses = daily_returns[daily_returns < 0]
    total_losses = abs(float(np.sum(losses))) if len(losses) > 0 else 1e-10
    profit_factor = total_gains / total_losses

    # Chart data
    dates = [s["date"] for s in snapshots]
    daily_returns_chart = [{"date": dates[i+1], "return": round(float(daily_returns[i]) * 100, 4)} for i in range(len(daily_returns))]
    drawdown_chart = [{"date": dates[i], "drawdown": round(float(drawdowns[i]) * 100, 4)} for i in range(len(drawdowns))]

    # Return distribution histogram
    hist, bin_edges = np.histogram(daily_returns * 100, bins=20)
    return_dist = [{"range": f"{round(float(bin_edges[i]), 2)}%", "count": int(hist[i])} for i in range(len(hist))]

    # Rolling volatility (20-day)
    rolling_vol = []
    window = min(20, len(daily_returns))
    for i in range(window - 1, len(daily_returns)):
        rv = float(np.std(daily_returns[i - window + 1:i + 1]) * np.sqrt(252) * 100)
        rolling_vol.append({"date": dates[i + 1], "volatility": round(rv, 4)})

    return {
        "sharpe_ratio": round(float(sharpe), 4),
        "sortino_ratio": round(float(sortino), 4),
        "annualized_volatility": round(float(ann_vol) * 100, 4),
        "max_drawdown": round(float(max_dd) * 100, 4),
        "var_95": round(float(var_95) * 100, 4),
        "cvar_95": round(float(cvar_95) * 100, 4),
        "win_rate": round(float(win_rate) * 100, 2),
        "profit_factor": round(float(profit_factor), 4),
        "daily_returns": daily_returns_chart,
        "drawdown_curve": drawdown_chart,
        "return_distribution": return_dist,
        "rolling_volatility": rolling_vol
    }

# ----- DASHBOARD -----
@api_router.get("/dashboard")
async def get_dashboard(request: Request):
    user = await get_current_user(request)
    holdings = await db.holdings.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)

    total_value = 0
    total_cost = 0
    for h in holdings:
        val = h.get("quantity", 0) * h.get("current_price", 0)
        cost = h.get("quantity", 0) * h.get("average_cost", 0)
        total_value += val
        total_cost += cost

    pnl = total_value - total_cost
    pnl_pct = (pnl / total_cost * 100) if total_cost > 0 else 0

    # Allocation
    allocation = []
    for h in holdings:
        val = h.get("quantity", 0) * h.get("current_price", 0)
        pct = (val / total_value * 100) if total_value > 0 else 0
        allocation.append({"symbol": h.get("symbol", ""), "name": h.get("name", ""), "value": val, "percentage": round(pct, 2)})

    return {
        "total_value": round(total_value, 2),
        "total_cost": round(total_cost, 2),
        "pnl": round(pnl, 2),
        "pnl_pct": round(pnl_pct, 2),
        "asset_count": len(holdings),
        "allocation": sorted(allocation, key=lambda x: x["value"], reverse=True),
        "holdings": holdings
    }

# Update prices for all crypto holdings
@api_router.post("/holdings/refresh-prices")
async def refresh_prices(request: Request):
    import asyncio
    user = await get_current_user(request)
    updated_count = 0

    # Refresh crypto prices
    crypto_holdings = await db.holdings.find({"user_id": user["_id"], "asset_type": "crypto"}, {"_id": 0}).to_list(1000)
    if crypto_holdings:
        symbols = list(set(h["symbol"] for h in crypto_holdings))
        symbols_str = ",".join(symbols)
        try:
            async with httpx.AsyncClient(timeout=15) as c:
                url = f"https://min-api.cryptocompare.com/data/pricemultifull?fsyms={symbols_str}&tsyms=USD"
                resp = await c.get(url)
                data = resp.json()
            raw = data.get("RAW", {})
            for h in crypto_holdings:
                sym_data = raw.get(h["symbol"], {}).get("USD", {})
                if sym_data:
                    new_price = sym_data.get("PRICE", h.get("current_price", 0))
                    await db.holdings.update_one(
                        {"id": h["id"], "user_id": user["_id"]},
                        {"$set": {"current_price": new_price, "updated_at": datetime.now(timezone.utc).isoformat()}}
                    )
                    updated_count += 1
        except Exception as e:
            logger.error(f"Crypto price refresh error: {e}")

    # Refresh stock prices via yfinance
    stock_holdings = await db.holdings.find({"user_id": user["_id"], "asset_type": "stock"}, {"_id": 0}).to_list(1000)
    if stock_holdings:
        stock_symbols = list(set(h["symbol"] for h in stock_holdings))
        try:
            def _fetch_stocks():
                results = {}
                for sym in stock_symbols:
                    try:
                        ticker = yf.Ticker(sym)
                        info = ticker.fast_info
                        results[sym] = float(info.last_price) if hasattr(info, 'last_price') else 0
                    except:
                        results[sym] = 0
                return results
            stock_prices = await asyncio.get_event_loop().run_in_executor(None, _fetch_stocks)
            for h in stock_holdings:
                new_price = stock_prices.get(h["symbol"], 0)
                if new_price > 0:
                    await db.holdings.update_one(
                        {"id": h["id"], "user_id": user["_id"]},
                        {"$set": {"current_price": new_price, "updated_at": datetime.now(timezone.utc).isoformat()}}
                    )
                    updated_count += 1
        except Exception as e:
            logger.error(f"Stock price refresh error: {e}")

    return {"message": f"Updated {updated_count} holdings", "updated": updated_count}

# ----- STARTUP -----
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.holdings.create_index("user_id")
    await db.snapshots.create_index([("user_id", 1), ("date", 1)], unique=True)
    await db.alerts.create_index("user_id")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin user seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")
    # Write test credentials
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/refresh\n")

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
