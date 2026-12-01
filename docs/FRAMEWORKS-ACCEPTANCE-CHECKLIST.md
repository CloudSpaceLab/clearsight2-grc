# Frameworks acceptance checklist

## CTO V2.15 Framework Library

The [V2.15 Framework Library](design/references/clearsight-v2.15/framework-library.html) is the visual source for the v1-connected Library. The reference uses a heading and adoption action, a source notice, selectable framework cards, a three-step guide, and an edition inspector. The inspector stacks below the cards at tablet and mobile widths. The existing application shell and Home navigation provide the entry points.

| Reference interaction | Live behaviour |
| --- | --- |
| Select a framework card | Updates the edition inspector. Cards load from v1 with bank-visible starter requirements, distinct linked questions, and active Program counts. |
| Start adoption or adopt the selected framework | Opens a new Program adoption with the selected framework pinned. Published editions first open the new Program form. Saved starter adoptions open from their own Program. |
| Inspect the source, requirements and questions | Uses the authorized starter pack and HTTPS publisher link. API fixture checks are displayed as unavailable because the catalogue does not supply them. |
| Search and filter the library | Existing search, jurisdiction and active-Program filters are available under Search and filters. |

The Library hands published editions to the existing published-edition review workflow. Starter references open the V2.15 adoption wizard described below.

### V2.15 checks

- [x] Verified eight live templates, ISO requirements and unique questions, a publisher source link, keyboard card selection, and catalogue filters.
- [x] Verified both adoption buttons, selecting an authorized Program, the linked-questions dialog, and focus return to the Library. The demo made no adoption submission.
- [x] Compared the Library and reference at 1440, 1162, 1100, 768, and 390 px in both themes. The breakpoint and stacking agree. The existing mobile navigation rail occupies space beside the Library.
- [x] Used isolated browser fixtures to verify published-edition licensing, the edition adoption handoff, and catalogue error recovery.

## CTO V2.15 Framework Adoption

The [V2.15 Framework Adoption](design/references/clearsight-v2.15/framework-adoption.html) is the visual source for starter adoption. The page uses the reference's three steps, Program preview, scope card, expandable requirement rows, question-policy and assignment tables, and included assessment forms. Home and Frameworks keep their existing destinations.

| Reference surface | Live behaviour |
| --- | --- |
| Program scope and requirement review | Starts with a new Program name, owning function, jurisdiction and scope. Bank uses the signed-in legal entity. Internal units use one authorized organization area. Vendor engagement targets are unavailable through this v1 workflow. Source details and form links use the pinned version. |
| Data quality and monitoring | Shows answer expiry and saved validation binding from the pinned questionnaire. Configuration opens the relevant group in Forms. Prototype fixture execution is unavailable. |
| People and publication | The signed-in Program Owner chooses an eligible independent reviewer and participating teams. If directory search lacks the teams, the owner can explicitly create a Program draft to load its eligible units. Cadence, due dates and named respondents are managed in the Program workspace. |
| Save draft and final review | An unsent starter adoption stays in the current browser tab. Send for review creates the Program and submits the pinned adoption through v1. A partial submission keeps the Program ID so retries use the same draft. Saved Program adoptions continue to use revision-checked draft, approval and rejection commands. |

- [x] Verified the new name field, live Program preview, and browser-tab draft resume across a reload with no Program write.
- [x] Verified scoped creation, the adoption request, recovery from an intercepted conflict, and a single Program creation across retry. The browser test intercepted the commands.
- [x] Opened an existing approved adoption directly through its Program context. Checked desktop, tablet and mobile overflow in both themes.

