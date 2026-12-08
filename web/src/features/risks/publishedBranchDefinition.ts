import { v1 } from '../programs/v1Client'

type PublishedDefinition = { id: string; version: number; status: string; code: string; approved_uses?: string[] }

export async function publishedBranchDefinition<T extends PublishedDefinition>(id: string, signal: AbortSignal): Promise<T> {
  const item = await v1<{ template: PublishedDefinition; active_version?: number }>(`/api/v1/forms/templates/${encodeURIComponent(id)}`, { signal })
  const version = item.active_version ?? (item.template.status === 'ACTIVE' ? item.template.version : undefined)
  if (!Number.isSafeInteger(version) || !version || version < 1) throw new Error('No published reporting definition is available.')
  const exact = await v1<T>(`/api/v1/forms/templates/${encodeURIComponent(id)}/revisions/${version}`, { signal })
  if (exact.id !== id || exact.version !== version || exact.status !== 'ACTIVE' || !exact.approved_uses?.includes('BRANCH_KRI_RETURN')) {
    throw new Error('The published reporting definition could not be verified.')
  }
  return exact
}

export async function publishedBranchDefinitions<T extends PublishedDefinition>(signal: AbortSignal):Promise<T[]> {
 const page=await v1<{items:{template:PublishedDefinition;active_version?:number}[];next_cursor?:string}>('/api/v1/forms/templates?use=BRANCH_KRI_RETURN&limit=100',{signal})
 if(page.next_cursor) throw Error('Narrow the reporting definition library before creating a cycle.')
 return Promise.all(page.items.filter(item=>item.active_version || item.template.status==='ACTIVE').map(item=>publishedBranchDefinition<T>(item.template.id,signal)))
}
