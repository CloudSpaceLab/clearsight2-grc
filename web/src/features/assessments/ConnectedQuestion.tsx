import { useState } from 'react'
import { Icon } from '../../shared/Icons'
import { RecordDialog } from '../programs/RecordDialog'
import { QuestionQualitySettings } from './QuestionQualitySettings'
import { defaultRecipe, operators, recipes } from './checkRecipes'
import type { Recipe } from './checkRecipes'
import { simpleTypes } from './simpleFormModel'
import type { SimpleQuestion, SimpleType } from './simpleFormModel'
import './connectedQuestion.css'

type Props = {q:SimpleQuestion; index:number; editable:boolean; change:(patch:Partial<SimpleQuestion>)=>void; changeType:(type:SimpleType)=>void; duplicate:()=>void; remove:()=>void; insert:()=>void}
export function ConnectedQuestion({q,index,editable,change,changeType,duplicate,remove,insert}:Props) {
  const [dialog,setDialog]=useState<'source'|'rules'>()
  const [recipe,setRecipe]=useState<Recipe>()
  const [mode,setMode]=useState<'person'|'connected'>('person')
  const check=q.check_recipe
  function openSource(){
    setMode(check?'connected':'person')
    setRecipe(check ? {...check} : defaultRecipe('uptime'))
    setDialog('source')
  }
  return <article className="connected-question" aria-label={q.label || 'New question'}>
    <div className="cq-top"><span>{String(index+1).padStart(2,'0')}</span><div>
      <input aria-label={'Question '+(index+1)} value={q.label} disabled={!editable} onChange={e=>change({label:e.target.value})} maxLength={200}/>
      <input aria-label="Hint for respondents" placeholder="Add a hint for respondents (optional)" value={q.definition?.description||''} disabled={!editable} maxLength={1000} onChange={e=>change({definition:{...q.definition,description:e.target.value}})}/>
    </div><details><summary aria-label="Question actions">···</summary><button disabled={!editable} onClick={duplicate}>Duplicate</button><button disabled={!editable} onClick={remove}>Remove</button></details></div>
    {check && <button className="cq-source" onClick={openSource}><Icon name="link"/><span><strong>{recipes[check.kind][0]}</strong><small>{check.endpoint}</small><small>Pass when {operators[check.operator]} <b>{check.threshold} {check.unit}</b> · {check.window}</small></span><span>Edit check ›</span></button>}
    {check?.kind==='length' && <p>Length check only — does not establish encryption.</p>}
    <footer><select aria-label="Answer type" disabled={!editable} value={q.type} onChange={e=>changeType(e.target.value as SimpleType)}>{Object.entries(simpleTypes).map(([v,label])=><option key={v} value={v}>{v==='decimal'?'Number':label}</option>)}</select>
      <button onClick={openSource}><Icon name="link"/>{check?'Connected data':'Person answers'}</button>
      <button onClick={()=>setDialog('rules')}>Rules</button><label><input type="checkbox" checked={q.required} disabled={!editable} onChange={e=>change({required:e.target.checked})}/>Required</label></footer>
    <button className="cq-insert" aria-label="Insert question below" disabled={!editable} onClick={insert}>+</button>
    {dialog==='source' && recipe && <RecordDialog title="How is this answered?" eyebrow={q.label} onClose={()=>setDialog(undefined)}>
      <form className="cq-form" onSubmit={e=>{e.preventDefault();change({check_recipe:mode==='connected'?recipe:undefined,...(mode==='person'?{validation_binding:undefined}:{})});setDialog(undefined)}}>
        <fieldset disabled={!editable}><label><input type="radio" checked={mode==='person'} onChange={()=>setMode('person')}/>Person answers</label><label><input type="radio" checked={mode==='connected'} onChange={()=>setMode('connected')}/>Connected data</label></fieldset>
        {mode==='connected' && <fieldset disabled={!editable}><label>What do you want to check?<select value={recipe.kind} onChange={e=>setRecipe(defaultRecipe(e.target.value as Recipe['kind']))}>{Object.entries(recipes).map(([id,r])=><option key={id} value={id}>{r[0]}</option>)}</select></label>
          {(['endpoint','path','threshold','unit','window'] as const).map((key,i)=><label key={key}>{['Endpoint or approved query','Value path','Threshold','Unit','Observation window'][i]}<input required={key==='endpoint'||key==='window'} maxLength={key==='endpoint'?512:key==='unit'?40:key==='window'?80:160} value={recipe[key]} onChange={e=>setRecipe({...recipe,[key]:e.target.value})}/></label>)}
          <label>Pass when<select value={recipe.operator} onChange={e=>setRecipe({...recipe,operator:e.target.value as Recipe['operator']})}>{Object.entries(operators).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <small>Execution requires an approved source binding.</small></fieldset>}
        <button className="button primary" disabled={!editable}>Save settings</button>
      </form></RecordDialog>}
    {dialog==='rules' && <RecordDialog title="Question rules" eyebrow={q.label} onClose={()=>setDialog(undefined)}><QuestionQualitySettings field={q} editable={editable} update={change} showSourceVerification={!!check}/><button className="button" onClick={()=>setDialog(undefined)}>Done</button></RecordDialog>}
  </article>
}
