export interface CategoryOption {
  id: string
  name: string
  parentName: string | null
}

export function toCategoryOptions(
  rows: { id: string; name: string; parent_id: string | null }[],
): CategoryOption[] {
  const byId = new Map(rows.map((r) => [r.id, r]))

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    parentName: r.parent_id ? (byId.get(r.parent_id)?.name ?? null) : null,
  }))
}
