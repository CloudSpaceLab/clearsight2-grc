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
