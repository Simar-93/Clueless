import type { OutfitDocument, OutfitPlacement } from '../contracts/outfits'

export interface EditorState {
  document: OutfitDocument
  history: OutfitDocument[]
  selectedId: string | null
}

export type EditorAction =
  | { type: 'select'; id: string | null }
  | { type: 'add'; id: string; garmentId: string }
  | { type: 'move'; id: string; x: number; y: number }
  | { type: 'scale' | 'rotate' | 'layer'; delta: number }
  | { type: 'duplicate'; id: string }
  | { type: 'remove' | 'undo' }

export function createEditor(document: OutfitDocument): EditorState {
  return { document, history: [], selectedId: null }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function viewportFor(canvas: OutfitDocument['canvas'], availableWidth: number) {
  const scale = Math.min(1, availableWidth / canvas.width)
  return { width: canvas.width * scale, height: canvas.height * scale, scale }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { document, history, selectedId } = state
  const { items, canvas } = document
  const selected = items.find((item) => item.id === selectedId)

  function commit(next: OutfitPlacement[], selection: string | null = selectedId) {
    return {
      document: { ...document, items: next },
      history: [...history, document],
      selectedId: selection,
    }
  }

  function update(id: string, fields: Partial<OutfitPlacement>) {
    return commit(items.map((item) => item.id === id ? { ...item, ...fields } : item), id)
  }

  switch (action.type) {
    case 'select':
      return { ...state, selectedId: action.id }
    case 'undo': {
      const previous = history.at(-1)
      if (!previous) return state
      return {
        document: previous,
        history: history.slice(0, -1),
        selectedId: previous.items.some((item) => item.id === selectedId) ? selectedId : null,
      }
    }
    case 'add':
      return commit([...items, {
        id: action.id,
        clothingItemId: action.garmentId,
        positionX: canvas.width / 2,
        positionY: canvas.height / 2,
        scale: 1,
        rotation: 0,
        zIndex: items.length,
      }], action.id)
    case 'move': {
      const item = items.find(({ id }) => id === action.id)
      if (!item) return state
      const positionX = clamp(action.x, 0, canvas.width)
      const positionY = clamp(action.y, 0, canvas.height)
      if (item.positionX === positionX && item.positionY === positionY) return state
      return update(item.id, { positionX, positionY })
    }
    case 'scale': {
      if (!selected) return state
      const scale = clamp(Math.round((selected.scale + action.delta) * 100) / 100, 0.2, 4)
      return selected.scale === scale ? state : update(selected.id, { scale })
    }
    case 'rotate':
      return selected ? update(selected.id, { rotation: (selected.rotation + action.delta) % 360 }) : state
    case 'layer': {
      if (!selected) return state
      const zIndex = selected.zIndex + action.delta
      if (zIndex < 0 || zIndex >= items.length) return state
      return commit(items.map((item) => {
        if (item.id === selected.id) return { ...item, zIndex }
        return item.zIndex === zIndex ? { ...item, zIndex: selected.zIndex } : item
      }))
    }
    case 'duplicate':
      return selected ? commit([...items, {
        ...selected,
        id: action.id,
        positionX: clamp(selected.positionX + 24, 0, canvas.width),
        positionY: clamp(selected.positionY + 24, 0, canvas.height),
        zIndex: items.length,
      }], action.id) : state
    case 'remove':
      return selected ? commit(items.filter((item) => item.id !== selected.id).map((item) => (
        item.zIndex > selected.zIndex ? { ...item, zIndex: item.zIndex - 1 } : item
      )), null) : state
  }
}
