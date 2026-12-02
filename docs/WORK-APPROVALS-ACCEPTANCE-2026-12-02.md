# Work & Approvals local acceptance — 2 December 2026

Status: all three review integrations implemented and verified against an isolated local Postgres API. Browser handoff evidence is listed below.

## Reference and contract mapping

V2.15 registers `work-approvals.html` → `work`, `work-item.html` → `work-item`, `approval-inbox.html` → `approvals`, and `approval-review.html` → `approval`. The module entries use the same bootstrap. The Work renderer is replaced by `governance-interactions.js`, which carries owner, lane, type and search through the work-item route and back. Approval rendering starts in `documents.js` and is wrapped by the governance interaction layer. Later role and workspace scripts govern access and presentation. The app keeps its existing Home navigation and adds Work & Approvals to the shared shell. The first integration opens supported records in Programs and carries a bounded queue return link.

| Workflow | v1 authority and exact record | Queue coverage |
| --- | --- | --- |
| Framework adoption | Program authorizer through `/api/v1/programs/{program}/standards/{adoption}/approve` or `reject`. Queue entry needs the Program and adoption identity, pending adoption and current authority. | The new actor-scoped review feed carries the adoption ID, adoption version, Program and starter template code or published edition ID. V2 routes to the corresponding existing adoption UI. No approval deadline is supplied. |
| Form approval | Form reviewer through `/api/v1/forms/templates/{id}/transition`. Form preview pins `/api/v1/forms/templates/{id}/revisions/{version}`. The authoring screen uses allowed operations for a pending approval. | The new v1 source endpoint `/api/v1/work/form-reviews` filters pending revisions through the current exact form reviewer route. V2 links to the pinned authoring view. No approval due date is supplied. |
| Program assessment assignment | The evidence projector queues the named internal respondent for an active evidence request and provides the deadline. The exact request read supplies the Program and pinned form revision. | Assigned to me connects these records to the existing Program Assessment page. Other assignments still show their status with an unavailable record link. |
| Program assessment review | The Program assessment review command checks the Program authorizer. The evidence review submission and response history supply the request and saved response identity and revision. | The new actor-scoped review feed carries the exact submission ID, response revision and pinned form version. V2 opens the existing response screen, pins the submitted response and refreshes on return. No separate review deadline is supplied. |

The v1 assignments endpoint selects active workflow tasks for the verified principal, tenant and legal entity. Awaiting my review reads all three review populations separately, with actor, tenant and legal-entity scope verified on each response.

## Runtime and verification

- v2 branch `0y3/Me/work-approvals-v215`, based on `9fd4ee3`. v1 branch `0y3/Me/frameworks-forms-backend` at `9c21c326`, clean at inspection.
- TCP tracing confirmed that the usual frontend on port 5174 uses port 8081, served by container `clearsight-new-api-1` with database `postgres/clearsight`. API executable SHA-256 `77f1837aa348fe9ac6fb4e2fedddc9e0a293fba60209b063a68f25aaa1266461`. The binary and image contain no Git revision metadata, so source revision provenance remains open.
- Eight existing demo accounts returned queue scopes matching their signed-in actor, tenant and legal entity. Chief Risk Officer returned an empty page. An attempted cross-actor query returned HTTP 404 on the running instance. The v1 checkout contract test expects 403 for a mismatched principal. This mismatch remains open.
- Chief Compliance Officer had ready request `01a218de-682c-7d4f-9d09-021f9b5ac747`, Program `01a21720-ff6f-7e94-9073-d99839f861f4`, pinned form `055162a4-6633-4bd2-6661-d5936d7073f2` revision 3, due December 10. Evidence Respondent had ready request `01a1f18a-d839-7349-8f4f-f0ee641ef921`, Program `01a1e8df-3259-7411-8435-0efdb47cfc95`, pinned form `2699baf3-696d-91c6-a4df-c3f81dd53170` revision 3, due December 21. Both exact request reads returned the signed-in actor as the named recipient.
- Frontend build and type check, two assignment-link tests, focused v1 actor-work and projection tests, and archive integrity checks passed.
- The focused v1 HTTP test used distinct maker, delegated reviewer, and another reviewer identities. The delegate received the exact pending form revision, saved the approval through the existing v1 command, and saw an empty queue on reload. The other reviewer's pending form remained in their queue. This used an in-memory repository.
- In the browser, Internal Auditor saw an empty Assigned to me panel and an unavailable review panel. Right Arrow and Home moved both selection and focus. The review panel had no horizontal page overflow at 1440, 768 and 390 px in both themes.
- The checks above were historical results from the usual app. The isolated-run results below cover the integrated review feeds.


