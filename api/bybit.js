import crypto from "crypto";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  // Auth check
  const auth = req.headers["authorization"] || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!process.env.BEARER_TOKEN || token !== process.env.BEARER_TOKEN) {
    return res.status(403).json({ error: "Forbidden" });
  }

  // Body
  const { key, secret, accountType = "UNIFIED" } = req.body || {};
  if (!key || !secret) return res.status(400).json({ error: "Missing key/secret" });

  // Sign (Bybit v5)
  const endpoint = "/v5/account/wallet-balance";
  const query = `accountType=${accountType}`;
  const ts = Date.now().toString();
  const recvWindow = "5000";
  const preSign = `${ts}${key}${recvWindow}${query}`;
  const sign = crypto.createHmac("sha256", secret).update(preSign).digest("hex");

  const url = `https://api.bybit.com${endpoint}?${query}`;
  const headers = {
    "X-BAPI-API-KEY": key,
    "X-BAPI-TIMESTAMP": ts,
    "X-BAPI-RECV-WINDOW": recvWindow,
    "X-BAPI-SIGN": sign
  };

  const r = await fetch(url, { method: "GET", headers });
  const text = await r.text();
  if (!r.ok) return res.status(r.status).send(text);

  const j = JSON.parse(text);
  const list = ((j?.result?.list) || [])[0] || {};
  res.json({ coins: list.coin || [] });
}