- [x] Opened an approved ISO adoption from the live Library, inspected linked questions and pinned policies, verified focus return and checked the read-only owner state.
- [x] Reviewed and tailored a NIST starter requirement, verified the questionnaire approval gate, and intercepted the v1 draft request to validate its payload without saving a record.
- [x] Used an isolated browser fixture to verify submission with selected teams, the pending-review receipt, and the owner approval restriction.
- [x] Compared all three steps at 1440, 1162, 768 and 390 px in light and dark. The app uses the reference's grid transitions and retains the shared shell and v1 records.
- [x] Ran a fresh ISO/IEC 27001:2022 adoption on port 5174 in the local v1 demo database. Reviewed six requirements and the pinned Forms revision, assigned Information Security and an independent reviewer, sent the adoption for review, and confirmed the new Program in the catalogue and workspace. The adoption is pending independent review.
- [x] Submitted from the phone layout. Removed the shared page minimum width after finding horizontal overflow at 320 px. Rechecked the three wizard steps and the Programs catalogue at phone and tablet widths in both themes. Checked the Library, Forms and Program workspace at 320 px for page-level overflow.
- [x] Simplified Step 1 to the Program name and assessment target. Checked the required owning function in People & review, the jurisdiction from the organization context, and draft confirmation with an empty scope description. Verified checkbox entry to the centered tailoring dialog, linked questions, the rationale check, keyboard focus return, and browser draft restoration. Checked the centered dialog and visible Save tailoring action at 320, 390, 768 and 1162 px, including saving at 390 px in dark mode. A cleared checkbox flags applicability review in v1.
- [x] Compared the prototype's centered tailoring and publication dialogs and applied the same width and mobile inset to tailoring and final review. Ran the live flow at 390 px from saving Program-specific wording through submission to the Chief Risk Officer. Verified the tailored wording in the reopened pending adoption and its Program in the filtered catalogue. Final review shows assessment target, Program owner and independent reviewer. The prototype publishes to its synthetic workspace, while v1 records a pending adoption for independent review.

| Full V2.15 starter adoption walkthrough | Verified behavior and remaining differences |
| --- | --- |
| Library and source inspector | Selected ISO in the live Library and opened the pinned starter pack. The app retains catalogue search, source rights, the approved shared shell and real v1 records. The prototype displays synthetic packs and counts. |
| Scope and requirements | Internal units now use a grid of directory results, retain the selected target across searches, and show its name in the preview. V1 accepts one organization scope per Program. The demo owner had no selectable internal target, so the submitted run used Bank. Vendor targets are unavailable. Verified saving tailored wording. Clearing a checkbox requests applicability review in v1. |
| Data quality and monitoring | Inspected the centered question-policy dialog and opened the exact Forms revision. V1 stores question policy on the form revision. Fixture execution and Program-local policy overrides are unavailable here. |
| People and review | Selected Chief Risk Officer and Information Security, inspected inherited requirement assignments, and confirmed the target and scope before submitting. V1 uses the signed-in Program owner, Program-level respondent units, and separate assessment and scheduling workflows. Requirement-level overrides are unavailable. |
| Submission and catalogue | Sent an actual pending adoption, then followed its filtered catalogue link. V1 requires independent review before activation. All three live steps had no page-level overflow at 320, 390, 768 and 1162 px. Saved adoption links can open each step directly. |

Internal units layout follow-up: changed the tall cards to compact rows like the prototype and collapsed the directory search. The checked live layout used two columns at 1162 and 768 px and one column at 390 and 320 px. Labels fit at each width. Keyboard activation and dark mode were checked for directory search at 320 px. V1 uses single-select radio controls and disables units unavailable to the signed-in owner.

## Earlier inspection baseline

Inspection baseline: 12 November 2026. This is a working checklist, not a claim that the items are implemented or approved. Confirm product scope and the chosen prototype before implementation. Preserve the existing application shell and Home navigation. Prototype changes belong in a separate derived folder under `docs/design/references/clearsight-2026-10/source/`; preserve archived source files. Do not use illustrative prototype records as customer data.

The user identified `clearsight-framework-designs/framework-library.html` and `clearsight-framework-designs/framework-adoption.html` as the design references. These files contain their own styling and interactive JavaScript; their records and save/review actions are illustrative. Preserve the reference originals.

The user requested a separate interactive prototype first. The derived `clearsight-framework-designs/framework-workflow-prototype/` links the library to the ISO adoption example and back; other editions do not reuse ISO-specific sample mappings. Search, the adoption link, a sample mapping review and the return link were exercised. Mobile overflow was fixed and checked for both pages; adoption was also checked at tablet width. The prototype uses sample data and does not persist or submit actions. Full interaction, dark-mode and keyboard accessibility checks remain open.

## Inspection findings