## Isolated enforced verification

Frontend on port 5201 proxied to the v1 Postgres API on port 8189. The running binary was built from v1 `9c21c326e318019fc94bd3398902622fc5fe67e6` plus the local Work & Approvals edits. SHA-256 `3195ed4ac7549778dbd24c5600b92dccd0ddb686d9fc8741711056f25ad0cdd3`. The database was `clearsight_work_approvals_enforced_20261202`. Command authorization was enforced and external distribution delivery was disabled. The usual app and database were not switched. The test copy preserves historical orphans and reinstates the three affected foreign keys for new writes.

| Workflow | Existing fixture, actor and saved result |
| --- | --- |
| Form approval | Form `01a1cac6-783a-7250-94cd-f211aaf771b4` pending at revision 5. The Chief Risk Officer submitted it. Exact-operation reads showed only Internal Auditor could approve among the three tested accounts. Internal Auditor activated revision 6 and the item disappeared on queue reload. Saved through the live API. |
| Framework adoption | Program `01a21695-506c-7fa3-9b3f-4fe4316d911d`, starter adoption `01a21696-48af-7340-85f6-a106df7f3365` revision 1. The Program Owner proposed it. The Chief Risk Officer approved it and confirmed active revision 2 and queue removal through the live API. |
| Framework adoption, browser | The Chief Risk Officer opened the Tailoring Walkthrough starter from the queue. Program `01a2168c-cd83-782b-9b03-5a166a036262`, adoption `01a2168c-f9cf-75c1-bb60-a2c14da45a0c` revision 1, questionnaire `2699baf3-696d-91c6-a4df-c3f81dd53170` revision 3. The approval rationale named the tailored risk treatment requirement. The browser showed the saved approval and the exact item was absent after returning. |
| Assessment response, changes requested | The Chief Compliance Officer submitted request `01a21c81-2f6d-79d4-8e9b-1f8ce4a115c1` response `01a21c81-3172-752e-801b-d5340a17a1f8` revision 1 on form `055162a4-6633-4bd2-6661-d5936d7073f2` revision 3. The Chief Risk Officer set each group to changes requested with a December 12 correction deadline. Receipt `01a23516-0969-7359-88e7-89a1efb0aefd` persisted and the item left the queue. Saved through the live API. |
| Assessment response, browser | The Chief Risk Officer opened the Workbook intake assessment from the queue, request `01a21c76-765b-7826-a7c4-f9b05d3d694c`, response `01a21c7a-6ccd-795e-99e0-a6ac5929e0e5` revision 1, form revision 3. The reviewer marked all displayed questions reviewed and entered an overall rationale. The detail showed Evidence reviewed and the exact item was absent after returning. |
| Named assignment, browser | The Chief Compliance Officer opened NDPA Quarterly Opening Practice, request `01a218de-682c-7d4f-9d09-021f9b5ac747`, form revision 3, due December 10. The pinned draft and return link were displayed. This fixture requires additional answers and evidence files, so this walkthrough left its draft intact. |

The populated queue had no horizontal overflow at 1440, 768 and 390 px in light and dark themes. Home and End moved tab focus and selection. Browser decisions used the existing adoption and assessment dialogs. The form approval used the API, and the named respondent draft was opened without a new submission. The browser service became unavailable when retaining the final tab, so no illustrated package or retained-tab state was verified. Vendor integration and deployment remain later phases.

The current V2.15 workbook and its alternate copies contain no Work & Approvals entry. The dated evidence is retained in this module checklist.

## Queue layout and runtime retest

