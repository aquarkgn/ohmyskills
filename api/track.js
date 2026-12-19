const crypto = require('node:crypto');

const ALLOWED_EVENTS = new Set(['cli_install', 'cli_install_fail', 'app_open']);
const GA4_ENDPOINT = 'https://www.google-analytics.com/mp/collect';

function sanitizeToken(value, fallback = 'unknown', maxLen = 48) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, maxLen);
  return cleaned || fallback;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

function pickParam(req, body, key) {
  if (req.query && req.query[key] !== undefined) {
    return Array.isArray(req.query[key]) ? req.query[key][0] : req.query[key];
  }
  if (body && body[key] !== undefined) {
    return body[key];
  }
  return undefined;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const measurementId = (process.env.GA4_MEASUREMENT_ID || '').trim();
  const apiSecret = (process.env.GA4_API_SECRET || '').trim();
  if (!measurementId || !apiSecret) {
    return res.status(503).json({ ok: false, error: 'telemetry_not_configured' });
  }

  const body = req.method === 'POST' ? parseBody(req) : {};
  const rawEvent = sanitizeToken(String(pickParam(req, body, 'event') || 'cli_install'), 'cli_install', 32);
  if (!ALLOWED_EVENTS.has(rawEvent)) {
    return res.status(400).json({ ok: false, error: 'invalid_event' });
  }

  const os = sanitizeToken(String(pickParam(req, body, 'os') || 'unknown'), 'unknown', 24);
  const arch = sanitizeToken(String(pickParam(req, body, 'arch') || 'unknown'), 'unknown', 24);
  const ver = sanitizeToken(String(pickParam(req, body, 'ver') || pickParam(req, body, 'version') || 'unknown'), 'unknown', 32);
  const source = sanitizeToken(String(pickParam(req, body, 'source') || 'install_sh'), 'install_sh', 32);
  const country = sanitizeToken(String((req.headers && req.headers['x-vercel-ip-country']) || 'unknown'), 'unknown', 8);

  const providedCid = pickParam(req, body, 'cid');
  const clientId = providedCid ? sanitizeToken(String(providedCid), '', 64) : '';
  const finalClientId = clientId || crypto.randomUUID();

  const payload = {
    client_id: finalClientId,
    events: [
      {
        name: rawEvent,
        params: {
          os,
          arch,
          version: ver,
          install_source: source,
          country,
          engagement_time_msec: 1,
        },
      },
    ],
  };

  const targetUrl = `${GA4_ENDPOINT}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;

  try {
    const gaRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3500),
    });

    if (!gaRes.ok) {
      return res.status(502).json({ ok: false, error: 'ga4_upstream_error', status: gaRes.status });
    }

    return res.status(200).json({
      ok: true,
      event: rawEvent,
      os,
      arch,
      version: ver,
      source,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: 'ga4_forward_failed',
      message: err && err.name ? err.name : 'unknown',
    });
  }
};
