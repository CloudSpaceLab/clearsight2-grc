# Vendor v2.15 integration checklist

The main app previously had a vendor summary on Home and a disabled Vendors menu. Both entry points now open the v1 relationship register. Home, Frameworks, Programs, Forms & assessments and Vendors share the full-width header and the sidebar with the signed-in workspace name and active destination. The backend session bar appears above the header on all five routes. Vendor views rely on the existing signed-in account and legal entity. Selecting an organization area in the shell does not narrow the v1 vendor register within the legal entity.

## Source inventory

The Downloads copy of [inbox.html](design/references/clearsight-v2.15/inbox.html) matched the archived SHA-256 `611878b76ef1b20de355b4d09e8f47038a18e3c9a43e2bdeb4256c718596712e`. The archive is unchanged. The supplied package included no vendor screenshots. Its vendor views were rendered from the supplied HTML and script.

| Prototype surface | Live app | Remaining differences |
| --- | --- | --- |
| Vendors register with onboarding banner, four metrics, engagement table, search, review checkpoints and suspended/exit tabs | Full-width shared header, four metrics on desktop, two columns on tablet and mobile, and the same order from banner to register. Search and lifecycle links use v1. | Search covers supplier or service and submits on Enter. Metrics are bounded to the loaded page. The app uses its current sidebar destinations, account, legal-entity scope and record labels. The prototype has additional navigation, unread counts, and search by owner and lifecycle state. |
| Portfolio Assessments and Documents | V1 form summaries show outstanding, overdue, submitted and awaiting-review counts per service. Documents uses the authorized Forms inventory with filename search and version filtering. | Assessment summaries cover the loaded relationship page. Vendor documents are selected from the current authorized Forms inventory page. The prototype groups assessments by assurance Program. |
| Onboarding pipeline and four-step intake with supplier, contact, service scope, diligence plan and review | Actor- and legal-entity-scoped browser-tab drafts support Save & exit and Resume draft. Submission creates a proposed V1 relationship. | Drafts stay in the browser tab. A durable dossier, an internal response lead, a risk reviewer, baseline exclusions, planned document requests, separate owner and risk decisions, and returned intake revisions remain open. |
| Engagement header, assurance, evidence, other services, relationship facts and onboarding gates | Breadcrumbs, assurance and document panels, sibling services, relationship facts and gates, plus the lifecycle entry. Facts and gates sit side by side at tablet width. | V1 returns the relationship, Programs and assessment summary. The business unit, named contact, accepted-evidence total, Program requirement coverage and vendor Copilot still differ. |
| Onboarding dossier with overview, questionnaires, documents and history | Service details, associated assessment and document routes, latest relationship revision and live gate status. | Separate dossier records, accepted assignment readiness, exact file approval linkage and past intake revisions remain open. |
| Supplier response requests and document dialogs | Tables and workflows use V1 linked work, including preparation, invitation delivery and retry, response review, corrections, acceptance and cancellation. V1 review now returns completed and collecting assessment details. | Stand-alone intake document requests, upload, replacement and exact file approval reuse remain open. The keyboard test uses an isolated reviewable-document fixture and submits no decision. Live supplier delivery and independent review acceptance need separate verification. |
| Review checkpoints and service lifecycle | Current renewal and lifecycle state, server activation eligibility, activation rationale, and periodic or triggered reassessment. | Separate lifecycle request history, suspension, resumption, exit and exit verification remain open. |

## Acceptance

