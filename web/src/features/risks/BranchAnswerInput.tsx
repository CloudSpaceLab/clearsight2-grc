import { ResponseInput } from '../assessments/AssignedAssessment'
import type { Answer, Field } from '../programs/v1Client'

export function BranchAnswerInput({ field, answer, disabled, onChange }: {
  field: Field; answer: Answer; disabled: boolean; onChange: (answer: Answer) => void
}) {
  const boolean = field.type === 'yes_no' || field.type === 'single_select' &&
    field.options?.length === 2 && field.options.includes('Yes') && field.options.includes('No')
  if (!boolean && !['integer', 'decimal', 'currency'].includes(field.type)) {
    return <ResponseInput field={field} label={field.label} answer={answer} disabled={disabled} onChange={onChange}/>
  }
  if (!boolean) return <div className="branch-number-answer">
    <ResponseInput field={field} label={field.type === 'currency' ? 'Amount (NGN)' : field.type === 'decimal' ? 'Hours' : 'Count'}
      accessibleLabel={field.label} answer={answer} disabled={disabled} onChange={onChange}/>
  </div>
  return <div className="branch-boolean-answer" role="group" aria-label={field.label}>
    {['Yes', 'No'].map(value => <button type="button" key={value} aria-pressed={answer.text === value}
      disabled={disabled} onClick={() => onChange({ text: value })}>{value}</button>)}
  </div>
}
