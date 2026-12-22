import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { routes } from '../contracts/routes'
import { garmentUpload } from '../contracts/wardrobe'
import type { Category, Garment, RemoveBackground, Subcategory, WardrobeRepository } from '../contracts/wardrobe'
import type { ClosetRepository } from './repository'
import './wardrobe.css'

function useLoad<T>(load: () => Promise<T>, revision = 0) {
  const [state, setState] = useState<{ data?: T; failed?: boolean }>({})
  useEffect(() => {
    let current = true
    void load().then(data => { if (current) setState({ data }) }, () => { if (current) setState({ failed: true }) })
    return () => { current = false }
  }, [load, revision])
  return state
}

function Photo({ garment, repository }: { garment: Garment; repository: WardrobeRepository }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  const [refresh, setRefresh] = useState(false)
  useEffect(() => {
    let current = true
    void repository.getImageUrl(garment.cutoutKey ?? garment.originalKey).then(
      result => { if (current) setUrl(result) },
      () => { if (current) setFailed(true) },
    )
    return () => { current = false }
  }, [garment.cutoutKey, garment.originalKey, repository, refresh])

  function handleImageError() {
    if (refresh) setFailed(true)
    else {
      setUrl('')
      setRefresh(true)
    }
  }
  return (
    <div className="garment-photo">
      {url && !failed
        ? <img src={url} alt="" onError={handleImageError} />
        : failed ? <span>Photo unavailable</span> : null}
    </div>
  )
}

export function Home({ name, repository }: { name: string; repository: WardrobeRepository }) {
  const [revision, refresh] = useState(0)
  const { data, failed } = useLoad(repository.listRecentGarments, revision)
  return (
    <>
      <section className="home">
        <h1 className="greeting">Hi{name ? ` ${name}` : ' there'}, what will be your outfit today?</h1>
        <div className="wardrobe-actions">
          <Link className="primary" to={routes.createOutfit}>Create outfit</Link>
          <Link className="secondary" to={`${routes.closet}?add=1`}>Add item</Link>
        </div>
      </section>
      <section className="recent">
        <h2>Recently added</h2>
        {failed ? <p role="alert">Recent items couldn’t load. <button className="secondary" onClick={() => refresh(revision + 1)}>Retry</button></p>
          : !data ? <p role="status">Loading recent items…</p>
          : data.length ? <ul className="garment-grid">{data.map(item => (
            <li key={item.id}>
              <Link className="garment-card" to={`${routes.closet}#garment-${item.id}`}>
                <Photo key={item.cutoutKey ?? item.originalKey} garment={item} repository={repository} />
                <span>{item.label}</span>
              </Link>
            </li>
          ))}</ul> : <p>Add your first item to see it here.</p>}
      </section>
    </>
  )
}

interface ClosetProps {
  repository: ClosetRepository
  removeBackground?: RemoveBackground
}

