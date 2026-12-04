import { describe, expect, it } from 'vitest'
import { normalizeCatalogPayload } from '../src/test-route.js'
import { formatModelPriceRub } from '../src/client/model-catalog.js'
import { normalizeModelId, sortWithFavorites, toggleFavoriteModel, isFavoriteModel } from '../src/client/model-favorites.js'

describe('normalizeCatalogPayload (relay /v1/models → rich catalog)', () => {
  const payload = {
    data: [
      { id: 'bytedance/seedream-4.5', type: 'image', endpoints: ['/api/v1/images/generations'], top_provider: { pricing: { tiers: [{ conditions: [], cost_rub: '5.00000000' }], currency: 'RUB' } } },
      { id: 'x/y', type: 'image', architecture: { modality: 'image', input_modalities: ['text', 'image'] }, endpoints: ['/api/v1/images/edits', '/api/v1/media'], top_provider: { pricing: { per_request: { cost_rub: '2.50000000' }, image_output_per_million: { value: '7313.544' } } } },
      { id: 'openai/gpt-5-image', type: 'image', architecture: { modality: 'image', input_modalities: ['text'] }, top_provider: { pricing: { image_output_per_million: { value: '2000' } } } },
      { id: 'some/deepseek-r1', type: 'chat' },
      { id: 'legacy/flux-kontext', endpoints: ['/api/v1/images/generations'] },
      { id: 'token/only', type: 'image' },
    ],
  }

  it('keeps image models, drops chat models', () => {
    const catalog = normalizeCatalogPayload(payload)
    expect(Object.keys(catalog).sort()).toEqual(['bytedance/seedream-4.5', 'legacy/flux-kontext', 'openai/gpt-5-image', 'token/only', 'x/y'].sort())
  })

  it('prefers per-request pricing, then the cheapest tier, then token math', () => {
    const catalog = normalizeCatalogPayload(payload)
    expect(catalog['x/y']?.priceRubPerImage).toBe(2.5)
    expect(catalog['bytedance/seedream-4.5']?.priceRubPerImage).toBe(5)
    expect(catalog['openai/gpt-5-image']?.priceRubPerImage).toBeCloseTo(2.2, 5)
    expect(catalog['token/only']?.priceRubPerImage).toBeUndefined()
  })

  it('marks edit from image input modalities and async from media/task endpoints', () => {
    const catalog = normalizeCatalogPayload(payload)
    expect(catalog['x/y']).toMatchObject({ edit: true, asyncTask: true })
    expect(catalog['openai/gpt-5-image']).toMatchObject({ edit: false, asyncTask: false })
    expect(catalog['bytedance/seedream-4.5']).toMatchObject({ edit: false, asyncTask: false })
  })

  it('returns an empty catalog for unusable payloads', () => {
    expect(normalizeCatalogPayload(null)).toEqual({})
    expect(normalizeCatalogPayload({ data: 'nope' })).toEqual({})
  })
})

describe('formatModelPriceRub', () => {
  it('formats prices with one decimal under 10, two at 10+', () => {
    expect(formatModelPriceRub(2.9)).toBe('≈2.9 ₽')
    expect(formatModelPriceRub(7.313544)).toBe('≈7.3 ₽')
    expect(formatModelPriceRub(12.3456)).toBe('≈12.35 ₽')
    expect(formatModelPriceRub(3)).toBe('≈3 ₽')
    expect(formatModelPriceRub(undefined)).toBeUndefined()
    expect(formatModelPriceRub(0)).toBeUndefined()
    expect(formatModelPriceRub(Number.NaN)).toBeUndefined()
  })
})

describe('model favorites store', () => {
  it('normalizes relay ids by stripping the vendor prefix (case-insensitive)', () => {
    expect(normalizeModelId('Bytedance/Seedream-4.5')).toBe('seedream-4.5')
    expect(normalizeModelId('gpt-image-1')).toBe('gpt-image-1')
  })

  it('toggles by normalized id so the same model stars consistently', () => {
    let favorites = new Set<string>()
    favorites = toggleFavoriteModel(favorites, 'polza/Seedream-4.5')
    expect(isFavoriteModel(favorites, 'seedream-4.5')).toBe(true)
    favorites = toggleFavoriteModel(favorites, 'bytedance/seedream-4.5')
    expect(isFavoriteModel(favorites, 'seedream-4.5')).toBe(false)
  })

  it('sorts favorites first, preserving the relative order of everything else', () => {
    const favorites = new Set(['b'])
    const sorted = sortWithFavorites(['a', 'b', 'c', 'B'], favorites, item => item)
    expect(sorted).toEqual(['b', 'B', 'a', 'c'])
  })
})
