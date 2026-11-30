export const intakeDefaults = {
  legal_name: '', registration_ref: '', jurisdiction: '', trading_name: '', website_domain: '', registered_address: '',
  service_name: '', criticality: 'STANDARD', privacy_role: 'NONE', effective_from: '', renewal_at: '',
}
type IntakeValues = typeof intakeDefaults
export type IntakeDraft = { id: string; supplierId: string; step: number; values: IntakeValues; updatedAt: string }

export function readIntakeDrafts(key: string): IntakeDraft[] {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((entry): entry is IntakeDraft =>
      !!entry && typeof entry.id === 'string' && typeof entry.supplierId === 'string'
      && Number.isInteger(entry.step) && entry.step >= 0 && entry.step < 4
      && typeof entry.updatedAt === 'string' && Number.isFinite(Date.parse(entry.updatedAt))
      && entry.values && Object.keys(intakeDefaults).every(field => typeof entry.values[field] === 'string'))
  } catch { return [] }
}

export function writeIntakeDraft(key: string, draft: IntakeDraft) {
  const previous = readIntakeDrafts(key).filter(item => item.id !== draft.id)
  sessionStorage.setItem(key, JSON.stringify([draft, ...previous]))
}

export function removeIntakeDraft(key: string, id: string) {
  try {
    sessionStorage.setItem(key, JSON.stringify(readIntakeDrafts(key).filter(item => item.id !== id)))
  } catch { /* A committed service does not depend on browser draft storage. */ }
}
