export type StarterPreview = {
  code: string
  title: string
  form_template_id: string
  form_template_version: number
  fields: { id: string }[]
}

export function parseStarterPreview(value: unknown): StarterPreview[] {
  const items = (value as { items?: unknown } | null)?.items
  if (items === null) return []
  if (!Array.isArray(items)) throw Error('Invalid starter requirement list')
  const codes = new Set<string>()
  for (const item of items) {
    if (!item || typeof item.code !== 'string' || !item.code.trim() || codes.has(item.code)
      || typeof item.title !== 'string' || !item.title.trim()
      || typeof item.form_template_id !== 'string' || !item.form_template_id
      || !Number.isSafeInteger(item.form_template_version) || item.form_template_version < 1
      || !Array.isArray(item.fields) || item.fields.some((field: { id?: unknown } | null) => typeof field?.id !== 'string' || !field.id)) {
      throw Error('Invalid starter requirement')
    }
    codes.add(item.code)
  }
  return items
}

export function starterQuestionCount(requirements: StarterPreview[]) {
  return new Set(requirements.flatMap(requirement => requirement.fields.map(field =>
    JSON.stringify([requirement.form_template_id, requirement.form_template_version, field.id])
  ))).size
}
