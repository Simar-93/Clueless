import { describe, expect, it } from 'vitest'
import { fixtureGarments, fixtureImageUrl, fixtureOutfit } from './fixtures'
import { defaultCanvas } from './outfits'
import { routes } from './routes'

describe('Task 1 handoff', () => {
  it('provides a serializable outfit with contiguous layers and an archived garment', () => {
    const { document, garments } = fixtureOutfit
    expect(JSON.parse(JSON.stringify(document))).toEqual(document)
    expect(document.canvas).toEqual(defaultCanvas)
    expect(document.items.map((item) => item.zIndex)).toEqual([0, 1])
    expect(document.items.map((item) => item.clothingItemId)).toEqual(
      garments.map((garment) => garment.id),
    )
    expect(fixtureGarments.filter((garment) => !garment.archivedAt)).toHaveLength(1)
    for (const garment of garments) {
      expect(fixtureImageUrl(garment.cutoutKey ?? garment.originalKey)).toMatch(/^data:image\//)
    }
  })

  it('keeps the entry, public login, and protected route paths distinct', () => {
    expect(new Set(Object.values(routes)).size).toBe(Object.keys(routes).length)
    expect(routes.editOutfit).toContain(':outfitId')
  })
})
