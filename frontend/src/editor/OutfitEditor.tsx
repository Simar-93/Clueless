import { useEffect, useId, useReducer, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { Group, Image as KonvaImage, Layer, Rect, Stage } from 'react-konva'
import type { OutfitDocument, OutfitPlacement, SaveOutfitInput, SaveOutfitResult } from '../contracts/outfits'
import type { Garment } from '../contracts/wardrobe'
import { createEditor, editorReducer, viewportFor } from './model'
import './editor.css'

interface OutfitEditorProps {
  initialDocument: OutfitDocument
  garments: readonly Garment[]
  imageUrls: Readonly<Record<string, string>>
  outfitId?: string
  initialRevision: number
  onSave: (input: SaveOutfitInput) => Promise<SaveOutfitResult>
  onCreated: (id: string) => void
}

function CanvasGarment({ item, url, selected, onSelect, onMove }: {
  item: OutfitPlacement
  url: string | undefined
  selected: boolean
  onSelect?: () => void
  onMove?: (x: number, y: number) => void
}) {
  const [image, setImage] = useState<HTMLImageElement>()
  useEffect(() => {
    if (!url) return
    const source = new Image()
    source.onload = () => setImage(source)
    source.src = url
    return () => { source.onload = null }
  }, [url])

  const loaded = image?.getAttribute('src') === url ? image : undefined
  const fit = loaded ? 240 / Math.max(loaded.naturalWidth, loaded.naturalHeight) : 1
  const width = loaded ? loaded.naturalWidth * fit : 168
  const height = loaded ? loaded.naturalHeight * fit : 168

  return (
    <Group
      x={item.positionX}
      y={item.positionY}
      scaleX={item.scale}
      scaleY={item.scale}
      rotation={item.rotation}
      draggable={Boolean(onMove)}
      listening={Boolean(onSelect)}
      onPointerDown={onSelect}
      onDragStart={onSelect}
      onDragEnd={(event) => {
        onMove?.(event.target.x(), event.target.y())
        event.target.position({ x: item.positionX, y: item.positionY })
      }}
    >
      <Rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        stroke={selected ? '#8B6B4A' : undefined}
        strokeScaleEnabled={false}
        dash={[5, 5]}
        fill={loaded ? 'transparent' : '#F6D9DE'}
      />
      {loaded && <KonvaImage x={-width / 2} y={-height / 2} width={width} height={height} image={loaded} listening={false} />}
    </Group>
  )
}

export function OutfitEditor({ initialDocument, garments, imageUrls, outfitId, initialRevision, onSave, onCreated }: OutfitEditorProps) {
  const [state, dispatch] = useReducer(editorReducer, initialDocument, createEditor)
  const { document, history, selectedId } = state
  const { canvas } = document
  const [name, setName] = useState(initialDocument.name)
  const [saved, setSaved] = useState({ document: initialDocument, revision: initialRevision, name: initialDocument.name })
  const [id] = useState(() => outfitId ?? crypto.randomUUID())
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const dirty = saved.document !== document || saved.name !== name.trim()
  const blocker = useBlocker(dirty || saving)

  useEffect(() => {
    if (!dirty && !saving) return
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty, saving])

  useEffect(() => {
    if (!outfitId && saved.revision > 0 && !dirty && !saving) onCreated(id)
  }, [outfitId, saved.revision, dirty, saving, id, onCreated])

  async function save() {
    if (!name.trim() || saving) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const result = await onSave({ outfitId: id, expectedRevision: saved.revision, document: { ...document, name: name.trim() } })
      if (!result.ok) {
        setError('This outfit changed elsewhere. Your edits are still here. Reopen the saved outfit to see the latest version.')
        return
      }
      setSaved({ document, revision: result.revision, name: name.trim() })
      setMessage('Outfit saved.')
    } catch {
      setError('Couldn’t save this outfit. Your edits are still here. Try again.')
    } finally {
      setSaving(false)
    }
  }
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const layerListId = useId()

  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const viewport = viewportFor(canvas, width)
  const layers = [...document.items].sort((a, b) => a.zIndex - b.zIndex)
  const selected = layers.find((item) => item.id === selectedId)
  const garmentById = new Map(garments.map((garment) => [garment.id, garment]))
  const activeGarments = garments.filter(({ archivedAt }) => !archivedAt)

  function nudge(x: number, y: number) {
    if (selected) dispatch({
      type: 'move', id: selected.id, x: selected.positionX + x, y: selected.positionY + y,
    })
  }

  return (
    <section className="outfit-editor" aria-label="Outfit editor">
      <div className="editor-workspace">
        <div className="editor-heading">
          <h1>{outfitId ? 'Edit outfit' : 'Create outfit'}</h1>
          <button type="button" disabled={!history.length} onClick={() => dispatch({ type: 'undo' })}>Undo</button>
        </div>
        <form className="outfit-save" onSubmit={(event) => { event.preventDefault(); void save() }}>
          <label>Outfit name <input required value={name} onChange={(event) => setName(event.target.value)} /></label>
          <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save outfit'}</button>
        </form>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        {blocker.state === 'blocked' && <div className="outfit-confirm" role="alert">
          <p>{saving ? 'Your outfit is still saving.' : 'Leave this outfit? Unsaved changes will be lost.'}</p>
          <button type="button" onClick={() => blocker.reset()}>Keep editing</button>
          <button type="button" disabled={saving} onClick={() => blocker.proceed()}>Leave outfit</button>
        </div>}
        <div className="editor-canvas" ref={frame} style={{ aspectRatio: canvas.width + ' / ' + canvas.height }}>
          <div aria-hidden="true">
            <Stage
              width={viewport.width}
              height={viewport.height}
              scaleX={viewport.scale}
              scaleY={viewport.scale}
              onPointerDown={(event) => {
                if (event.target === event.target.getStage()) dispatch({ type: 'select', id: null })
              }}
            >
              <Layer>
                {layers.map((item) => (
                  <CanvasGarment key={item.id} item={item} selected={selectedId === item.id}
                    url={imageUrls[item.clothingItemId]}
                    onSelect={() => dispatch({ type: 'select', id: item.id })}
                    onMove={(x, y) => dispatch({ type: 'move', id: item.id, x, y })}
                  />
                ))}
              </Layer>
            </Stage>
          </div>
          {!layers.length && <p className="editor-empty">Add a garment to start your outfit.</p>}
        </div>
      </div>
      <aside className="editor-tools">
        <section>
          <h2>Wardrobe</h2>
          {activeGarments.length ? (
            <ul className="editor-picker">
              {activeGarments.map((garment) => (
                <li key={garment.id}>
                  <button type="button" onClick={() => dispatch({
                    type: 'add', garmentId: garment.id, id: crypto.randomUUID(),
                  })}>
                    {imageUrls[garment.id] && <img src={imageUrls[garment.id]} alt="" />}
                    Add {garment.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>No garments available.</p>}
        </section>
        <section aria-labelledby={layerListId}>
          <h2 id={layerListId}>Layers</h2>
          {layers.length > 0 && (
            <ol className="editor-layers">
              {[...layers].reverse().map((item) => (
                <li key={item.id}>
                  <button type="button" aria-pressed={item.id === selectedId}
                    onClick={() => dispatch({ type: 'select', id: item.id })}
                  >
                    {garmentById.get(item.clothingItemId)?.label ?? 'Unavailable garment'}
                  </button>
                </li>
              ))}
            </ol>
          )}
          <fieldset disabled={!selected} className="editor-actions">
            <legend>Adjust selected garment</legend>
            <button type="button" onClick={() => nudge(-12, 0)}>Move left</button>
            <button type="button" onClick={() => nudge(12, 0)}>Move right</button>
            <button type="button" onClick={() => nudge(0, -12)}>Move up</button>
            <button type="button" onClick={() => nudge(0, 12)}>Move down</button>
            <button type="button" onClick={() => dispatch({ type: 'scale', delta: -0.1 })}>Make smaller</button>
            <button type="button" onClick={() => dispatch({ type: 'scale', delta: 0.1 })}>Make larger</button>
            <button type="button" onClick={() => dispatch({ type: 'rotate', delta: -15 })}>Rotate left</button>
            <button type="button" onClick={() => dispatch({ type: 'rotate', delta: 15 })}>Rotate right</button>
            <button type="button" disabled={selected?.zIndex === 0} onClick={() => dispatch({ type: 'layer', delta: -1 })}>Send back</button>
            <button type="button" disabled={selected?.zIndex === layers.length - 1} onClick={() => dispatch({ type: 'layer', delta: 1 })}>Bring forward</button>
            <button type="button" onClick={() => dispatch({ type: 'duplicate', id: crypto.randomUUID() })}>Duplicate</button>
            <button type="button" onClick={() => dispatch({ type: 'remove' })}>Remove</button>
          </fieldset>
        </section>
      </aside>
    </section>
  )
}

export function OutfitPreview({ document, imageUrls }: Pick<OutfitEditorProps, 'imageUrls'> & { document: OutfitDocument }) {
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!frame.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  const viewport = viewportFor(document.canvas, width)
  return <div aria-hidden="true" className="editor-canvas" ref={frame}
    style={{ aspectRatio: document.canvas.width + ' / ' + document.canvas.height }}>
    <Stage width={viewport.width} height={viewport.height} scaleX={viewport.scale} scaleY={viewport.scale} listening={false}>
      <Layer>
        {[...document.items].sort((a, b) => a.zIndex - b.zIndex).map(item =>
          <CanvasGarment key={item.id} item={item} url={imageUrls[item.clothingItemId]} selected={false} />
        )}
      </Layer>
    </Stage>
  </div>
}
