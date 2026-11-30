import type { SimpleQuestion } from './simpleFormModel'

const token = () => crypto.randomUUID().replaceAll('-', '')
export const tableSectionId = () => 'table_' + token()
export const isTableSection = (id: string) => /^table_[a-f0-9]{32}$/.test(id)
export const isTableCell = (q: SimpleQuestion) => /^cell_[a-f0-9]{32}_[a-f0-9]{32}$/.test(q.id)
export const rowKey = (q: SimpleQuestion) => q.id.split('_')[1]
export const columnKey = (q: SimpleQuestion) => q.id.split('_')[2]
export const rowTitle = (q: SimpleQuestion) => q.definition?.description || ''
export const columnTitle = (q: SimpleQuestion) => q.label.slice(rowTitle(q).length + 3)
export function labelCell(q: SimpleQuestion, row: string, column: string): SimpleQuestion {
  return {...q, label: row + ' · ' + column, definition: {...q.definition, description: row}}
}
export function newTableRow(sectionId: string, title: string, columns?: SimpleQuestion[]): SimpleQuestion[] {
  const row = token()
  const definitions = columns?.map(q => ({key:columnKey(q), name:columnTitle(q), type:q.type, options:[...q.options], required:q.required})) || [
    {key:token(), name:'Status', type:'dropdown' as const, options:['Open','In progress','Complete'], required:true},
    {key:token(), name:'Owner', type:'short_text' as const, options:[], required:true},
  ]
  return definitions.map((c,index) => labelCell({validation_binding:columns?.[index]?.validation_binding,answer_validity_days:columns?.[index]?.answer_validity_days,id:'cell_' + row + '_' + c.key, sectionId, type:c.type, label:'', options:c.options, required:c.required, followUp:[]}, title, c.name))
}
export function groupedRows(cells: SimpleQuestion[]) {
  const rows = new Map<string, SimpleQuestion[]>()
  for (const cell of cells) {
    const key = rowKey(cell)!
    const row = rows.get(key) || []
    row.push(cell)
    rows.set(key, row)
  }
  return [...rows.values()]
}
