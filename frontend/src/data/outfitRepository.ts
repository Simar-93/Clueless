import type { OutfitRepository, SaveOutfitResult, SavedOutfit } from '../contracts/outfits'
import type { Garment } from '../contracts/wardrobe'

interface GarmentRow {
  id: string
  user_id: string
  category_id: string
  subcategory_id: string | null
  label: string
  original_key: string
  archived_at: string | null
  created_at: string
  updated_at: string
  cutout_key: string | null
}

interface OutfitRow {
  id: string
  revision: number
  updated_at: string
  name: string
  canvas_width: number
  canvas_height: number
  outfit_items: {
    id: string
    clothing_item_id: string
    position_x: number
    position_y: number
    scale: number
    rotation: number
    z_index: number
    clothing_items: GarmentRow
  }[]
}

type Request = <T>(path: string, init?: RequestInit) => Promise<T>

const outfitProjection = [
  'id,revision,updated_at,name,canvas_width,canvas_height,',
  'outfit_items(id,clothing_item_id,position_x,position_y,scale,rotation,z_index,',
  'clothing_items(id,user_id,category_id,subcategory_id,label,original_key,cutout_key,',
  'archived_at,created_at,updated_at))',
].join('')

function toGarment(row: GarmentRow): Garment {
  return {
    id: row.id,
    userId: row.user_id,
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
    label: row.label,
    originalKey: row.original_key,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.cutout_key === null
      ? { processingStatus: 'failed', cutoutKey: null }
      : { processingStatus: 'ready', cutoutKey: row.cutout_key }),
  }
}

function toSavedOutfit(row: OutfitRow): SavedOutfit {
  const garments = new Map<string, Garment>()
  const items = row.outfit_items.map((item) => {
    if (!garments.has(item.clothing_item_id)) {
      garments.set(item.clothing_item_id, toGarment(item.clothing_items))
    }
    return {
      id: item.id,
      clothingItemId: item.clothing_item_id,
      positionX: item.position_x,
      positionY: item.position_y,
      scale: item.scale,
      rotation: item.rotation,
      zIndex: item.z_index,
    }
  })
  return {
    id: row.id,
    revision: row.revision,
    updatedAt: row.updated_at,
    document: {
      name: row.name,
      canvas: { width: row.canvas_width, height: row.canvas_height },
      items: items.sort((a, b) => a.zIndex - b.zIndex),
    },
    garments: [...garments.values()],
  }
}

/** The request transport owns the Supabase REST base URL, active session and error handling. */
export function createOutfitRepository(request: Request): OutfitRepository {
  const select = 'outfits?select=' + encodeURIComponent(outfitProjection)

  return {
    async listOutfits() {
      const rows = await request<OutfitRow[]>(select + '&order=updated_at.desc,id.asc')
      return rows.map(toSavedOutfit)
    },
    async getOutfit(id) {
      const [row] = await request<OutfitRow[]>(select + '&id=eq.' + encodeURIComponent(id))
      return row ? toSavedOutfit(row) : null
    },
    saveOutfit({ outfitId, expectedRevision, document }) {
      return request<SaveOutfitResult>('rpc/save_outfit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outfit_id: outfitId,
          expected_revision: expectedRevision,
          name: document.name,
          canvas_width: document.canvas.width,
          canvas_height: document.canvas.height,
          items: document.items.map((item) => ({
            id: item.id,
            clothing_item_id: item.clothingItemId,
            position_x: item.positionX,
            position_y: item.positionY,
            scale: item.scale,
            rotation: item.rotation,
            z_index: item.zIndex,
          })),
        }),
      })
    },
    async deleteOutfit(id) {
      await request<void>('outfits?id=eq.' + encodeURIComponent(id), { method: 'DELETE' })
    },
  }
}
