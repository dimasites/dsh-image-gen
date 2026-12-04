/**
 * Rich model catalog for the Studio model picker: per-model price and
 * capability meta fetched through the plugin's test route (action `catalog`),
 * cached per provider/channel for the session so the dropdown can decorate
 * every option with a cost and capability badges.
 */

import { TEST_CONNECTION_ROUTE } from '../shared.js'
import type { CloudImageProvider } from '../shared.js'

export type ModelCatalogEntry = {
  model: string
  priceRubPerImage?: number
  edit: boolean
  asyncTask: boolean
}

const cache = new Map<string, Record<string, ModelCatalogEntry>>()
const inflight = new Map<string, Promise<Record<string, ModelCatalogEntry>>>()

export async function fetchModelCatalog(
  provider: CloudImageProvider,
  channel: string | undefined,
  signal?: AbortSignal | undefined,
): Promise<Record<string, ModelCatalogEntry>> {
  const key = `${provider}:${channel ?? ''}`
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  const pending = inflight.get(key)
  if (pending !== undefined) return pending
  const task = (async (): Promise<Record<string, ModelCatalogEntry>> => {
    try {
      const response = await fetch(TEST_CONNECTION_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ provider, action: 'catalog', ...(channel === undefined ? {} : { channel }) }),
        ...(signal === undefined ? {} : { signal }),
      })
      if (!response.ok) return {}
      const payload = await response.json() as { ok?: boolean; models?: Record<string, ModelCatalogEntry> }
      const entries = payload.ok === true && payload.models !== undefined && typeof payload.models === 'object' ? payload.models : {}
      cache.set(key, entries)
      return entries
    } catch {
      return {}
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, task)
  return task
}

/** Forget cached catalogs (settings card saved new credentials). */
export function resetModelCatalogCache(): void {
  cache.clear()
}

/** `≈3.00 ₽` / `≈7.3 ₽` price label; undefined when the catalog has no price. */
export function formatModelPriceRub(price: number | undefined): string | undefined {
  if (price === undefined || !Number.isFinite(price) || price <= 0) return undefined
  const rounded = price < 10 ? Math.round(price * 10) / 10 : Math.round(price * 100) / 100
  return `≈${rounded.toFixed(rounded < 10 ? 1 : 2).replace(/\.0$/, '')} ₽`
}