- The v2 Framework Library contains an Explore view, search, jurisdiction and industry filters, selected-edition details, an external source link and loading/error/empty states. These behaviors are implemented in code but populated behavior has not been verified in the current local session.
- The running app shows **Catalog unavailable**. The v2 page fetches `/api/v1/frameworks`, a route implemented by the v2 Go server; the active local setup proxies `/api` to v1 instead. In a local unauthenticated probe, that route returned 404; v1's `/api/v1/framework-catalog/editions` returned 401, as its handler requires a session and a legal entity. These observations identify a route mismatch, not proof that the v1 catalog contains published editions.
- The v2 page expects a specific metadata-only catalog shape (`seed_revision`, `total`, source and license status and empty requirements); the v1 edition endpoint returns `{items}` and accepts jurisdiction and cursor/limit. A safe adapter must use the real v1 response and not equate different kinds of catalog records without checking their meaning, source rights and availability.
- The v1-connected app now uses the v1 edition endpoint and preserves the existing v2-server library for the other mode. A signed-in local Chief Risk Officer saw no published editions returned for GLOBAL and NG. Mobile light/dark and tablet empty states were checked, including a mobile overflow correction. Populated records, pagination and adoption remain unverified against the local database.
- A read-only database count found no published editions in any jurisdiction. A v1-connected adoption screen has been added for selecting a Program, proposing and reviewing adoption, and proposing/reviewing mappings; the workflow is not yet verified end to end against a published edition. Questionnaire linking, draft saving, edition updates, regulator management, and framework publication remain unavailable. The existing prototype's visual and interaction parity remains to be verified.
- In v2, **In my Programs**, **Edition updates**, **Add framework**, **Manage regulators** and **Review adoption** are disabled. Program workspace currently says frameworks and forms are not connected.
- v1 source exposes edition listing, Program adoption proposal/approval/rejection, mapping candidate/list/propose/approval/rejection routes, with Program authority and revision checks. These routes are code-level evidence only; current data, permissions, UX coverage and end-to-end behavior still require verification.
- The library prototype includes Explore, In my Programs, Edition updates, filters, selected details, source and adoption actions. The adoption prototype includes Program/scope, requirement links, questionnaire, review and save/send actions. Their example values and browser simulation are not production functionality.
- `docs/FRAMEWORK-PUBLICATION.md` documents source checksum verification and independent review requirements; it states no HTTP publication route is exposed for the v2 boundary. v1 publication capabilities and governance need separate confirmation before enabling creation or regulator administration.

## 1. Scope and source of truth

Implementation inventory (12 November): library has header and regulator/add actions; Explore, In my Programs and Edition updates tabs; search, jurisdiction, industry and clear filters; selectable edition rows, empty state and edition inspector with source/rights and adoption action. Adoption has breadcrumb/header, Program/legal entity/scope selectors, requirement-link All/To review/Linked filters and row review dialog, questionnaire and form-selection dialog, review/progress/checklist, edition/source card, save/send confirmation dialogs, feedback and keyboard dismissal. Reference uses illustrative counts and data. Desktop uses a list or form with a right rail; tablet stacks the adoption rail and scrolls the mapping table; mobile stacks inputs and shows mapping records as cards. Existing app shell and Home navigation remain authoritative. Loading, permission, unavailable, empty, denied, stale and command-error states must use real service responses. The reference has no separate dark theme; use the app's semantic theme. In v1, industry, edition updates, questionnaire linking, draft save and catalog publication have no verified connection; keep the controls honest about those gaps.

Implementation progress: the v1 adoption screen has been recomposed into Program/scope, requirement links, questionnaire, adoption review and edition details panels, preserving existing v1 proposal, review and mapping commands. The legal entity is read-only, organization scope is unavailable, the questionnaire and save-draft buttons are disabled, and linked/to-review counts describe loaded data only. Existing Home navigation was retained instead of the reference's illustrative sidebar. Build and framework catalog parser tests passed. A signed-in live library showed no published Global editions; search and clear, desktop light/dark, and phone/tablet empty-layout widths were checked. Populated library and adoption, review dialogs, mobile adoption, full keyboard coverage and end-to-end v1 commands could not be checked against a published edition and remain open. The adoption view still differs from the reference: mapping review uses existing inline controls rather than the reference dialog, scope/form selection and draft save are unavailable, and reference review progress/checklist and confirmation dialogs are not yet matched. Do not treat this progress as visual or workflow acceptance.

