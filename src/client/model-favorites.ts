/**
 * Favorite image models, kept in localStorage: the Studio model dropdown and
 * the settings card model list share one store, so a starred model surfaces at
 * the top of every picker. Ids are normalized (relay catalog ids arrive with a
 * vendor prefix in some payloads) so the same model stars consistently.
 */

const STORAGE_KEY = 'dsh-ig-favorite-models'

/** Strip the leading vendor segment relay catalogs attach to model ids. */
export function normalizeModelId(id: string): string {
  const trimmed = id.trim().toLowerCase()
  const slash = trimmed.lastIndexOf('/')
  return slash >= 0 ? trimmed.slice(slash + 1) : trimmed
}

export function loadFavoriteModels(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null || raw.length === 0) return new Set()
    const parsed = JSON.parse(raw) as unknown
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string').map(normalizeModelId) : [])
  } catch {
    return new Set()
  }
}

export function persistFavoriteModels(favorites: Set<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites]))
  } catch { /* Storage disabled: favorites simply do not persist across reloads. */ }
}

export function toggleFavoriteModel(favorites: Set<string>, modelId: string): Set<string> {
  const next = new Set(favorites)
  const key = normalizeModelId(modelId)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  persistFavoriteModels(next)
  return next
}

export function isFavoriteModel(favorites: Set<string>, modelId: string): boolean {
  return favorites.has(normalizeModelId(modelId))
}

/** Favorites first; everything else keeps its original order. */
export function sortWithFavorites<T>(items: readonly T[], favorites: Set<string>, keyOf: (item: T) => string): T[] {
  const favorite: T[] = []
  const rest: T[] = []
  for (const item of items) (isFavoriteModel(favorites, keyOf(item)) ? favorite : rest).push(item)
  return [...favorite, ...rest]
}
