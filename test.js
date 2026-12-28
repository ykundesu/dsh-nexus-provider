import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { fetchModels, fetchRemaining } from './nexus.js'

const model = (slug, extra) => ({
  name: `accounts/fireworks/models/${slug}`, display_name: slug.toUpperCase(), use_cases: ['coding'], context_length: 1000, ...extra,
})
const router = (slug) => `accounts/fireworks/routers/${slug}`
const pages = {
  '': {
    data: [
      model('glm-5p3', { supports_image_input: true, aliases: [router('glm-latest'), router('glm-fast-latest')] }),
      model('glm-5p3', { serverless_mode: 'fast', usage_identifier: router('glm-5p3-fast'), aliases: [router('glm-fast-latest')] }),
      model('kimi-k3', { serverless_mode: 'fast', usage_identifier: router('kimi-k3-fast') }),
    ],
    nextPageToken: 'p 2',
  },
  'p 2': { data: [model('embedder', { use_cases: ['embedding'] }), { kind: 'router', usage_identifier: router('auto') }] },
}

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const json = (body) => res.end(JSON.stringify(body))
  if (req.headers.authorization !== 'Bearer good') return res.writeHead(401).end()
  if (url.pathname === '/v1/serverless/models') return json(pages[url.searchParams.get('pageToken') ?? ''])
  if (url.pathname === '/verifyApiKey') return res.writeHead(200, { 'x-fireworks-account-id': 'acme', 'x-fireworks-developer-email': 'a+b@example.com' }).end()
  if (url.pathname === '/v1/accounts/acme/users' && url.searchParams.get('filter') === 'email="a+b@example.com"') return json({ users: [{ name: 'accounts/acme/users/ab' }] })
  if (url.pathname === '/v1/accounts/acme/users/ab/nexusPlanUsage') return json({ monthly: { usedPercent: 2.4 }, rollingWindow: { usedPercent: 108 } })
  res.writeHead(404).end()
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`
test.after(() => server.close())

test('lists every page, once per callable id, coding models only', async () => {
  const models = await fetchModels(base, 'good')
  // kimi-k3 is fast-only, so its bare id must not be offered.
  assert.deepEqual(models.map((m) => m.id), ['auto', 'glm-5p3', 'glm-latest', 'glm-5p3-fast', 'glm-fast-latest', 'kimi-k3-fast'])
  assert.deepEqual(models[1].input, ['text', 'image'])
  assert.equal(models[1].contextWindow, 1000)
})

test('shows what is left, never below zero', async () => {
  assert.equal(await fetchRemaining(base, 'good'), '残り 5h 0%・月 97%')
})

test('a rejected key fails without leaking it', async () => {
  await assert.rejects(fetchModels(base, 'bad-key'), (error) => /401/.test(error.message) && !error.message.includes('bad-key'))
})