- [x] Identify the library and adoption design references: `clearsight-framework-designs/framework-library.html` and `clearsight-framework-designs/framework-adoption.html`.
- [ ] Confirm the requested delivery scope and whether a new derived prototype is needed before app implementation.
- [ ] Inventory each screen, tab, selected/empty/loading/error state, button, dialog and responsive layout; compare with the current app using the same data states.
- [ ] Agree what “Add framework”, “Manage regulators” and “Edition updates” mean, who can perform them and which backend supports each action.
- [ ] Distinguish reference catalog, published edition, tenant adoption, approved mapping, Program requirement and assessment result throughout the UI.

## 2. Reference library and edition details

- [ ] Signed-in users with an authorized legal entity can load real, correctly scoped published edition metadata from the intended backend; correctly handle pagination and filters.
- [ ] Show edition, publisher, jurisdiction, industry where available, effective/status information, source and content rights with clear unavailable states. Do not invent metadata.
- [ ] Search, jurisdiction and industry filters combine correctly, clear correctly, and preserve selected-row behavior; show accurate counts and loading, zero-result, permission, offline and retry states.
- [ ] Open a permitted publisher source safely; make missing or unverified source and link-only rights visible.
- [ ] Resolve the current v2 `/api/v1/frameworks` versus v1 `/api/v1/framework-catalog/editions` route and response mismatch; test both expected empty data and actual authorized records.

## 3. Program adoption

Scope display follow-up: selecting a Program now loads its stored scope description from the authorized v1 Program detail endpoint in both starter-template and published-edition reviews. Missing or inaccessible descriptions are shown as such; this is separate from organization-scope attribution and does not create an adoption. Verified the local CBN-CLOUD-ENC-01 description and mobile light/dark presentation; organization-scope selection and full adoption acceptance remain open.

Draft progress: v1 contains an owner-authorized, versioned adoption draft command and migration. A PostgreSQL integration test passed on an isolated copy of the local database after applying the migration, covering draft persistence, submission and independent approval. The running application's database has not received this migration, no reviewed NIST edition is published, and the end-to-end UI remains unverified. These checks do not complete adoption or production acceptance.

- [ ] From an eligible edition, choose an authorized existing Program and view its scope, selected edition, status and current revision before proposing adoption.
- [ ] Owner can propose an edition with the required rationale and expected Program version; show the result and persist/reopen pending status.
- [ ] Independent authorized reviewer can approve or reject with rationale; show approved/active and rejected outcomes accurately. Denied/self-approval, stale version, duplicate adoption, inaccessible edition and network errors have recoverable messages.
- [ ] Confirm the backend's actual lifecycle against the prototype: preview/save-draft and questionnaire selection may require additional APIs. Do not imply that a locally staged action is persisted or approved.
- [ ] In my Programs lists only authorized relationships and versions; selecting one opens the correct Program and adoption, with no cross-tenant leakage.

Reviewer rationale follow-up: pending and active adoptions show the stored Program Owner proposal rationale separately from the reviewer decision field. Checked the existing pending third-party demo proposal as Chief Risk Officer; no decision was submitted. Frontend build and adoption response check passed.

Adoption review progress follow-up: the prototype count represents linked references, not the checklist. The UI retains that measure and separately counts confirmed checklist items; organization scope and unavailable mappings remain unconfirmed, and questionnaire status is read from the scoped backend. Checked the third-party example (0 of 1 links, 1 of 4 confirmed) and cloud example (1 of 1 links, 2 of 4 confirmed), plus 390px overflow. No decisions or customer data were changed.

Program requirement creation follow-up: an authorized Program Owner can add an existing approved requirement through the Overview requirements section and v1 API, with current Program/version/permission checks. The backend currently creates an APPROVED record directly; no independent requirement approval is implied. Tested creation of DEMO-TPA-ACCESS-02 in the copied database and its appearance in the Program list; its appearance in the framework link dropdown was not exercised because the only test reference was already linked.

