// Server-side CoinGecko client. The API key lives only in the COINGECKO_API_KEY environment
// variable of this deployment and is never sent to the phone.

const PRO_BASE = 'https://pro-api.coingecko.com/api/v3'
const DEMO_BASE = 'https://api.coingecko.com/api/v3'

function upstream() {
  const key = process.env.COINGECKO_API_KEY
  if (!key) throw Object.assign(new Error('COINGECKO_API_KEY is not set on the server'), { status: 500 })
  const demo = (process.env.COINGECKO_PLAN || 'pro').toLowerCase() === 'demo'
  return {
    base: process.env.COINGECKO_BASE_URL || (demo ? DEMO_BASE : PRO_BASE),
    headers: { accept: 'application/json', [demo ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key']: key },
  }
}

const VS = /^[a-z]{3,5}$/

function vsParam(req) {
  const vs = String((req.query && req.query.vs) || '').toLowerCase()
  if (!VS.test(vs)) throw Object.assign(new Error('Bad ?vs= currency code'), { status: 400 })
  return vs
}

async function forward(res, path, cacheSeconds) {
  const { base, headers } = upstream()
  const r = await fetch(`${base}${path}`, { headers })
  const body = await r.text()
  res.statusCode = r.status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  if (r.ok) res.setHeader('cache-control', `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}`)
  res.end(body)
}

function handler(build) {
  return async function (req, res) {
    try {
      if (req.method !== 'GET') {
        res.statusCode = 405
        return res.end('{"error":"GET only"}')
      }
      const { path, cache } = build(req)
      await forward(res, path, cache)
    } catch (err) {
      res.statusCode = err.status || 502
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: err.status ? err.message : 'Upstream error' }))
    }
  }
}

module.exports = {
  price: handler((req) => ({
    cache: 20,
    path: `/simple/price?ids=solana&vs_currencies=${vsParam(req)}&include_24hr_change=true&include_last_updated_at=true`,
  })),
  chart: handler((req) => ({ cache: 300, path: `/coins/solana/market_chart?vs_currency=${vsParam(req)}&days=1` })),
  currencies: handler(() => ({ cache: 86400, path: '/simple/supported_vs_currencies' })),
}