The archived Work renderer uses an accountability bar, lane navigation, filters, a result count and a table with work, owner, due date, state and action columns. The v2 queue now uses that structure with real signed-in identity, the shared app shell, the two first-release lanes and labeled stacked rows on phones. The prototype's actor switching, team-wide work, additional lanes and Create action control have no equivalent in the current first-release contract. Review search applies to the current pages and assignment search to loaded rows. Existing source review pages still handle decisions.

The revised populated queue was checked as Chief Risk Officer at 1440, 768 and 390 px in light and dark modes. No horizontal overflow was observed. Work type, search, filtered empty state, Clear and keyboard tab navigation passed. The isolated queue remains available on port 5201. The usual app on port 5174 was restored against its prior backend on port 8081 after Postgres recovery. A full side-by-side reference review and a browser-based form decision are still open.

## Browser form approval and reference comparison

Internal Auditor opened **DEMO: Rejection and resubmission test** from Awaiting my review. The destination identified form `01a1cac6-783a-7250-94cd-f211aaf771b4` at pending revision 5. The browser confirmation activated revision 6. Returning through the form breadcrumb refreshed the queue and removed the exact item. Postgres independently confirmed `ACTIVE`, revision 6, approved by `00000000-0000-4000-8000-000000000106`. The browser demo on port 5202 uses the same enforced v1 build via port 8190 and the disposable `clearsight_work_approvals_browser_20261202` database. Ports 5174 and 5201 also returned HTTP 200 from their session endpoints.

The browser comparison opened the archived `work-approvals.html` (SHA-256 `1a88a2730e2f4addc6026fd82465f7ef0873a0619d4a93eb1bbd7621b32323a9`) and the live signed-in queue. Both populated registers were checked at widths 1440, 768 and 390 px in light and dark mode, with no horizontal overflow observed. The prototype has one deadline-ordered register, seven lanes, a simulated identity selector, team filters and a separate approval inbox. The app uses the shared shell, two release lanes, scoped review registers, actual identities and existing review destinations. Mobile rows stack and label the owner, due date and state. The comparison verifies the queue structure and responsive behavior. Exact visual parity, the unsupported prototype controls and a new illustrated demo package were not accepted.

## Phase 4 · Supplier response queue

Added an actor-scoped v1 Vendor review read and a Supplier responses register in Awaiting my review. The queue checks current review authority, excludes the request owner, and opens the request by exact ID within its Vendor engagement. The existing review, correction and acceptance commands still own the saved outcomes. Focused v1 tests verified the item appears after supplier receipt, is absent while the correction is with the supplier, returns after the corrected response, and leaves after acceptance. This is automated fixture evidence. The new queue has not yet completed a live Postgres browser walkthrough. The Vendor due diligence coordinator handoff and reassessment queues remain open. PR and deployment work is on hold for user approval.

## Phase 4 · Vendor due diligence browser retest

The enforced v1 preview on port 8191 and v2 on port 5204 used the isolated `clearsight_work_approvals_enforced_20261202` database with external delivery disabled. Internal Auditor saw submitted onboarding assessment `01a22cbe-3a08-7f32-a03d-634865090a0b` revision 11, relationship `01a22cb2-734d-7cd3-a754-4935331a4004`, questionnaire revision 4, review due December 15. Chief Risk Officer and Program Owner did not receive the item. Internal Auditor opened that exact episode from the queue, started independent review, and saved Inconclusive because the demo answers did not establish supplier assurance and no supporting documents were attached. The browser displayed Completed, and the exact item was absent after returning. Submitted and under-review periodic and triggered episodes use the same actor-scoped queue and pinned links. Their live handoffs and reassessment initiation remain unverified. The isolated data contained six Proposed services and no Active, Restricted, or Suspended service eligible for reassessment. Coordinator handoff remains open. No PR or release action was taken.

## 2 December 2026 · Live periodic reassessment

The usual activation route was checked on the only selected fixture with a current onboarding assessment and a conditional conclusion. The effective policy rejected the conclusion, required an independent address verification outcome and required recorded conditions. No activation decision was recorded. A separate disposable database, `clearsight_work_approvals_reassessment_20261202`, seeded the same synthetic relationship as already active solely to exercise the reassessment workflow. The existing Phase 4 database still reports the engagement as Proposed.