Framework dropdown follow-up: in the copied database, Program Owner proposed and the assigned Chief Risk Officer approved an existing synthetic Event fixture adoption for the third-party demo Program. Its unlinked A.1 reference displayed DEMO-TPA-ACCESS-02, created through the Program UI, in the requirement dropdown. Left the link unproposed for user testing. This is synthetic fixture content, not NIST publication.

Mapping review follow-up: proposal rows now show the actual pending requirement and Pending review rather than No suggested requirement; incomplete mapping pages are not assumed unlinked and cannot be used to propose another link until loaded. Empty requirements and denied-owner reasons are visible. In the isolated copy, the owner proposed DEMO-TPA-ACCESS-02 to synthetic A.1, the assigned Chief Risk Officer independently approved, and the app showed Linked. Build and mapping state checks passed. This is not a real NIST edition.

Mapping label follow-up: the reference prototype calls the column “Control link”, but the current backend returns a reviewed edition-to-Program requirement mapping, not a control link. The app now labels that column “Requirement link” on desktop and mobile. The existing synthetic adoption, linked requirement and questionnaire were inspected live; mobile dark layout and Escape dismissal of the mapping dialog were checked. The NIST starter remains unpublished and the catalog publication workflow remains open.

Mapping eligibility follow-up: the dropdown now excludes drafts, future and expired requirements, and requirements without a verifiable effective date. Unit checks cover the boundaries; build passed. The existing approved synthetic A.1 link was reopened and dismissed with Escape, and 390px document overflow checked. The governed requirement approval and NIST publication work remain open.

Requirement review v1 foundation: migration 000142 adds a tenant-scoped review record for draft requirements, independent reviewer and rationale checks, immutable decisions and protected downgrade. The v1 decision helper and scoped PostgreSQL reader are implemented; command/event/outbox integration, HTTP endpoints and UI are not yet wired. Migration and database guards were exercised in a rolled-back transaction on the copied database, and the decision helper and affected Go packages passed tests. Migration was not applied. Existing direct-approved requirement creation is unchanged.

Requirement review integration follow-up: on the copied database, the owner created a draft requirement and submitted it; the assigned CRO entered a rationale and approved it, after which the requirement appeared as approved. The event-backed v1 proposal, independent decision and bounded review list, schema migration, and v2 review panel were exercised. The legacy v1 add-requirement command still accepts directly APPROVED records, so production-wide enforcement, authority/delegation, cross-entity HTTP and recovery tests remain open. The review-card layout was adjusted and checked at desktop light and mobile dark.

Requirement creation follow-up: the v1 Program requirement HTTP command now rejects a directly approved status and defaults an omitted status to draft. HTTP regression tests verify both cases, independent review, and entity scoping; the affected v1 packages and v2 build pass. The copied-database demo was reopened as CRO and the pending supplier-access review appeared. Superseding requirements and document handoffs use separate paths that still need their own governance review, and the real NIST publication and end-to-end journey remain open.

## 4. Requirements, mappings and questionnaire

Questionnaire progress: v1 stores a selected active form revision against an exact adoption and records replacement events. PostgreSQL checks passed for selection, replacement, stale versions, audit events and cross-entity reads on an isolated copy of the local database. In an isolated live instance, the Program Owner linked the real Monthly cloud encryption form to a synthetic test edition adoption for the copied CBN-CLOUD-ENC-01 Program; Internal Auditor could view the link but the UI did not offer changes. This is not NIST publication or production acceptance. Direct unauthorized-command testing, submitted-review races, responsive/prototype parity and full end-to-end checks remain open; migrations and the new backend are not applied to the original running database.

Isolated live follow-up: Program Owner saved a synthetic edition draft for the copied cloud Program, linked the monthly encryption form and submitted it. The assigned Chief Risk Officer approved the adoption; Program Owner proposed a supporting link to the existing MFA requirement, and the Chief Risk Officer approved it. The table now displays the actual linked requirement after approval. The synthetic edition is a fixture, not NIST; no real catalog publication or production compliance outcome is implied.

Revision-safety follow-up: the published-edition adoption screen now rejects candidate or mapping pages whose adoption or Program revision differs from the loaded Program, including additional pages; it clears the displayed review data and offers retry. The frontend build and response-identity unit checks pass. No published edition was available in the local catalog to exercise this screen live; the end-to-end and multi-actor checks below remain open.

