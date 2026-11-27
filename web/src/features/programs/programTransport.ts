// Read-contract adapter only. v1 remains the authority for identity and scope.
// It never supplies actor headers or makes material commands.
type ObjectRecord = Record<string, unknown>
const object = (value: unknown): ObjectRecord => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid backend record')
  return value as ObjectRecord
}
const list = (value: unknown): ObjectRecord[] => {
  if (!Array.isArray(value)) throw Error('Invalid backend list')
  return value.map(object)
}
export function adaptProgram(aggregate: unknown) {
  const a = object(aggregate), p = object(a.program)
  if (typeof p.id !== 'string' || typeof p.version !== 'number' || p.version < 1) throw Error('Invalid Program identity/version')
  return { id:p.id, name:p.name, code:p.code, status:p.status, program_type:p.type,
    owning_function:p.owning_function, jurisdiction:p.jurisdiction,
    source_revision:`v1:${p.version}:${p.updated_at}`, updated_at:p.updated_at }
}

function catalogueEntry(aggregate: ObjectRecord) {
  const program = adaptProgram(aggregate)
  const source = object(aggregate.program)
  const adoptions = Array.isArray(aggregate.framework_adoptions)
    ? list(aggregate.framework_adoptions).filter(adoption => adoption.program_id === program.id)
    : []
  const frameworks = [...new Set(adoptions.filter(adoption => adoption.status === 'ACTIVE').flatMap(adoption => {
    const code = typeof adoption.framework_code === 'string' && adoption.framework_code.trim()
      || typeof adoption.template_code === 'string' && adoption.template_code.trim()
    if (!code) return []
    const edition = typeof adoption.edition_code === 'string' && adoption.edition_code.trim()
    return [edition ? `${code} · ${edition}` : code]
  }))]
  const pendingFrameworks = [...new Set(adoptions.filter(adoption => adoption.status === 'PENDING').flatMap(adoption => {
    const configuration = adoption.configuration as { requirements?: { form_name?: unknown }[] } | undefined
    const formName = configuration?.requirements?.[0]?.form_name
    if (typeof formName === 'string' && formName.endsWith(' starter assessment')) return [formName.replace(/ starter assessment$/, '')]
    return typeof adoption.framework_code === 'string' && adoption.framework_code.trim() ? [adoption.framework_code] : []
  }))]
  return {
    ...program, frameworks, ...(pendingFrameworks.length ? { pending_frameworks: pendingFrameworks } : {}),
    ownerPrincipalId: typeof source.owner_principal_id === 'string' ? source.owner_principal_id : '',
    draftAdoptions: adoptions.filter(adoption => adoption.status === 'DRAFT').length,
  }
}
export function pageSlice<T>(items: T[], cursor: string, limit = 25) {
  const offset = cursor ? Number(cursor) : 0
  if (!Number.isSafeInteger(offset) || offset < 0) throw Error('Invalid cursor')
  return { items:items.slice(offset, offset+limit), ...(offset+limit<items.length?{next_cursor:String(offset+limit)}:{}) }
}
export async function v1ProgramRead(path: string, init: RequestInit = {}, transport: typeof fetch = fetch): Promise<Response> {
  const read = async (url: string) => {
    const response = await transport(url, {...init,method:'GET',credentials:'same-origin',cache:'no-store'})
    if (!response.ok) throw response
    return response.json() as Promise<unknown>
  }
  try {
    const context = object(await read('/api/v1/context')), tenant = object(context.tenant)
    if (typeof tenant.id !== 'string' || !tenant.id) throw Error('Missing verified tenant')
    const scope = (url: string) => `${url}${url.includes('?')?'&':'?'}tenant_id=${encodeURIComponent(tenant.id as string)}`
    const url = new URL(path,'http://local'), match = url.pathname.match(/^\/api\/v1\/programs(?:\/([^/]+))?(?:\/([^/]+))?$/)
    if (!match) throw Error('Unsupported Program read')
    const [,id,kind] = match
    if (!id) {
      const actor = context.actor && typeof context.actor === 'object' ? object(context.actor) : undefined
      const organizationScope = url.searchParams.get('organization_scope_id')
      if (organizationScope) {
        const result = object(await read(scope('/api/v1/program-summaries?' + url.searchParams.toString())))
        if (result.organization_scope_id !== organizationScope) throw Error('Cross-scope Program page')
        return Response.json({
          items: list(result.items === null ? [] : result.items).map(item => ({
            ...adaptProgram(item),
            owner_name: object(item.program).owner_principal_id === actor?.id && typeof actor?.name === 'string' ? actor.name : undefined,
          })),
          next_cursor: result.next_cursor,
        })
      }
      const result = object(await read(scope('/api/v1/programs?limit=100')))
      const catalogue = list(result.items).map(catalogueEntry)
      const rows = catalogue.map(({ ownerPrincipalId, draftAdoptions, ...item }) => ({
        ...item,
        owner_name: ownerPrincipalId && ownerPrincipalId === actor?.id && typeof actor.name === 'string' ? actor.name : undefined,
      }))
      const query = (url.searchParams.get('q') || '').toLowerCase()
      const items = rows.filter(p =>
        (!url.searchParams.get('status') || p.status===url.searchParams.get('status')) &&
        [p.code, p.name, ...p.frameworks, ...(p.pending_frameworks ?? []), p.owner_name].join(' ').toLowerCase().includes(query))
      return Response.json({ ...pageSlice(items,url.searchParams.get('cursor')||''),
        catalogue: { programs: catalogue.length, matches: items.length,
          draftAdoptions: catalogue.reduce((count, item) => count + item.draftAdoptions, 0) },
      })
    }
    const aggregate = object(await read(scope(`/api/v1/programs/${encodeURIComponent(id)}`))), program = adaptProgram(aggregate)
    if (program.id !== id) throw Error('Cross-Program record')
    if (!kind) return Response.json(program)
    const base = {program_id:id, program_revision:program.source_revision}
    if (kind === 'overview') return Response.json({...base,assessment_coverage:null,supported:null,open_gaps:null,evidence_to_review:null})
    if (kind === 'issues') {
      const result = object(await read(scope('/api/v1/matters?limit=100')))
      const items = list(result.items).filter(a => list(a.links||[]).some(l => l.program_id===id && !l.retired_at)).map(a => object(a.matter)).filter(m => !['CLOSED','CANCELLED'].includes(String(m.status))).map(m => ({id:m.id,reference:m.reference,title:m.title,type:m.type,status:m.status,priority:m.priority,updated_at:m.updated_at}))
      return Response.json({...base,...pageSlice(items,url.searchParams.get('cursor')||'')})
    }
    if (kind === 'requirements') {
      const items = list(aggregate.requirements||[]).filter(r=>r.status==='APPROVED').map(r=>({id:r.id,code:r.code,title:r.title,version:r.version,effective_from:r.effective_from}))
      return Response.json({...base,...pageSlice(items,url.searchParams.get('cursor')||'')})
    }
    if (kind === 'controls') {
      const now = Date.now()
      const current = (entry: ObjectRecord) => (!entry.effective_from || Date.parse(String(entry.effective_from)) <= now) && (!entry.effective_until || Date.parse(String(entry.effective_until)) > now)
      const approved = new Set(list(aggregate.requirements || []).filter(r => r.status === 'APPROVED' && current(r)).map(r => r.id))
      const linked = new Set(list(aggregate.requirement_control_links || []).filter(l => l.program_id === id && !l.retired_at && approved.has(l.requirement_id)).map(l => l.implementation_id))
      const items = list(aggregate.control_implementations || []).filter(c => c.program_id === id && linked.has(c.id) && current(c) && ['PLANNED','IN_PROGRESS','IMPLEMENTED'].includes(String(c.status))).map(c => ({ id:c.id, name:c.name, status:c.status, version:c.version, updated_at:c.updated_at }))
      return Response.json({...base,...pageSlice(items,url.searchParams.get('cursor')||'')})
    }
    // Inventory semantics differ; fail explicitly rather than invent lifecycle mappings.
    return Response.json({message:'Inventory adapter unavailable'}, {status:503})
  } catch (error) {
    if (error instanceof Response) return error
    return Response.json({message:'Program adapter unavailable'},{status:503})
  }
}
export function programFetch(path: string, init?: RequestInit) {
  return import.meta.env?.VITE_PROGRAM_BACKEND === 'v1' ? v1ProgramRead(path,init) : fetch(path,init)
}