- [x] Vendors is reachable from the shared menu and Home. Reads use the existing v1 session and vendor contracts.
- [x] The sidebar, header and backend session bar were verified across all five main workspaces on port 5174 at 1163, 768 and 390px in light and dark mode. Keyboard navigation opens the mobile menu and Escape closes it and returns focus. Signing out from Vendors restored the sign-in form. The onboarding identity panel was removed.
- [x] Relationship registration uses the v1 create contract. Material operations supply record versions where required and rely on v1 for current authorization.
- [x] The local demo returned records for the register, form requests, linked work and current assessments.
- [x] Live side-by-side comparison opened all 16 selections at 1163 × 678 in both panes. Prototype records came from the unmodified package. The comparison uses an isolated sample dossier for the four dossier views and supplier requests.
- [x] The corrected PostgreSQL demo returned HTTP 200 for the completed assessment and both collecting records that returned HTTP 422. It retained the original 404 for a record unavailable to the test account.
- [x] The portfolio summary batch and the selected service's supplier request list both returned HTTP 200 in the browser. The former unscoped work-list call returned HTTP 422.
- [x] The browser resumed a saved intake draft and created a proposed relationship in the isolated V1 database. The V1 third-party and HTTP API test suites passed with the PostgreSQL build tag.
- [x] The browser prepared a linked supplier request and cancelled it in the isolated V1 database. The request was never dispatched.
- [x] Chromium compared the register's header, banner, page heading, metric grid, tabs and search region at 390, 768, 1024, 1163, 1280 and 1440px in light and dark mode. The geometry tolerance was 12 CSS pixels per edge and dimension after accounting for the backend session bar. The route check also covered horizontal overflow and keyboard navigation.
- [ ] Verify invitation delivery, independent assessment decisions and activation through distinct actors. The current demo returned `activation_policy_unavailable` when evaluating service activation.
- [ ] Close the workflow and visual differences listed above before accepting the full vendor screen.

## Live and rendered evidence