- [ ] For an active, authorized adoption, load actual edition clause references and existing Program requirement/control candidates. Paginate and show source rights and freshness.
- [ ] Suggested reuse is labelled as a suggestion; explicitly review a proposed requirement/control mapping. A candidate alone is not an approved mapping, applicability decision, evidence assessment or compliance score.
- [ ] Authorized owner can propose mappings and independent authorizer can approve/reject them, with rationale, expected revision, scoped IDs and visible pending/active/rejected states.
- [ ] Verify questionnaire link/change behavior and the responsible backend contract; display only permitted existing forms and clearly mark unsupported operations.
- [ ] Handle no published clauses, missing controls, stale source revisions, unavailable candidates and permission failures without displaying example requirements.

NIST source verification follow-up: the existing v1 offline verifier accepted the local unreviewed candidate and official source PDF, reporting 134 citations (6 functions, 22 categories, 106 subcategories), matching the pinned source hash; published=false. The v1 preparation tests passed. This is technical verification only, not independent content review, rights approval or publication.

Fresh-source cross-check: the NIST CSF reference-tool workbook downloaded to `.local/nist-candidate/NIST-CSF-2-core-download.xlsx` has SHA-256 `f8ed56726ce6e812a021011c1f36d72570809f1e94f658141a3fa15c27c433c5`. Its Introduction identifies the workbook as a user-generated tool export, not the official publication. Comparing its non-withdrawn identifiers against the local citation candidate found exactly 6 functions, 22 categories and 106 subcategories in each, with no missing or extra identifiers. The export also includes withdrawn identifiers, which must not be imported as current CSF 2.0 outcomes. This checks identifiers only; content, hierarchy, anchors, rights, independent approval and publication remain outstanding.

Published NIST display preparation: the existing library already routes published edition records to the adoption screen. A NIST publisher mark is now used for a published NIST record, without changing other published records. The frontend build passed. No published NIST edition or NIST adoption exists in the copied database, so the NIST display, draft, submission and independent approval cannot yet be exercised live; publication remains open.

Publication transaction groundwork: v1's existing catalog writer now exposes its insertion internally to a caller-owned transaction. A PostgreSQL test against the copied database verified that rolling back the transaction leaves no edition behind. This refactor does not implement publication authorization, review records, a publication API or a user interface, and no NIST edition was published or demonstrated.

Publication review groundwork: v1 now has source-verified draft, submit and independent decision domain rules with tests for self-review, stale versions, altered releases, source mismatch and rejection. Migration 000143 defines durable review state and guards; its up and down were exercised against the copied database and rolled back. These pieces are not wired to a repository, current authority, audit/outbox, API or frontend. The copied database's existing migration registry also lacks earlier manually applied migrations. Publication and the live NIST demo remain open.

## 5. Edition updates, publication and regulators

- [ ] Verify a real, authorized source for edition updates and define how version-pinned adoptions, diffs and update decisions behave. Do not silently upgrade Programs.
- [ ] Identify actual source-management and regulator APIs, roles, reviewer separation and audit records before enabling add/manage actions.
- [ ] Where publication is in scope, confirm source authenticity, checksum, content rights, independent review and immutable approval references; reject edition conflicts and retain audit history.
- [ ] Present technical source verification as verification only; it does not itself establish approval, applicability or compliance.

## 6. Design and accessibility

Library interaction follow-up: clicking a card selects it and updates its details; the framework title and arrow separately open its review. Checked NIST starter selection and arrow navigation, published fixture selection and title navigation, Enter/Space activation, light and dark appearance, and 390px/768px document overflow. The existing shell remains unchanged; prototype-wide parity remains open.



Published-edition layout follow-up: restored the prototype-style numbered scope and questionnaire cards, edition metadata, review progress/checklist, and source card while keeping real permissions and backend data. In the isolated copy, the Program Owner selected CBN-CLOUD-ENC-01 and viewed the previously approved TEST-ACCESS to CLOUD-MFA link. The page was checked at 390px and 768px for document overflow and dark appearance, and the link dialog was opened and dismissed with Escape. The fixture is synthetic, not NIST. Current shell, scope controls, mapping actions, questionnaire navigation, incomplete states and mobile table composition still differ from the prototype; matching all dialogs, dark-mode states and side-by-side screenshots remain open. The active-link dialog is read-only; a proposal form requires an active adoption with an unmapped reference. No original customer database records were changed.



