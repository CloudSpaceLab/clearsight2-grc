import { useEffect, useState } from 'react'
import { v1 } from '../programs/v1Client'

export type Page<T> = { items: T[]; next_cursor?: string }
export type Relationship = {
  id: string; tenant_id: string; legal_entity_id: string; vendor_id: string; service_name: string
  business_owner_principal_id: string; criticality: string; privacy_role: string; status: string
  effective_from?: string; renewal_at?: string; updated_at: string; version: number
}
export type Engagement = {
  relationship: Relationship
  vendor: { id: string; tenant_id: string; legal_name: string; trading_name?: string; registration_ref?: string; jurisdiction?: string; registered_address?: string; website_domain?: string }
}
export type Assessment = {
  id: string; relationship_id: string; tenant_id: string; legal_entity_id: string; status: string
  review_kind: string; review_due_at: string; form_template_id: string; form_template_version: number
  require_coordinator_handoff?: boolean; handoff_submission_id?: string; submission_id?: string
  coordinator_received_at?: string; coordinator_forwarded_at?: string; started_by_principal_id?: string
  conclusion?: string; conclusion_rationale?: string; version: number
  started_at?: string; review_started_at?: string; completed_at?: string; cancelled_at?: string
}
export type CurrentAssessment = { assessment: Assessment; setup?: { state: string; attempts: number } }
export type AssessmentReview = {
  assessment: Assessment
  requests?: { request_id: string; purpose: string; sequence: number; status: string; deadline: string; form_template_version: number }[]
  matters?: { matter_id: string; title: string; status: string }[]
  answers?: { field_id: string; label: string; type?: string; visibility: string; value?: { text?: string; values?: string[]; artifact_ids?: string[]; document?: { artifact_id: string } } }[]
  documents?: { field_id: string; request_id?: string; artifact_id: string; file_name: string; document_type?: string; status?: string; artifact_status: string; demo_unscanned_allowed?: boolean; expires_on?: string }[]
  attachments?: NonNullable<AssessmentReview['documents']>
  response?: { request_id: string; submitted_at: string }
}
export type Activation = {
  eligible: boolean; relationship: Relationship; gates: { code: string; satisfied: boolean; explanation: string }[]
  policy?: { policy_number: number }; receipt?: { id: string; activated_at: string }
}
export type Link = { id: string; target_id: string; target_type: string; state: string; purpose_label: string }
export type SupplierRequest = {
  request_id: string; relationship_id: string; title: string; response_state: string; delivery_state?: string
  deadline: string; recipient_hint?: string; form_template_version: number
}
export type VendorWork = {
  id: string; relationship_id: string; purpose: string; state: string; delivery_state: string; due_at: string; form_template_version: number
  owner_principal_id: string; reviewer_principal_id?: string; version: number
  instructions: string; review_rationale?: string; cancellation_reason?: string; recovery?: string
}
export type VendorFormOption = { id: string; name: string; version: number; status: string; is_current: boolean; legal_entity_id: string }

export function useVendorForms(entity: string, enabled = true) {
  const result = useVendorRead<Page<VendorFormOption>>(enabled ? '/api/v1/form-templates?limit=100' : undefined)
  const choices = (result.data?.items ?? []).filter(form => form.status === 'ACTIVE' && form.is_current
    && (!form.legal_entity_id || form.legal_entity_id === entity))
  return { ...result, choices }
}

export const vendorBase = '/api/v1/vendors'
export const vendorPath = (id: string) => vendorBase + '/' + encodeURIComponent(id)
export const assessmentPath = (id: string) => '/api/v1/vendor-assessments/' + encodeURIComponent(id)
export const intakeStatuses = new Set(['PROPOSED', 'UNDER_REVIEW'])
export const label = (value: string) => {
  const words = value.toLowerCase().replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
export const date = (value?: string) => {
  const timestamp = value ? Date.parse(value) : NaN
  return Number.isFinite(timestamp) ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(timestamp) : 'Not recorded'
}
export const endOfDay = (value: string) => value ? value + 'T23:59:59Z' : undefined

export function matchesScope(row: Engagement, entity: string) {
  // The vendor API authenticates tenant scope and can return a different tenant identifier from /context.
  return !!row.vendor?.tenant_id && row.vendor.tenant_id === row.relationship?.tenant_id
    && row.relationship.legal_entity_id === entity && row.relationship.vendor_id === row.vendor.id
}

type Read<T> = { data?: T; error?: Error; loading: boolean }
export function useVendorRead<T>(path?: string, revision = 0) {
  const [result, setResult] = useState<(Read<T> & { path: string; revision: number }) | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    v1<T>(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ path, revision, data, loading: false })
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, revision, error, loading: false })
    })
    return () => controller.abort()
  }, [path, revision, attempt])
  const read: Read<T> = path && result?.path === path && result.revision === revision ? result : { loading: !!path }
  return { ...read, retry: () => { setResult(null); setAttempt(value => value + 1) } }
}
