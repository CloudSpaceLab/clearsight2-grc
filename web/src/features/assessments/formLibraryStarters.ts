import { defaultRecipe } from './checkRecipes.ts'
import { simpleDraft, simpleQuestion } from './simpleFormModel.ts'
import type { SimpleQuestion } from './simpleFormModel.ts'

type Prompt = Pick<SimpleQuestion, 'label' | 'type'> & Partial<Pick<SimpleQuestion, 'options' | 'rows' | 'columns'>>

const controlPrompts: Prompt[] = [
  { label: 'Branch or operating unit', type: 'short_text' },
  { label: 'Assessment date', type: 'date' },
  { label: 'Control operating effectiveness', type: 'grid_radio', rows: ['Cash reconciliation', 'Payment authorization', 'User access review'], columns: ['Effective', 'Partially effective', 'Ineffective', 'Not applicable'] },
  { label: 'Evidence available for each control', type: 'grid_checkbox', rows: ['Cash reconciliation', 'Payment authorization', 'User access review'], columns: ['Policy', 'System log', 'Sample testing', 'Walkthrough'] },
  { label: 'Is multi-factor authentication enforced for privileged accounts?', type: 'yes_no' },
  { label: 'Date of the latest privileged-access review', type: 'date' },
  { label: 'Privileged-access review evidence', type: 'file' },
  { label: 'Describe any unresolved exceptions and the agreed actions', type: 'long_text' },
  { label: 'I confirm these answers reflect the scoped assessment', type: 'attestation' },
]
const vendorPrompts: Prompt[] = [
  { label: 'Accountable vendor contact', type: 'short_text' },
  { label: 'Data categories handled', type: 'multi_select', options: ['Customer identifiers', 'Payment data', 'Employee data', 'No personal data'] },
  { label: 'Service-by-service assurance', type: 'grid_radio', rows: ['Core banking hosting', 'Payment gateway'], columns: ['Reviewed', 'Follow-up required', 'Not applicable'] },
  { label: 'Material service interruption this quarter?', type: 'yes_no' },
  { label: 'Incident and recovery summary', type: 'long_text' },
  { label: 'Independent assurance report', type: 'file' },
  { label: 'I attest that this response covers the named engagement', type: 'attestation' },
]
const technicalPrompts = [
  ['Payments API availability', 'percentage'], ['Website response time', 'decimal'],
  ['API reports idempotency support', 'yes_no'], ['Protected column storage length', 'integer'],
  ['Configured column encryption algorithm', 'short_text'],
] as const

export const libraryStarters = [
  { kind: 'control', title: 'Control assessment', name: 'Branch control self-assessment', icon: 'form', description: 'Ratings, supporting documents and sign-off.', count: controlPrompts.length },
  { kind: 'vendor', title: 'Vendor review', name: 'Outsourced service assurance', icon: 'vendors', description: 'Questionnaire and service-by-service table.', count: vendorPrompts.length },
  { kind: 'technical', title: 'Automated checks', name: 'Technical control verification', icon: 'link', description: 'Availability, response time and data checks.', count: technicalPrompts.length },
] as const
export type StarterKind = typeof libraryStarters[number]['kind']

export function newLibraryDraft(name: string, kind?: 'control' | 'vendor') {
  const draft = simpleDraft()
  draft.name = name
  if (kind) {
    const starter = libraryStarters.find(item => item.kind === kind)!
    draft.purpose = starter.description
    draft.questions = (kind === 'control' ? controlPrompts : vendorPrompts).map(prompt => ({
      ...simpleQuestion(), ...structuredClone(prompt),
      required: !(kind === 'vendor' && prompt.label === 'Incident and recovery summary'),
    }))
  }
  return draft
}

export function newTechnicalDraft(name: string) {
  const draft = simpleDraft()
  draft.name = name
  draft.purpose = 'Configure approved data sources to verify these technical controls.'
  draft.metadata = {tags: ['integration']}
  draft.questions = technicalPrompts.map(([label, type], i) => ({ ...simpleQuestion(), label, type, check_recipe: defaultRecipe((['uptime','latency','api','length','encryption'] as const)[i]!) }))
  return draft
}
