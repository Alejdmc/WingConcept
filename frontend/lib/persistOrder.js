/** Swap two items in a list and re-index order values from `start`. */
export function reorderList(items, fromIndex, toIndex, orderKey = 'orden') {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return items
  if (fromIndex >= items.length || toIndex >= items.length) return items

  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)

  return next.map((item, index) => ({
    ...item,
    [orderKey]: index,
  }))
}

/**
 * Apply re-indexed items to the full state list and keep it sorted by the order key,
 * so the row actually moves on screen (items not in `reordered` keep their value).
 */
export function applyReorder(prevItems, reordered, { orderKey = 'orden', getId = (item) => item.id } = {}) {
  const map = new Map(reordered.map((item) => [getId(item), item]))
  return prevItems
    .map((item) => map.get(getId(item)) || item)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item[orderKey] ?? 0) - (b.item[orderKey] ?? 0) || a.index - b.index)
    .map(({ item }) => item)
}

const CHUNK_SIZE = 6

/** Persist order field changes via individual update calls (a few at a time). */
export async function persistOrderChanges(items, previousItems, { orderKey = 'orden', getId, update }) {
  const prevMap = new Map(previousItems.map((item) => [getId(item), item[orderKey]]))
  const changed = items.filter((item) => prevMap.get(getId(item)) !== item[orderKey])

  for (let i = 0; i < changed.length; i += CHUNK_SIZE) {
    const chunk = changed.slice(i, i + CHUNK_SIZE)
    await Promise.all(chunk.map((item) => update(getId(item), { [orderKey]: item[orderKey] }, item)))
  }

  return changed.length
}
