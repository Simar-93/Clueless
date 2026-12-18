import { defaultCanvas } from './outfits'
import type { SavedOutfit } from './outfits'
import type { Category, Garment, Subcategory } from './wardrobe'

export const fixtureUserId = '11111111-1111-4111-8111-111111111111'
const timestamp = '2026-01-01T12:00:00Z'

export const fixtureCategory: Category = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'tops',
  label: 'Tops',
  sortOrder: 0,
}

export const fixtureSubcategory: Subcategory = {
  id: '33333333-3333-4333-8333-333333333333',
  userId: fixtureUserId,
  categoryId: fixtureCategory.id,
  name: 'Everyday',
}

const topId = '44444444-4444-4444-8444-444444444444'
const cardiganId = '55555555-5555-4555-8555-555555555555'

export const fixtureGarments: readonly Garment[] = [
  {
    id: topId,
    userId: fixtureUserId,
    categoryId: fixtureCategory.id,
    subcategoryId: fixtureSubcategory.id,
    label: 'Blush tee',
    originalKey: `${fixtureUserId}/${topId}/original`,
    cutoutKey: `${fixtureUserId}/${topId}/cutout.png`,
    processingStatus: 'ready',
    archivedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: cardiganId,
    userId: fixtureUserId,
    categoryId: fixtureCategory.id,
    subcategoryId: null,
    label: 'Butter cardigan',
    originalKey: `${fixtureUserId}/${cardiganId}/original`,
    cutoutKey: null,
    processingStatus: 'failed',
    archivedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
]

export const fixtureOutfit: SavedOutfit = {
  id: '66666666-6666-4666-8666-666666666666',
  revision: 1,
  updatedAt: timestamp,
  document: {
    name: 'Weekend layers',
    canvas: defaultCanvas,
    items: [
      {
        id: '77777777-7777-4777-8777-777777777777',
        clothingItemId: topId,
        positionX: 400,
        positionY: 340,
        scale: 1,
        rotation: -10,
        zIndex: 0,
      },
      {
        id: '88888888-8888-4888-8888-888888888888',
        clothingItemId: cardiganId,
        positionX: 510,
        positionY: 360,
        scale: 0.85,
        rotation: 12,
        zIndex: 1,
      },
    ],
  },
  garments: [...fixtureGarments],
}

/** Fixture renderer fallback. Object keys above are synthetic and never require Supabase. */
export function fixtureImageUrl(key: string): string {
  const color = key.includes(cardiganId) ? '#FCE7A0' : '#F6D9DE'
  const shirt = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><path fill="${color}" stroke="#8B6B4A" stroke-width="3" d="M55 20 L30 28 L6 59 L32 79 L44 65 L44 141 H116 V65 L128 79 L154 59 L130 28 L105 20 Q80 50 55 20Z"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(shirt)}`
}
