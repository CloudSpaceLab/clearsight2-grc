import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
export function RecordDialog({title,onClose,children,closeDisabled=false,className=''}:{title:string;onClose:()=>void;children:ReactNode;closeDisabled?:boolean;className?:string}) {
  const ref=useRef<HTMLDialogElement>(null)
  const titleId=useId()
  useEffect(()=>{const opener=document.activeElement;const dialog=ref.current;dialog?.showModal();return()=>{dialog?.close();requestAnimationFrame(()=>{if(opener instanceof HTMLElement&&opener.isConnected)opener.focus()})}},[])
  return <dialog ref={ref} className={`v1-record-dialog ${className}`} aria-labelledby={titleId} onCancel={event=>{
    event.preventDefault()
    event.stopPropagation()
    if(!closeDisabled)onClose()
  }}><div className="program-dialog-header"><span>Program record</span><button type="button" className="program-dialog-close" disabled={closeDisabled} onClick={onClose} aria-label="Close record">×</button></div><h2 id={titleId}>{title}</h2>{children}</dialog>
}
