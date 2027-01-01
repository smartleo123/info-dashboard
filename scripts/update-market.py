#!/usr/bin/env python3
"""Fetch stock quotes server-side (Yahoo Finance chart API has no CORS,
so the browser cannot call it directly) and write data/market.json.
Run by GitHub Actions on a schedule; the dashboard page reads the JSON
from the same origin.
"""
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

SYMBOLS = {
    "taiex": "^TWII",      # 台灣加權指數
    "0050": "0050.TW",     # 元大台灣50
    "vt": "VT",            # Vanguard Total World Stock ETF
    "usdtwd": "TWD=X",     # 美元兌台幣
}

HEADERS = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"}


def fetch_quote(symbol):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/{}?range=5d&interval=1d".format(
        urllib.parse.quote(symbol, safe="")
    )
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        payload = json.load(resp)
    result = payload["chart"]["result"][0]
    meta = result["meta"]
    price = meta.get("regularMarketPrice")
    # chartPreviousClose is the close before the requested range, not
    # yesterday's close, so derive the previous session from daily closes.
    closes = [c for c in result["indicators"]["quote"][0]["close"] if c is not None]
    if price is None:
        if not closes:
            raise ValueError("no price for " + symbol)
        price = closes[-1]
    prev = closes[-2] if len(closes) > 1 else meta.get("previousClose")
    change_percent = None
    if prev:
        change_percent = round((price - prev) / prev * 100, 2)
    return {
        "price": round(float(price), 4),
        "changePercent": change_percent,
        "currency": meta.get("currency"),
        "marketTime": meta.get("regularMarketTime"),
    }


def main():
    out_path = os.path.join(os.path.dirname(__file__), "..", "data", "market.json")
    quotes = {}
    # Keep previous values for symbols that fail this run.
    try:
        with open(out_path, encoding="utf-8") as f:
            quotes = json.load(f).get("quotes", {})
    except (OSError, ValueError):
        pass

    failures = []
    for key, symbol in SYMBOLS.items():
        try:
            quotes[key] = fetch_quote(symbol)
            print("ok", key, quotes[key]["price"])
        except Exception as exc:  # noqa: BLE001 - report and keep old value
            failures.append(key)
            print("FAIL", key, exc, file=sys.stderr)

    if len(failures) == len(SYMBOLS):
        print("all quotes failed; leaving market.json unchanged", file=sys.stderr)
        return 1

    data = {
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "Yahoo Finance chart API via GitHub Actions",
        "quotes": quotes,
    }
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
