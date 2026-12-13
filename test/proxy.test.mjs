// Runs the proxy handlers against a fake CoinGecko server to check the key stays server-side.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let server, seen = []
before(async () => {
  server = http.createServer((req, res) => {
    seen.push({ url: req.url, key: req.headers['x-cg-pro-api-key'] })
    res.setHeader('content-type', 'application/json')
    if (req.url.startsWith('/simple/price')) res.end('{"solana":{"eur":118.42,"eur_24h_change":-2.3,"last_updated_at":1781179200}}')
    else if (req.url.startsWith('/coins/solana/market_chart')) res.end('{"prices":[[1,1],[2,2]]}')
    else res.end('["usd","eur"]')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  process.env.COINGECKO_API_KEY = 'secret-test-key'
  process.env.COINGECKO_BASE_URL = `http://127.0.0.1:${server.address().port}`
})
after(() => server.close())

function call(fn, query) {
  return new Promise((resolve) => {
    const headers = {}
    const res = { statusCode: 200, setHeader: (k, v) => (headers[k] = v), end: (body) => resolve({ status: res.statusCode, headers, body }) }
    fn({ method: 'GET', query }, res)
  })
}

test('price forwards with key header and caches', async () => {
  const r = await call(require('../proxy/api/price.js'), { vs: 'EUR' })
  assert.equal(r.status, 200)
  assert.equal(JSON.parse(r.body).solana.eur, 118.42)
  assert.match(r.headers['cache-control'], /s-maxage=20/)
  assert.ok(!r.body.includes('secret-test-key'))
  const last = seen.at(-1)
  assert.equal(last.key, 'secret-test-key')
  assert.equal(last.url, '/simple/price?ids=solana&vs_currencies=eur&include_24hr_change=true&include_last_updated_at=true')
})

test('chart + currencies', async () => {
  assert.equal((await call(require('../proxy/api/chart.js'), { vs: 'thb' })).status, 200)
  assert.equal(seen.at(-1).url, '/coins/solana/market_chart?vs_currency=thb&days=1')
  assert.equal((await call(require('../proxy/api/currencies.js'), {})).body, '["usd","eur"]')
})

test('rejects injection in vs', async () => {
  const r = await call(require('../proxy/api/price.js'), { vs: 'eur&ids=bitcoin' })
  assert.equal(r.status, 400)
})