The [main app](http://127.0.0.1:5174/?screen=vendors) runs on its original port. The [live side-by-side comparison](http://127.0.0.1:5188/) uses the [verification build](http://127.0.0.1:5200/?screen=vendors) in its app pane. That build connects to the corrected V1 instance and a cloned demo database. Both panes use 1163 × 678 by default. The **View** selector opens the paired routes. **Fit both** scales the display equally, and **Actual size** shows both panes at 100% with horizontal scrolling.

The browser check in [vendor-live.browser.mjs](../web/scripts/vendor-live.browser.mjs) saves full-page renders via `VENDOR_SCREENSHOTS`. The before renders are in `.local/vendor-v215-review/` and the corrected renders are in `.local/vendor-v215-correction/`. At 390px, metrics stay above the tabs, the tabs scroll horizontally and rows become cards. The app and the prototype use different records and workflow states. Full visual and operational parity remains open.

## Differences by comparison view

| View | Observed difference |
| --- | --- |
| Vendor register | The app includes the requested backend session bar above the common header. The banner, metric arrangement, tabs and search region follow the prototype below it. App navigation, counts, search coverage and row values reflect the current workspace. |
| Onboarding pipeline | Stage cards follow the heading directly. The app handles identity through the backend session bar. Drafts resume in the same browser tab. V1 relationships populate the continuation list. Bank-side structured dossier review remains open. |
| Review checkpoints | Uses recorded relationship renewal dates from the loaded page. Missing dates and the lack of a structured lifecycle review history affect the results. |
| Suspended and exited | Uses actual V1 suspended and terminated states on the loaded page. Demo relationships shown in the app are proposed. |
| Portfolio assessments | App shows V1 form summaries by service. Choose a service to load its supplier requests through the scoped V1 API. The prototype groups the results by Program. |
| Portfolio documents | App shows actual authorized vendor evidence from the current Forms inventory page. The prototype uses its full sample vendor evidence set. |
| Intake | The four-step form has the prototype’s step framing. Supplier contact and questionnaire setup occur later. Drafts resume within the browser tab. Exact organizational location, planned documents and owner/risk approval remain different. |
| Service engagement | Panel order follows the reference. The demo lacks matching accepted-evidence counts, requirement totals, organizational details, document attachment and Copilot. |
| Dossier | Four views are present. The live view is based on the service relationship and assessment. The prototype uses a submitted intake and review chain. |
| Dossier assessments | Live assignments use V1 form requests and work statuses. The prototype also shows internal coordinator, reviewer and requirement conclusions. |
| Dossier documents | Live content comes from assessment evidence. The prototype also has named requests, exact-version approvals and replacement. |
| Dossier history | Live view shows the relationship revision, current assessment milestones and supplier request rounds. The prototype includes submitted drafts, intake decisions and return history. |
| Supplier requests | V1 form assignments and linked work open from the service. Request preparation and decision controls call the V1 workflow. Separate stand-alone intake document requests remain open. |
| Service due diligence | Uses the V1 assessment form, invitation and review flow. The prototype opens its dossier assignment view. The formerly failing V1 review detail now returns HTTP 200. |
| Service documents | Live view uses the current assessment and the authorized service Forms inventory. The keyboard fixture verifies focus and Escape handling for a reviewable document. |
| Service review and lifecycle | Metrics, assurance and history sections are present. The app starts reassessment through due diligence. The prototype also has a request editor, independent decisions, and suspension, resumption and exit history. |

## 30 November 2026 · Main Vendor follow-up

- G01 remains verified. Program Owner opened Northstar from the Vendor register on port 5174.
- G08 partially exercised. Program Owner saved Meridian diligence on questionnaire revision 4 and prepared a linked supplier request. No invitation was issued. The app now shows the API recovery instruction, verified by submitting with Enter. A secure capture address and local recipient delivery are required to verify supplier evidence and response, coordinator handoff, correction, independent review and reassessment.
- G02 remains blocked. The main demo database has zero activation policy records. The activation check requires an effective policy approved through the existing maker-checker workflow.

See the dated [Vendor follow-up evidence](../.local/demo-packages/2026-11-30-full-banking-workflow/Verification-results.md#vendor-follow-up--30-november-2026) for the exact records and test results.

## 30 November 2026 · Status colors and activation retest

- Northstar opened through the Vendor register after the local API was reconfigured. The engagement badges use the archived V2.15 engagement metric and pill rules from vendor-engagement.html and assets/app.js. Standard uses a neutral tone, Important uses the shared warning tone, Critical uses the shared danger tone, and Proposed uses the reference onboarding blue. Active uses green, restricted and suspended use amber, and exiting and terminated use neutral. The backend's Important category was mapped to amber because the reference and API use different criticality sets.
- Live browser checks verified Northstar Standard and Proposed in light and dark themes and Meridian Critical in light theme. The metrics with counts or unavailable values retain their neutral presentation. Home navigation was preserved.
- The invitation panel offers automatic and manual copy. The live browser confirmed the expected loopback invitation was written to the clipboard and that Enter on Copy manually focuses and selects the entire link. Invitation secrets are excluded from this record.
- G02 passed its policy-evaluation retest on the existing demo database. GRC Administrator proposed and submitted policy 1, simulated all five relationships, and confirmed zero would be eligible. The Chief Risk Officer independently approved it. After the effective time the Northstar dossier showed policy 1 and the assessment and address gates. No relationship was activated.

## 30 November 2026 · Supplier capture frontend ownership

- The main v2 frontend serves /respond on port 5174. The temporary preview on 5175 was retired. The local v1 API on 8081 now issues supplier links for port 5174 and continues to enforce recipient access and own response persistence.
- The supplier page adopts the V2.15 recipient assessment layout from assets/external-assessments.js, with a hosted review and submission through the v1 API. The prototype exports an offline file. The hosted page saves drafts and submits through the authorized response workspace.
- The browser verified the bare route shows an invitation gate, an existing fictional invitation can be opened on the same tab through a fragment change, and the v1 API returns the stored submission confirmation. Fresh submission, OTP, uploads and unsupported field types require separate coverage on this frontend before recording full G08 acceptance.

## 30 November 2026 · Fresh supplier evidence retest on v2

- Program Owner created Cedarbridge Evidence Services Ltd, service Fictional access evidence verification, engagement 01a22cee-8612-70c7-82e9-9dd36830e4dd. The assessment 01a22cee-aaf6-749d-88ce-aaabdd4bb09c pinned ISO 27001 certificate evidence revision 3. Review deadline was 16 December 2026. The fictional recipient was cedarbridge-supplier@example.invalid. The response deadline entered was 14 December 2026, and the invitation lifetime was 1,440 minutes.
- The new link pointed to 127.0.0.1:5174. The supplier used direct-link access, attached sample-security-declaration.pdf, opened review with Enter, and received the Response submitted confirmation. The file was a synthetic upload fixture. The pinned template's instructions still referenced the Moneytor demo service.
- Program Owner opened the saved response in the Vendor assessment. The linked request is 01a22cee-cb75-74c8-ae8d-1444a76b447e and the saved response is 01a22cef-513c-7d8f-8161-54d025efe19b. A read-only database check confirmed that the response references uploaded artifact 01a22cef-341f-7ff3-be98-7718094cfaa7 under question_1. The answers view identifies the attachment. The Requested documents panel is empty for this generic file field.
- Chief Risk Officer independently started review. The record persisted Under review with that reviewer, but the review-detail endpoint returned a scope-style 404 to this account. The read path requires the owner or starter or a matching reviewer authority route. Correction, review decision and reassessment remain blocked from this role until detail access is resolved. OTP and the responsive matrix were not exercised in this direct-link run.

## 1 December 2026 · Cedarbridge clarification retest

- The existing CLEARSIGHT-DEMO-AUTHORITY:v2 policy selected Internal Auditor for the exact assessment's review, clarification and completion decisions. The routed account loaded the original answers. No authority policy change was needed.
- Internal Auditor issued the clarification for the same fictional recipient on port 5174 with response deadline 15 December 2026. The supplier returned sample-recovery-plan.pdf in the correction round and received the response confirmation. A read-only check confirmed both saved request and submission pairs. Initial request 01a22cee-cb75-74c8-ae8d-1444a76b447e retained submission 01a22cef-513c-7d8f-8161-54d025efe19b. Clarification request 01a22cf3-22f8-747b-9335-0c999a1ed9fb retained submission 01a23112-13cc-75fc-bb8f-51a86be328ea and artifact 01a23112-127d-77b2-9fa4-385acd9fa481.
- The corrected response returned to Submitted. Internal Auditor started its review and became the persisted reviewer. The history view still labels the initial capture request Ready even though the first submission exists.
- The demo database contains six Proposed engagements and no Active, Restricted or Suspended engagements. Periodic or triggered reassessment requires one of those three eligible service states. The frontend reflects that eligibility after onboarding review.
- Internal Auditor saved the Inconclusive conclusion after reviewing the corrected submission on port 5174. The assessment showed Completed. The fictional evidence did not establish supplier certification. All six demo engagements remain Proposed, so the app correctly explained that periodic and triggered reassessment require an Active, Restricted or Suspended engagement.

## 1 December 2026 · Request history and reassessment regression

Live retest on 5174: Internal Auditor opened Cedarbridge History and verified Initial round 1 and Clarification round 2 both show Submitted, with the Inconclusive decision still visible. An isolated automated reassessment test started a periodic assessment for an Active fixture and verified the completed onboarding response and decision remained stored. The live demo has no eligible engagement. The dossier still displays request rounds for the current episode only, so cross-episode visibility remains open.

On 1 December 2026, the shared sidebar's Home item was hidden at the user's request. The Home route and existing breadcrumbs remain available. The Cedarbridge dossier was verified on port 5174 with the other sidebar items visible.

## 1 December 2026 · Shared header alignment

The signed-in Program Owner on port 5174 opened the Vendor register using the shared header. Account actions now open from the header avatar, removing the extra signed-in session strip described above. Enter opened the account panel. Escape closed it from Sign out and returned focus to the avatar. The signed-out account selector remains directly visible. The archive does not define the application's authenticated sign-out behavior. The automated shared-layout check subsequently passed on Frameworks, Programs, Forms & assessments and Vendors at 1163, 768 and 390 pixels in both light and dark modes. Home remains hidden from primary navigation as requested.

The subsequent full Vendor browser regression passed the live register geometry, keyboard navigation, intake and 108 view and viewport checks. The shared account menu successfully signed out and restored the sign-in form. This suite did not include the optional isolated write branch.