Requirement-filter layout follow-up: the published-edition review keeps All, To review and Linked on one row, and places the explanatory text below on narrow screens. Checked the isolated live demo at desktop and 390px in light/dark, including keyboard activation and the existing filter results. Complete adoption-page prototype parity remains open.

Requirement-links section follow-up: the published-edition view now uses the reference's four-column table, row action, status chips and review dialog; small screens replace the table with labelled cards. The live synthetic fixture was checked at desktop and 390px, light/dark, filter keyboard activation, dialog and focus return. The backend does not support changing an approved link, so its row action is View rather than the prototype's Change; View controls remains unavailable. The refactored propose and review commands still require a fresh end-to-end retest, and full-page prototype parity is not established.

- [ ] Compare approved library and adoption reference states with the implementation at matching desktop, tablet and mobile sizes, light and dark modes, including dialogs and empty/error states.
- [ ] Preserve the current shell and Home navigation; record any intentional difference from the reference. Keep information readable without page-level horizontal overflow.
- [ ] Test keyboard navigation, visible focus, semantic tabs, labels, accessible status/error messages, dialog focus and return, and usable touch targets.

## 7. Validation and demo

- [ ] Test frontend contract adaptation, pagination, filter/selection behavior, response scope and errors; test backend authority, tenant isolation, revision conflicts, duplicate proposals and mapping decisions.
- [ ] Use an authorized test account and a published test edition where available; record the source, role and database used. If no safe edition exists, report the blocker instead of substituting prototype values.
- [ ] Live demo: sign in; browse/filter an edition; inspect source and rights; choose a Program; propose adoption; independently review; reopen the result; inspect and review a requirement mapping; demonstrate any actually supported questionnaire link.
- [ ] Record unsupported operations, test results, screenshots and any remaining prototype differences. Do not mark full acceptance until the agreed workflow and checks pass.

## Suggested sequence

Prototype progress: a separate `framework-publication-prototype` now demonstrates edition details, source and rights, references, draft saving, review, return for changes and simulated approval. Browser checks exercised the two decision paths, missing required name, draft reload, keyboard step activation, light/dark and desktop, tablet and phone widths; phone page overflow was corrected. The prototype is browser-local and is not a published backend edition. Production acceptance items above remain open.

Default catalog scope: see `docs/FRAMEWORK-DEFAULT-CATALOG.md` for the seven entries in the library reference plus SOC 2; ISO/IEC 27001 is already included. The v1 backend migration installs eight reference-only templates and 34 starter guidance areas; the authenticated v1 reference-templates endpoint returned these records in the local demo. Official artifacts, review evidence and a governed publication path are still required for published editions.

Update: the v2 library now consumes the v1 reference-templates endpoint, shows the eight starter records and their purpose, source, assessment prompts and evidence examples, and keeps adoption disabled for unpublished starter content. Separate published-edition loading and adoption remain available for actual published records; when all template jurisdictions are selected, the published-edition request covers Global only and says so in the footer. Live checks covered ISO and SOC 2 details, search, Nigeria filter and reset, keyboard expansion, desktop light, phone light/dark, tablet width and page overflow. The adoption workflow cannot yet be demonstrated against a real edition because the database has no published catalog edition. Full reference content, remaining prototype parity and complete workflow acceptance remain open.

Filter and badge follow-up: Clear filters now resets both search and jurisdiction and announces completion, including when no filter is selected. The selected template uses its short framework mark in the detail badge, with mobile overflow protection. Checked both filters and keyboard reset live, plus 390px and 768px page widths and light/dark rendering. The user specified that the industry filter must use reviewed classifications only; none are currently supplied by v1, so the control remains unavailable with a visible explanation. Industry filtering remains open pending reviewed data and backend support.

