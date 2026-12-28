// Fireworks Nexus API: which models this key can use, and how much of the plan is left.
const last = (path) => String(path ?? '').split('/').pop()
const efforts = (...levels) => Object.fromEntries(levels.map((level) => [level, level]))

const AUTO = {
  id: 'auto',
  name: 'Nexus Auto',
  input: ['text', 'image'],
  contextWindow: 1048575,
  maxTokens: 131072,
  reasoningEfforts: efforts('low', 'medium', 'high', 'xhigh', 'max'),
}

async function get(base, key, path) {
  const response = await fetch(base + path, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Fireworks answered ${response.status} for ${path.split('?')[0]}`)
  return response
}

/** Turn /v1/serverless/models rows (one per model and speed mode) into DSH model entries. */
export function toModels(rows) {
  const tagged = rows.some((row) => row.use_cases?.length)
  const models = new Map([['auto', AUTO]])
  for (const row of rows) {
    const mode = row.serverless_mode || 'standard'
    if (!String(row.name ?? row.id).includes('/models/')) continue
    if (tagged && !row.use_cases?.includes('coding') && mode !== 'ultrafast') continue
    const slug = last(row.name ?? row.id)
    const add = (id, label) => models.has(id) || models.set(id, {
      id,
      name: `${row.display_name ?? slug}${label}`,
      input: row.input_modalities?.includes('image') || row.supports_image_input ? ['text', 'image'] : ['text'],
      ...(row.context_length > 0 && { contextWindow: row.context_length }),
      // ponytail: the API reports no effort levels; `max` only where Nexus CLI's own table has it.
      reasoningEfforts: /^(glm-5p3|deepseek-v4p1)/.test(slug)
        ? efforts('low', 'medium', 'high', 'max')
        : efforts('low', 'medium', 'high'),
    })
    // Non-standard modes are only served through their own router id.
    const router = String(row.usage_identifier ?? '').includes('/routers/')
    const speed = mode === 'standard' ? '' : ` ${mode}`
    add(router ? last(row.usage_identifier) : slug, speed && ` (${speed.trim()})`)
    for (const alias of row.aliases ?? []) {
      if (alias.endsWith('-latest') && alias.endsWith('-fast-latest') === (mode === 'fast')) add(last(alias), ` (latest${speed})`)
    }
  }
  return [...models.values()]
}

export async function fetchModels(base, key) {
  const rows = []
  let token = ''
  do {
    const query = token && `?pageToken=${encodeURIComponent(token)}`
    const page = await (await get(base, key, `/v1/serverless/models${query}`)).json()
    rows.push(...(page.data ?? []))
    token = page.nextPageToken ?? page.next_page_token ?? ''
  } while (token)
  return toModels(rows)
}

/** Remaining plan usage as a short label, e.g. "残り 5h 92%・月 98%". */
export async function fetchRemaining(base, key) {
  const { headers } = await get(base, key, '/verifyApiKey')
  const account = last(headers.get('x-fireworks-account-id'))
  const filter = encodeURIComponent(`email="${headers.get('x-fireworks-developer-email')}"`)
  const { users } = await (await get(base, key, `/v1/accounts/${account}/users?pageSize=2&filter=${filter}`)).json()
  if (users?.length !== 1) throw new Error('Fireworks did not name one user for this key')
  const usage = await (await get(base, key, `/v1/${users[0].name}/nexusPlanUsage`)).json()
  const left = (window) => `${Math.max(0, Math.floor(100 - (window.usedPercent ?? 0)))}%`
  return '残り ' + [
    usage.rollingWindow && `5h ${left(usage.rollingWindow)}`,
    usage.monthly && `月 ${left(usage.monthly)}`,
  ].filter(Boolean).join('・')
}
