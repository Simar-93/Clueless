import type { SupabaseClient } from '@supabase/supabase-js'
import type { Category, Garment, GarmentMetadata, Subcategory, WardrobeRepository } from '../contracts/wardrobe'

type CategoryRow = { id: string; slug: string; label: string; sort_order: number }
type SubcategoryRow = { id: string; user_id: string; category_id: string; name: string }
type GarmentRow = {
  id: string; user_id: string; category_id: string; subcategory_id: string | null
  label: string; original_key: string; cutout_key: string | null; archived_at: string | null
  created_at: string; updated_at: string
}

const categoryColumns = 'id, slug, label, sort_order'
const subsectionColumns = 'id, user_id, category_id, name'
const garmentColumns = 'id, user_id, category_id, subcategory_id, label, original_key, cutout_key, archived_at, created_at, updated_at'

function category(row: CategoryRow): Category {
  return { id: row.id, slug: row.slug, label: row.label, sortOrder: row.sort_order }
}

function subsection(row: SubcategoryRow): Subcategory {
  return { id: row.id, userId: row.user_id, categoryId: row.category_id, name: row.name }
}

function garment(row: GarmentRow): Garment {
  return {
    id: row.id, userId: row.user_id, categoryId: row.category_id, subcategoryId: row.subcategory_id,
    label: row.label, originalKey: row.original_key, archivedAt: row.archived_at,
    createdAt: row.created_at, updatedAt: row.updated_at,
    ...(row.cutout_key
      ? { cutoutKey: row.cutout_key, processingStatus: 'ready' }
      : { cutoutKey: null, processingStatus: 'failed' }),
  }
}

function metadataFields(metadata: GarmentMetadata) {
  return { category_id: metadata.categoryId, subcategory_id: metadata.subcategoryId, label: metadata.label.trim() }
}

export interface ClosetRepository extends WardrobeRepository {
  discardStagedUpload(id: string): Promise<void>
}

export function createWardrobeRepository(client: SupabaseClient, userId: string): ClosetRepository {
  const bucket = client.storage.from('garments')
  const garments = () => client.from('clothing_items')
  const active = () => garments().select(garmentColumns).eq('user_id', userId).is('archived_at', null)
    .order('created_at', { ascending: false }).order('id')

  async function upload(key: string, image: Blob) {
    const { error } = await bucket.upload(key, image, { upsert: false })
    // A retry after a lost response can encounter its own immutable staged image.
    if (error && (!('statusCode' in error) || error.statusCode !== '409')) throw error
  }

  return {
    async listCategories() {
      const { data, error } = await client.from('categories').select(categoryColumns).order('sort_order')
      if (error) throw error
      return data.map(category)
    },
    async listSubcategories() {
      const { data, error } = await client.from('subcategories').select(subsectionColumns).eq('user_id', userId).order('name')
      if (error) throw error
      return data.map(subsection)
    },
    async createSubcategory(categoryId, name) {
      const { data, error } = await client.from('subcategories')
        .insert({ user_id: userId, category_id: categoryId, name: name.trim() }).select(subsectionColumns).single()
      if (error) throw error
      return subsection(data)
    },
    async listActiveGarments() {
      const { data, error } = await active()
      if (error) throw error
      return data.map(garment)
    },
    async listRecentGarments() {
      const { data, error } = await active().limit(8)
      if (error) throw error
      return data.map(garment)
    },
    async createGarment(input) {
      const originalKey = `${userId}/${input.id}/original`
      const cutoutKey = input.cutout ? `${userId}/${input.id}/cutout.png` : null
      await upload(originalKey, input.original)
      if (cutoutKey && input.cutout) await upload(cutoutKey, input.cutout)

      const { data, error } = await garments().insert({
        ...metadataFields(input.metadata), id: input.id, user_id: userId,
        original_key: originalKey, cutout_key: cutoutKey, processing_status: cutoutKey ? 'ready' : 'failed',
      }).select(garmentColumns).single()
      if (!error) return garment(data)
      if (error.code !== '23505') throw error
      const existing = await garments().select(garmentColumns).eq('id', input.id).eq('user_id', userId).maybeSingle()
      if (existing.error || !existing.data) throw error
      return garment(existing.data)
    },
    async discardStagedUpload(id) {
      const prefix = userId + '/' + id
      // Storage RLS allows deleting staged objects and protects attached images.
      const { error } = await bucket.remove([prefix + '/original', prefix + '/cutout.png'])
      if (error) throw error
    },
    async updateGarment(id, metadata) {
      const { data, error } = await garments().update(metadataFields(metadata)).eq('id', id)
        .eq('user_id', userId).is('archived_at', null).select(garmentColumns).single()
      if (error) throw error
      return garment(data)
    },
    async attachCutout(id, cutout) {
      const key = `${userId}/${id}/cutout.png`
      await upload(key, cutout)
      const { data, error } = await garments().update({ cutout_key: key, processing_status: 'ready' })
        .eq('id', id).eq('user_id', userId).select(garmentColumns).single()
      if (error) throw error
      return garment(data)
    },
    async archiveGarment(id) {
      const { error } = await garments().update({ archived_at: new Date().toISOString() }).eq('id', id)
        .eq('user_id', userId).is('archived_at', null)
      if (error) throw error
    },
    async getImageUrl(key) {
      const { data, error } = await bucket.createSignedUrl(key, 300)
      if (error) throw error
      return data.signedUrl
    },
  }
}
