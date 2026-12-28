// Adds the `nexus` provider to DSH's own pi-ai adapter and keeps its models and label current.
import { Config } from '@deepseek-ai/dsh-llm-pi-ai/provider'
import { fetchModels, fetchRemaining } from './nexus.js'

export { Config }
export const name = 'nexus-provider'
export const inject = ['piAiProviders', 'credentials']

const REFRESH_MS = 5 * 60_000

export function apply(ctx, config) {
  const { provider, ...fields } = config
  const settings = Object.fromEntries(Object.entries(fields)
    .map(([field, value]) => [field, typeof value?.get === 'function' ? value.get() : value])
    .filter(([, value]) => value !== undefined))
  const { apiKeyEnv, displayName } = settings
  const base = new URL(settings.baseURL).origin

  const registration = ctx.piAiProviders.register(provider, settings)
  // The Models page already shows this provider, so it needs no settings page of its own.
  ctx.inject(['settings'], (child) => { child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)) })

  let models = settings.models
  let latest = 0
  const refresh = async () => {
    const run = ++latest
    const key = (await ctx.credentials.resolve(apiKeyEnv))?.value?.trim()
    const [list, remaining] = key
      ? await Promise.allSettled([fetchModels(base, key), fetchRemaining(base, key)])
      : [{ value: settings.models }, {}]
    if (run !== latest) return // a newer refresh started, or the plugin stopped
    for (const { reason } of [list, remaining]) if (reason) ctx.logger.warn(`nexus: ${reason.message}`)
    models = list.value ?? models
    registration.replace({
      ...settings,
      models,
      displayName: remaining.value ? `${displayName}（${remaining.value}）` : displayName,
    })
  }
  const run = () => void refresh().catch((error) => ctx.logger.warn(`nexus: ${error.message}`))

  ctx.on('credentials/reference-updated', (ref) => { if (ref === apiKeyEnv) run() })
  ctx.effect(() => {
    run()
    const timer = setInterval(run, REFRESH_MS)
    return () => { latest++; clearInterval(timer) }
  })
}
