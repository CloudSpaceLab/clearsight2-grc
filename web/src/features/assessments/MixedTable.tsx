import { QuestionQualitySettings } from './QuestionQualitySettings'
import { columnKey, columnTitle, groupedRows, labelCell, newTableRow, rowKey, rowTitle } from './mixedTableModel'
import type { SimpleQuestion } from './simpleFormModel'

type Props = {cells:SimpleQuestion[]; disabled:boolean; remaining:number; update:(cells:SimpleQuestion[])=>void}

export function MixedTableEditor({cells,disabled,remaining,update}:Props) {
  const rows = groupedRows(cells)
  const first = rows[0]
  if (!first?.length) return null
  function updateColumn(cell:SimpleQuestion, patch:(q:SimpleQuestion)=>SimpleQuestion) {
    update(cells.map(q=>columnKey(q)===columnKey(cell)?patch(q):q))
  }
  return <fieldset disabled={disabled} className="mixed-table-editor"><legend>Table columns and rows</legend>
    <div className="mixed-table-scroll" tabIndex={0}><table><thead><tr><th scope="col">Item</th>{first.map(cell=><th scope="col" key={cell.id}>
      <input aria-label="Column name" maxLength={70} value={columnTitle(cell)} onChange={e=>updateColumn(cell,q=>labelCell(q,rowTitle(q),e.target.value))}/>
      <select aria-label={columnTitle(cell)+' column type'} value={cell.type} onChange={e=>updateColumn(cell,q=>({...q,type:e.target.value==='dropdown'?'dropdown':'short_text',validation_binding:undefined,options:e.target.value==='dropdown'?['Open','Complete']:[]}))}><option value="short_text">Text answer</option><option value="dropdown">Dropdown</option></select>
      {cell.type==='dropdown'&&<label>Choices (one per line)<textarea value={cell.options.join('\n')} onChange={e=>updateColumn(cell,q=>({...q,options:e.target.value.split('\n')}))}/></label>}
    <details><summary>Column rules</summary><QuestionQualitySettings field={cell} editable={!disabled} update={patch=>updateColumn(cell,q=>({...q,...patch}))}/></details></th>)}<th scope="col">Actions</th></tr></thead><tbody>{rows.map((row,i)=><tr key={rowKey(row[0]!)}>
      <th scope="row"><input aria-label={'Item '+(i+1)} maxLength={90} value={rowTitle(row[0]!)} onChange={e=>update(cells.map(q=>rowKey(q)===rowKey(row[0]!)?labelCell(q,e.target.value,columnTitle(q)):q))}/></th>
      {row.map(q=><td key={q.id}>{q.type==='dropdown'?'Select…':'Answer…'}</td>)}
      <td><button type="button" disabled={rows.length===1} aria-label={'Remove item '+(i+1)} onClick={()=>update(cells.filter(q=>rowKey(q)!==rowKey(row[0]!)))}>×</button></td>
    </tr>)}</tbody></table></div>
    <button className="simple-text" type="button" disabled={remaining<first.length} onClick={()=>update([...cells,...newTableRow(first[0]!.sectionId!,'Item '+(rows.length+1),first)])}>+ Add row</button>
  </fieldset>
}
export function MixedTablePreview({cells,invalid}:{cells:SimpleQuestion[];invalid:string[]}) {
  const rows=groupedRows(cells)
  return <div className="mixed-table-scroll" role="region" aria-label="Table answers" tabIndex={0}><table><thead><tr><th>Item</th>{rows[0]?.map(q=><th key={q.id}>{columnTitle(q)}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={rowKey(row[0]!)}><th scope="row">{rowTitle(row[0]!)}</th>{row.map(q=><td data-preview-id={q.id} key={q.id}>{q.type==='dropdown'?<select aria-label={q.label} required={q.required} aria-invalid={invalid.includes(q.id)} defaultValue=""><option value="">Select…</option>{q.options.map((o,i)=><option key={i}>{o}</option>)}</select>:<input aria-label={q.label} required={q.required} aria-invalid={invalid.includes(q.id)}/>}</td>)}</tr>)}</tbody></table></div>
}
