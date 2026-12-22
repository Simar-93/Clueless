import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { defaultCanvas } from '../contracts/outfits'
import type { OutfitDocument, OutfitRepository, SaveOutfitInput } from '../contracts/outfits'
import type { Garment, WardrobeRepository } from '../contracts/wardrobe'
import { routes } from '../contracts/routes'
import { OutfitEditor, OutfitPreview } from '../editor/OutfitEditor'
import './outfits.css'

interface Props {
  outfits: OutfitRepository
  wardrobe: WardrobeRepository
}

const emptyOutfit = { name: '', canvas: defaultCanvas, items: [] }
const editPath = (id: string) => routes.editOutfit.replace(':outfitId', encodeURIComponent(id))

function useLoad<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ data: T } | { failed: true }>()
  useEffect(() => {
    let current = true
    void load().then(
      data => { if (current) setResult({ data }) },
      () => { if (current) setResult({ failed: true }) },
    )
    return () => { current = false }
  }, [load, attempt])
  return [result, () => { setResult(undefined); setAttempt(value => value + 1) }] as const
}

function useImageUrls(garments: readonly Garment[], wardrobe: WardrobeRepository) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => {
    let current = true
    async function load() {
      const links = await Promise.all(garments.map(async garment => {
        try {
          const url = await wardrobe.getImageUrl(garment.cutoutKey ?? garment.originalKey)
          return [garment.id, url] as const
        } catch {
          if (!garment.cutoutKey) return null
          try {
            return [garment.id, await wardrobe.getImageUrl(garment.originalKey)] as const
          } catch { return null }
        }
      }))
      if (current) setUrls(Object.fromEntries(links.filter(link => link !== null)))
    }
    void load()
    const timer = setInterval(() => void load(), 240_000)
    return () => { current = false; clearInterval(timer) }
  }, [garments, wardrobe])
  return urls
}

export function OutfitRoute(props: Props) {
  const { outfitId } = useParams()
  return <LoadEditor key={outfitId ?? 'new'} {...props} outfitId={outfitId} />
}

function LoadEditor({ outfits, wardrobe, outfitId }: Props & { outfitId?: string }) {
  const navigate = useNavigate()
  const load = useCallback(async () => {
    const [active, saved] = await Promise.all([
      wardrobe.listActiveGarments(), outfitId ? outfits.getOutfit(outfitId) : null,
    ])
    return { garments: [...new Map([...(saved?.garments ?? []), ...active].map(g => [g.id, g])).values()], saved }
  }, [outfits, wardrobe, outfitId])
  const [result, retry] = useLoad(load)
  const saved = result && 'data' in result ? result.data.saved : null
  const garments = result && 'data' in result ? result.data.garments : noGarments
  const urls = useImageUrls(garments, wardrobe)
  const save = useCallback(async (input: SaveOutfitInput) => {
    async function recover() {
      const current = await outfits.getOutfit(input.outfitId).catch(() => null)
      if (current?.revision === input.expectedRevision + 1 && sameDocument(current.document, input.document)) {
        return { ok: true, outfitId: current.id, revision: current.revision } as const
      }
    }
    try {
      const result = await outfits.saveOutfit(input)
      return result.ok ? result : (await recover() ?? result)
    } catch (error) {
      const recovered = await recover()
      if (recovered) return recovered
      throw error
    }
  }, [outfits])
  const openCreated = useCallback((id: string) => { void navigate(editPath(id), { replace: true }) }, [navigate])

  if (!result) return <p role="status">Loading your outfit…</p>
  if ('failed' in result) return <p role="alert">Couldn’t load your outfit. <button onClick={retry}>Retry</button></p>
  if (outfitId && !saved) return <><h1>Outfit unavailable</h1><Link to={routes.savedOutfits}>Back to saved outfits</Link></>

  return <OutfitEditor initialDocument={saved?.document ?? emptyOutfit} initialRevision={saved?.revision ?? 0}
    garments={garments} imageUrls={urls} outfitId={outfitId} onSave={save} onCreated={openCreated} />
}

function sameDocument(a: OutfitDocument, b: OutfitDocument) {
  const ordered = (doc: OutfitDocument) => [...doc.items].sort((left, right) => left.zIndex - right.zIndex)
  const left = ordered(a)
  const right = ordered(b)
  return a.name === b.name && a.canvas.width === b.canvas.width && a.canvas.height === b.canvas.height &&
    left.length === right.length && left.every((item, index) => {
      const other = right[index]
      return item.id === other.id && item.clothingItemId === other.clothingItemId &&
        item.positionX === other.positionX && item.positionY === other.positionY &&
        item.scale === other.scale && item.rotation === other.rotation && item.zIndex === other.zIndex
    })
}

const noGarments: readonly Garment[] = []

export function SavedOutfits({ outfits, wardrobe }: Props) {
  const [result, retry] = useLoad(outfits.listOutfits)
  const [removed, setRemoved] = useState<string[]>([])
  const [confirmId, setConfirmId] = useState<string>()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const saved = useMemo(() => result && 'data' in result ? result.data.filter(outfit => !removed.includes(outfit.id)) : [], [result, removed])
  const garments = useMemo(() => [...new Map(saved.flatMap(outfit => outfit.garments).map(g => [g.id, g])).values()], [saved])
  const urls = useImageUrls(garments, wardrobe)

  async function remove(id: string) {
    setDeleting(true)
    setError('')
    try {
      await outfits.deleteOutfit(id)
      setRemoved(previous => [...previous, id])
      setConfirmId(undefined)
      setStatus('Outfit deleted.')
    } catch { setError('Couldn’t delete this outfit. Try again.') }
    finally { setDeleting(false) }
  }

  return <section className="saved-outfits">
    <div className="wardrobe-heading"><h1>Saved outfits</h1><Link className="primary" to={routes.createOutfit}>Create outfit</Link></div>
    {status && <p role="status">{status}</p>}
    {!result ? <p role="status">Loading saved outfits…</p>
      : 'failed' in result ? <p role="alert">Couldn’t load saved outfits. <button onClick={retry}>Retry</button></p>
        : !saved.length ? <p>Save your first outfit to see it here.</p>
          : <ul className="outfit-gallery">{saved.map(outfit => <li key={outfit.id}>
            <Link className="outfit-card" to={editPath(outfit.id)}>
              <OutfitPreview document={outfit.document} imageUrls={urls} />
              <h2>{outfit.document.name}</h2>
            </Link>
            {confirmId === outfit.id ? <div className="outfit-confirm">
              <p>Delete {outfit.document.name}?</p>
              {error && <p role="alert">{error}</p>}
              <button disabled={deleting} onClick={() => { setConfirmId(undefined); setError('') }}>Cancel</button>
              <button disabled={deleting} onClick={() => void remove(outfit.id)}>{deleting ? 'Deleting…' : 'Delete outfit'}</button>
            </div> : <button className="text-button" disabled={deleting} onClick={() => { setConfirmId(outfit.id); setError('') }}>
              Delete<span className="sr-only"> {outfit.document.name}</span>
            </button>}
          </li>)}</ul>}
  </section>
}
