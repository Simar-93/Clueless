import { describe, expect, it } from 'vitest'
import { fixtureOutfit } from '../contracts/fixtures'
import { defaultCanvas } from '../contracts/outfits'
import { createEditor, editorReducer, viewportFor } from './model'

describe('outfit editor', () => {
  it('records one undo entry for a completed drag and none for an unchanged position', () => {
    const initial = createEditor(fixtureOutfit.document)
    const item = initial.document.items[0]
    const moved = editorReducer(initial, { type: 'move', id: item.id, x: 600, y: 140 })
    expect(moved.document.items[0]).toMatchObject({ positionX: 600, positionY: 140 })
    expect(moved.history).toHaveLength(1)
    expect(editorReducer(moved, { type: 'move', id: item.id, x: 600, y: 140 })).toBe(moved)
    expect(editorReducer(moved, { type: 'undo' }).document).toBe(initial.document)
  })

  it('places the same garment more than once with distinct instance IDs', () => {
    const initial = createEditor({ name: 'New outfit', canvas: defaultCanvas, items: [] })
    const first = editorReducer(initial, { type: 'add', id: 'first', garmentId: 'top' })
    const second = editorReducer(first, { type: 'add', id: 'second', garmentId: 'top' })
    const duplicate = editorReducer(second, { type: 'duplicate', id: 'duplicate' })
    expect(duplicate.document.items.map(({ id, clothingItemId, zIndex }) => [id, clothingItemId, zIndex]))
      .toEqual([['first', 'top', 0], ['second', 'top', 1], ['duplicate', 'top', 2]])
  })

  it('scales, rotates, reorders and removes the selected garment', () => {
    let state = createEditor(fixtureOutfit.document)
    const id = state.document.items[0].id
    state = editorReducer(state, { type: 'select', id })
    state = editorReducer(state, { type: 'scale', delta: 0.1 })
    state = editorReducer(state, { type: 'rotate', delta: 15 })
    state = editorReducer(state, { type: 'layer', delta: 1 })
    expect(state.document.items[0]).toMatchObject({ scale: 1.1, rotation: 5, zIndex: 1 })
    expect(state.document.items[1].zIndex).toBe(0)
    state = editorReducer(state, { type: 'remove' })
    expect(state.document.items.map(({ zIndex }) => zIndex)).toEqual([0])
    expect(state.selectedId).toBeNull()
  })

  it('projects logical dimensions into the viewport without changing the document', () => {
    const { document } = createEditor(fixtureOutfit.document)
    const snapshot = JSON.stringify(document)
    expect(viewportFor(document.canvas, 480)).toEqual({ width: 480, height: 360, scale: 0.5 })
    expect(viewportFor(document.canvas, 1440)).toEqual({ width: 960, height: 720, scale: 1 })
    expect(JSON.stringify(document)).toBe(snapshot)
  })
})