export function Closet({ repository, removeBackground }: ClosetProps) {
  const [params, setParams] = useSearchParams()
  const [revision, refresh] = useState(0)
  const [editing, setEditing] = useState<Garment>()
  const [notice, setNotice] = useState('')
  const [archiveError, setArchiveError] = useState('')
  const [archiving, setArchiving] = useState('')
  const [retrying, setRetrying] = useState('')
  const [sectionCategory, setSectionCategory] = useState('')
  const categories = useLoad(repository.listCategories, revision)
  const subsections = useLoad(repository.listSubcategories, revision)
  const items = useLoad(repository.listActiveGarments, revision)
  const adding = params.has('add')
  const { hash: itemLink } = useLocation()
  const highlightedItem = useRef<HTMLElement>(null)

  useEffect(() => {
    if (itemLink && items.data) highlightedItem.current?.focus()
  }, [itemLink, items.data])

  function close() {
    setEditing(undefined)
    if (adding) setParams({}, { replace: true })
  }

  async function archive(item: Garment) {
    setArchiveError('')
    setArchiving(item.id)
    try {
      await repository.archiveGarment(item.id)
      setNotice(`${item.label} removed from Closet.`)
      refresh(revision + 1)
    } catch {
      setArchiveError('This item couldn’t be removed. Try again.')
    } finally {
      setArchiving('')
    }
  }

  async function retryCutout(item: Garment) {
    if (!removeBackground) return
    setNotice('')
    setArchiveError('')
    setRetrying(item.id)
    try {
      const url = await repository.getImageUrl(item.originalKey)
      const original = await fetch(url)
      if (!original.ok) throw new Error('Original photo could not be read')
      const result = await removeBackground(await original.blob())
      if (!result.ok) {
        setArchiveError('Background removal failed. The original photo is still saved.')
        return
      }
      await repository.attachCutout(item.id, result.cutout)
      setNotice(item.label + ' cutout saved.')
      refresh(current => current + 1)
    } catch {
      setArchiveError('Cutout couldn’t be saved. The original photo is still saved. Try again.')
    } finally {
      setRetrying('')
    }
  }

  const failed = categories.failed || subsections.failed || items.failed
  return (
    <section>
      <div className="wardrobe-heading">
        <h1>Closet</h1>
        {!adding && !editing && <button className="primary" onClick={() => setParams({ add: '1' })}>Add item</button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {archiveError && <p role="alert">{archiveError}</p>}
      {failed ? <p role="alert">Closet couldn’t load. <button className="secondary" onClick={() => refresh(revision + 1)}>Retry</button></p>
        : !categories.data || !subsections.data || !items.data ? <p role="status">Loading your closet…</p>
        : <>
          {(adding || editing) && <GarmentForm key={editing?.id ?? 'new'} repository={repository}
            categories={categories.data} subsections={subsections.data} garment={editing}
            removeBackground={removeBackground} onCancel={() => { close(); refresh(current => current + 1) }}
            onSave={(message) => { close(); setNotice(message); refresh(revision + 1) }} />}
          {!categories.data.length && <p>Closet categories are unavailable.</p>}
          {categories.data.map(category => {
            const groups = subsections.data!.filter(section => section.categoryId === category.id)
            const categoryItems = items.data!.filter(item => item.categoryId === category.id)
            return (
              <section className="closet-category" key={category.id}>
                <div className="wardrobe-heading">
                  <h2>{category.label}</h2>
                  <button className="secondary" onClick={() => setSectionCategory(sectionCategory === category.id ? '' : category.id)}>Add subsection</button>
                </div>
                {sectionCategory === category.id && <SubsectionForm save={async name => {
                  await repository.createSubcategory(category.id, name)
                  setSectionCategory('')
                  refresh(revision + 1)
                }} />}
                {[null, ...groups].map(group => {
                  const garments = categoryItems.filter(item => item.subcategoryId === (group?.id ?? null))
                  return (
                    <div className="closet-group" key={group?.id ?? 'unsectioned'}>
                      {group && <h3>{group.name}</h3>}
                      {garments.length ? <ul className="garment-grid">{garments.map(item => (
                        <li key={item.id}>
                          <article className="garment-card" id={`garment-${item.id}`} tabIndex={-1}
                            ref={itemLink === `#garment-${item.id}` ? highlightedItem : undefined}>
                            <Photo key={item.cutoutKey ?? item.originalKey} garment={item} repository={repository} />
                            <strong>{item.label}</strong>
                            <div className="wardrobe-actions">
                              <button className="text-button" onClick={() => { setParams({}); setEditing(item) }}>Edit<span className="sr-only"> {item.label}</span></button>
                              {removeBackground && item.processingStatus === 'failed' &&
                                <button className="text-button" disabled={Boolean(archiving || retrying)}
                                  onClick={() => void retryCutout(item)}>
                                  {retrying === item.id ? 'Removing background…' : 'Retry background removal'}
                                  <span className="sr-only"> for {item.label}</span>
                                </button>}
                              <button className="text-button" disabled={Boolean(archiving || retrying)} onClick={() => void archive(item)}>Remove<span className="sr-only"> {item.label}</span></button>
                            </div>
                          </article>
                        </li>
                      ))}</ul> : group ? <p>Add an item to {group.name}.</p> : !categoryItems.length && <p>Add your first item in {category.label}.</p>}
                    </div>
                  )
                })}
              </section>
            )
          })}
        </>}
    </section>
  )
}

function SubsectionForm({ save }: { save: (name: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError('')
    try { await save(name.trim()) } catch {
      setError('Subsection couldn’t be added. Check for a duplicate name and try again.')
    } finally { setBusy(false) }
  }

  return <form className="wardrobe-form" onSubmit={submit}>
    <label>Subsection name <input value={name} onChange={event => setName(event.target.value)} required /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Adding…' : 'Add subsection'}</button>
  </form>
}

interface FormProps extends ClosetProps {
  categories: Category[]
  subsections: Subcategory[]
  garment?: Garment
  onCancel: () => void
  onSave: (message: string) => void
}

function GarmentForm({ categories, subsections, garment, repository, removeBackground, onCancel, onSave }: FormProps) {
  const [categoryId, setCategoryId] = useState(garment?.categoryId ?? categories[0]?.id ?? '')
  const [subsectionId, setSubsectionId] = useState(garment?.subcategoryId ?? '')
  const [newSection, setNewSection] = useState('')
  const [madeSections, setMadeSections] = useState<Subcategory[]>([])
  const [file, setFile] = useState<File>()
  const [uploadId, setUploadId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [creatingSection, setCreatingSection] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const cutout = useRef<{ image: Blob | null } | undefined>(undefined)

  async function createSection() {
    if (!newSection.trim()) return
    setBusy(true)
    setError('')
    try {
      const section = await repository.createSubcategory(categoryId, newSection.trim())
      setMadeSections([...madeSections, section])
      setSubsectionId(section.id)
      setCreatingSection(false)
      setNewSection('')
    } catch {
      setError('Subsection couldn’t be added. Check for a duplicate name and try again.')
    } finally { setBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const label = String(new FormData(event.currentTarget).get('label')).trim()
    if (!label || !categoryId) { setError('Enter a name and select a category.'); return }
    if (!garment && (!file || !garmentUpload.mimeTypes.some(type => type === file.type)
      || file.size === 0 || file.size > garmentUpload.maxBytes)) {
      setError('Choose a JPEG, PNG, or WebP photo up to 10 MiB.')
      return
    }
    const metadata = { label, categoryId, subcategoryId: subsectionId || null }
    setBusy(true)
    try {
      if (garment) {
        await repository.updateGarment(garment.id, metadata)
        onSave('Item changes saved.')
      } else if (file) {
        if (!cutout.current) {
          let image: Blob | null = null
          try {
            const result = await removeBackground?.(file)
            if (result?.ok) image = result.cutout
            if (result?.ok === false && result.reason === 'decode') {
              setError('This photo couldn’t be opened. Choose another photo.')
              return
            }
          } catch { /* Keep the original if local inference cannot run. */ }
          cutout.current = { image }
        }
        setAttempted(true)
        await repository.createGarment({ id: uploadId, metadata, original: file, cutout: cutout.current.image })
        onSave(removeBackground && !cutout.current.image ? 'Background removal failed. Item added with the original photo. You can retry from Closet.' : 'Item added.')
      }
    } catch {
      setError('Item couldn’t be saved. Try again.')
    } finally { setBusy(false) }
  }

  async function cancel() {
    if (!attempted) {
      onCancel()
      return
    }

    setError('')
    setCancelling(true)
    try {
      await repository.discardStagedUpload(uploadId)
      onCancel()
    } catch {
      setError('Temporary photos couldn’t be removed. Try Cancel again.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <form className="wardrobe-form" onSubmit={submit}>
      <h2>{garment ? 'Edit item' : 'Add item'}</h2>
      <fieldset disabled={busy || cancelling}>
        <label>Item name <input name="label" defaultValue={garment?.label} autoFocus required /></label>
        <label>Category <select value={categoryId} onChange={event => {
          setCategoryId(event.target.value); setSubsectionId(''); setCreatingSection(false)
        }} required>
          {categories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
        </select></label>
        <label>Subsection <select value={subsectionId} onChange={event => setSubsectionId(event.target.value)}>
          <option value="">No subsection</option>
          {[...subsections, ...madeSections].filter(section => section.categoryId === categoryId).map(section => (
            <option key={section.id} value={section.id}>{section.name}</option>
          ))}
        </select></label>
        {creatingSection ? <div className="wardrobe-actions subsection-entry">
          <label>New subsection <input value={newSection} onChange={event => setNewSection(event.target.value)} /></label>
          <button type="button" className="secondary" onClick={() => void createSection()}>Add subsection</button>
        </div> : <button type="button" className="text-button" onClick={() => setCreatingSection(true)}>Create subsection</button>}
        {!garment && <label>Photo <input type="file" aria-describedby="photo-tip" accept={garmentUpload.mimeTypes.join(',')} required disabled={attempted}
          onChange={event => {
            setFile(event.target.files?.[0]); setUploadId(crypto.randomUUID()); cutout.current = undefined
          }} /><span className="photo-tip" id="photo-tip">Photograph one garment laid flat on a neutral surface.</span></label>}
        {error && <p role="alert">{error}</p>}
        <div className="wardrobe-actions">
          <button className="primary">{busy ? 'Saving…' : garment ? 'Save changes' : 'Add item'}</button>
          <button type="button" className="secondary" onClick={() => void cancel()}>{cancelling ? 'Cancelling…' : 'Cancel'}</button>
        </div>
      </fieldset>
    </form>
  )
}