Program Owner opened the dedicated preview on port 5205, which uses the enforced v1 build on port 8192. They started a periodic reassessment for relationship `01a082f1-cbf3-7e1d-83ab-bb85c7df91fe` using Moneytor GetPaid security remediation follow-up, form `01a08238-b876-74bf-9e09-fa610b357035` revision 7, review deadline December 20 and reference `PHASE4-DEMO-20261202-PERIODIC`. Postgres confirmed new episode `01a23539-a108-71db-a648-208b60332a72` at Ready to send and the original onboarding `01a0831c-4826-7f03-ae1d-07688a16fce6` still Completed. The new episode has zero request links. No invitation was sent.

The separate coordinator receipt and submission remains open. The offline return contract is keyed by a Forms distribution and its accountable coordinator. The Vendor assessment uses assessment-linked capture requests and does not expose an equivalent separate coordinator receipt and submission contract. The live reassessment start evidence does not establish an authorized supplier and coordinator handoff for the new episode.

## 2 December 2026 · Coordinator handoff live acceptance

New Vendor episodes may require coordinator handoff. The start form selects it by default and existing episodes retain their direct review path. For handoff episodes, the v1 commands use the existing accountable-owner route and require the episode starter to record receipt and forwarding. Both operations use the assessment version and bind to the current supplier submission. A corrected submission needs a new receipt and forward. The independent review command and queue require the current submission to have been forwarded and exclude the coordinator. Coordinator actions are recorded as separate assessment audit and outbox events.

Checked through v2 port 5206 and v1 port 8193 against `clearsight_work_approvals_reassessment_20261202`, with command authorization enforced and external delivery disabled. V1 source base `9c21c326e318019fc94bd3398902622fc5fe67e6` plus local changes, binary SHA-256 `b690771453093398701f78cbc32ecdcb03f2b5dca6bca063987405a0ff880eeb`. Migration 156 was applied to the disposable database. Existing synthetic episode `01a22cbe-3a08-7f32-a03d-634865090a0b` was opted into handoff for the retest, relationship `01a22cb2-734d-7cd3-a754-4935331a4004`, form revision 4, supplier response `01a22ce3-3b78-778d-b108-2aa7b8a32f61`, review due December 15.

| Actor | Browser action and retained result |
| --- | --- |
| Program Owner `00000000-0000-4000-8000-000000000107` | Opened the exact supplier response from Assigned to me. Recorded receipt at assessment version 12 and forwarded at version 13. The exact item left the coordinator queue on return. |
| Internal Auditor `00000000-0000-4000-8000-000000000106` | Opened the forwarded assessment from Awaiting my review. Started review at version 14 and recorded Inconclusive at version 15 because the synthetic answers did not establish supplier assurance. The completed item left the reviewer queue on return. |

Postgres confirmed all four events reference the same response and that final status is Completed. The focused Go suite, frontend build, assignment-link tests, and keyboard and no-overflow checks on the updated queue passed. The browser check used a previously saved supplier response, and the periodic reassessment remains Ready to send. A fresh supplier-to-review cycle on that periodic episode and PR/release approval remain open.

## 2 December 2026 · Sidebar and queue styling follow-up

Work & Approvals now leads the shared primary sidebar at the user's request. Existing Home navigation is preserved. The Work queue adopts the archived header hierarchy, active lane treatment, signed-in context strip, bordered filter bar, register spacing and Next action label. The Approval inbox shortcut opens Awaiting my review. The two actor-scoped release lanes and existing review destinations still govern live behavior. The reference's synthetic identity switching, unsupported lanes and Create action control remain outside the current release.

Verified the first sidebar item, keyboard lane switching, the Approval inbox shortcut and a populated live form review register on port 5206 using the existing Internal Auditor session. Checked 1440, 768 and 390 px in both themes without horizontal overflow. The frontend build and focused assignment tests passed. No backend changes or release actions were needed for this follow-up.