Navigation follow-up: clicking a framework row opens its review page. For starter templates, the page uses the reference's Program/scope, requirement links, questionnaire, adoption review and edition details structure. Programs are loaded from v1; selecting one is read-only and starter assessment areas are identified as guidance. Submission, draft saving and questionnaire linking remain unavailable for these unpublished templates. All eight template links, the return button, keyboard activation, a real local Program selection, light/dark and 390/768px layout were exercised. No published edition exists in the local catalog, so the real proposal/review workflow and full adoption prototype parity remain unverified.

Prototype composition follow-up: the starter-template review now restores the reference's numbered cards, mapping filter bar and four-column table, questionnaire card, adoption progress/checklist and illustrated edition card. Unknown mapping status is shown rather than sample counts. A View dialog exposes actual starter guidance and returns focus on Escape. Compared initial desktop render with the reference at the same browser width; checked 390/768px overflow, mobile card composition, dark appearance, dialog and keyboard dismissal. Existing shell and authenticated session banner remain different from the reference. The source prototype's editable control mapping/form dialogs, actual progress, saved drafts and submission cannot be verified or reproduced as working features for unpublished templates; real published-edition view and all states/breakpoints still require parity testing. Do not mark 100% parity or full workflow acceptance.

Source-card follow-up: corrected the tablet/laptop grid stretching the edition-details panel to the review panel's height and restored the reference's connected-node motif. Checked NIST at desktop, 390px and 768px, dark mode, and opened and dismissed a starter-area dialog with the keyboard. Mappings, questionnaire linking, draft saving and submission remain unavailable for starter records and are not claimed as implemented.

The official NIST CSF 2.0 reference tool provides machine-readable Core content: https://csrc.nist.gov/Projects/cybersecurity-framework/Filters. It is a possible source for preparing an edition, but does not itself provide the application's independent content review, approval record, publication or Program adoption.

1. Confirm the approved prototype and desired scope; inspect the actual signed-in v1 edition response and local published records.
2. Fix the library's backend contract and show honest empty/error states; test and demo.
3. Derive and review an adoption prototype, if changes are needed, before app implementation.
4. Connect Program adoption and independent review, followed by requirement mappings and questionnaire integration where supported.
5. Address edition updates, source publication and regulator administration only after their contracts and authorization are confirmed.

## 1 December 2026 · V2.15 Frameworks comparison

Compared the archived framework-library entry and adoption route with the local signed-in Program Owner on port 5174. The library has the reference heading, card list and selected-record inspector. The app adds catalog filters and displays the authorized v1 records. The starter wizard has the reference step strip, Program scope, requirement review, preview rail and linked questionnaire section. The signed-in app uses the shared account menu and the existing navigation.

Changed the library to label starter actions Review starter template and identify starter requirements explicitly. Removed the inspector's unavailable API fixture metric. Published-edition actions retain their own labels and route.

Browser checks covered the light library, light and dark adoption, keyboard entry to the wizard, and focused validation when proceeding with unreviewed requirements. The app had no horizontal overflow at viewport widths 1440, 768 and 390. The reference adoption route also had no horizontal overflow in light mode at those widths. The frontend build and 15 focused Frameworks checks passed. No records were changed. A seeded requirement in the starter pack still displays DEMO in its stored title. End-to-end published adoption, independent approval, remaining wizard states and full screenshot parity are open.

### 1 December 2026 · Local starter adoption handoff

Program Owner exercised requirement review, kept the remaining defaults, reviewed the monitoring policies, and reached People & review. Saved the draft in the tab, reloaded the library, and reopened it from the same ISO/IEC 27001 starter. Created PostgreSQL Program 01a233ca-299c-71b4-a26d-8c9c82cf6fbc for fictional verification, selected Technology, and submitted the adoption with linked questionnaire revision 3. The wizard showed Awaiting independent review and disabled resubmission. Chief Risk Officer reopened the pending record from Program Requirements under Source & Program settings and reached the approval confirmation. After explicit authorization, Chief Risk Officer approved this fictional local adoption with the recorded rationale that the pinned framework, reviewed requirements and Technology scope were verified. The UI confirmed Starter adoption approved. Reloading the saved adoption route as Chief Risk Officer still showed Approved adoption and questionnaire revision 3. This verifies starter adoption only. The pending link now says Open pending adoption.
