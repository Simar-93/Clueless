export interface Category {
  id: string
  slug: string
  label: string
  sortOrder: number
}

export interface Subcategory {
  id: string
  userId: string
  categoryId: string
  name: string
}

export type GarmentImage =
  | { processingStatus: 'ready'; cutoutKey: string }
  | { processingStatus: 'failed'; cutoutKey: null }

export type Garment = GarmentImage & {
  id: string
  userId: string
  categoryId: string
  subcategoryId: string | null
  label: string
  originalKey: string
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface GarmentMetadata {
  categoryId: string
  subcategoryId: string | null
  label: string
}

export interface CreateGarmentInput {
  /** Stable across retries of the same upload. */
  id: string
  metadata: GarmentMetadata
  original: File
  cutout: Blob | null
}

export interface WardrobeRepository {
  listCategories(): Promise<Category[]>
  listSubcategories(): Promise<Subcategory[]>
  createSubcategory(categoryId: string, name: string): Promise<Subcategory>
  listActiveGarments(): Promise<Garment[]>
  listRecentGarments(): Promise<Garment[]>
  createGarment(input: CreateGarmentInput): Promise<Garment>
  updateGarment(id: string, metadata: GarmentMetadata): Promise<Garment>
  attachCutout(id: string, cutout: Blob): Promise<Garment>
  archiveGarment(id: string): Promise<void>
  getImageUrl(key: string): Promise<string>
}

export type CutoutResult =
  | { ok: true; cutout: Blob }
  | { ok: false; reason: 'decode' | 'inference' }

export type RemoveBackground = (original: Blob) => Promise<CutoutResult>

export const garmentUpload = {
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxBytes: 10 * 1024 * 1024,
} as const
