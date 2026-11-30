export const recipes = {
  uptime: ['API availability over a window', '/metrics/payments/availability', 'good / valid × 100', 'gt', '90', '%', '30 days'],
  latency: ['HTTP response duration', 'https://bank.example/status', 'p95(total_duration_ms)', 'lt', '5000', 'ms', '24 hours'],
  api: ['Authenticated API response field', '/v1/security/capabilities', '$.capabilities.idempotency', 'eq', 'true', '', 'Point in time'],
  length: ['Database storage-length heuristic', 'approved:column_octet_length_summary_v1', '$.minimum_octets', 'gt', '32', 'bytes', 'Point in time'],
  encryption: ['Database encryption metadata', 'approved:column_encryption_metadata_v1', '$.encryption_algorithm_name', 'eq', 'AEAD_AES_256_CBC_HMAC_SHA_512', '', 'Point in time'],
} as const
export const operators = {gt:'greater than',gte:'at least',lt:'less than',lte:'at most',eq:'equal to',contains:'containing',exists:'present'}
export type Recipe = {kind:keyof typeof recipes; endpoint:string; path:string; operator:keyof typeof operators; threshold:string; unit:string; window:string}
export function defaultRecipe(kind:Recipe['kind']):Recipe {
  const [,endpoint,path,operator,threshold,unit,window] = recipes[kind]
  return {kind,endpoint,path,operator,threshold,unit,window}
}
