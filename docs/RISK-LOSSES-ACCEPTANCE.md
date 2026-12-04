# Risk & losses delivery and acceptance

Baseline recorded 3 December 2026. All items below are pending verification in the current V2 app. Existing V1 code and prototype behavior inform the work.

## Working procedure

- [ ] Read both repository AGENTS.md files. Record branch, HEAD and staged and unstaged changes in both checkouts. Preserve unrelated changes and keep the Vendor release separate.
- [ ] Work in `C:\Projects\clearsight2-grc` for V2 UI and frontend tests and `C:\Projects\clearsight-grc` for V1 services, contracts and backend tests. Reuse the shared shell and authenticated contracts. Preserve Home navigation.
- [ ] Read the archived V2.15 README, MANIFEST and route manifest first. Trace the relevant HTML, CSS and final JavaScript overrides. Preserve archived originals.
- [ ] Before every live run, verify the frontend target, backend build revision, database and test identities. Use isolated data and keep external delivery disabled.
- [ ] For each phase, run affected tests and verify saved outcomes in the normal UI. Check keyboard use, desktop, tablet and phone layouts, both themes, and restricted and empty states. Fix failures and resume the interrupted step.
- [ ] Retain dated evidence with actor, scope, exact record and revision, action and saved result. Show the workflow in one visible local tab and save any illustrated demo under `.local/demo-packages/` in a dated folder. Check full-page captures and relative links.

## Phase 1 · Organization Setup and access

- [x] Map the existing V1 organization manager, proposal, approval and scope reads to V2. Record which roles can perform each action.
- [x] An authorized proposer creates Ikeja Branch → Operations → Teller Services. A separate authorized approver approves it. Verify persistence after reload, selector behavior and denial for an unrelated account.

## Phase 2 · Risk register and controls

### V2.15 design and workflow acceptance

Source for this section is the archived V2.15 package. The open Downloads copy matches the archived entry point and the checked interaction scripts byte for byte. A saved command or opened record does not pass a design criterion.

| Screen | Required prototype sequence and workflow | Acceptance |
| --- | --- | --- |
| Risk & losses overview | Header actions, Overview/RCSA/Key indicators/Loss events/Controls, scoped loss totals and period, inventory strip, location breakdown or linked loss rows, selectable residual matrix, searchable risk register table | Partial. Header actions and section order follow the reference. The loss summary and period query use V1, and authorized child areas drill into the same Overview. The residual matrix uses V1 current ratings for a complete scoped register. Ikeja has no ratings in this fixture, so the populated-cell filter still needs a live test. Loss event rows, breakdown bars, the remaining inventory measures, owner/inherent register fields, Risk insights, Record loss, Copilot and the other module tabs remain open. |
| Risk workspace | Risk breadcrumb and heading, owner/category/treatment/version context, record-local Overview/Controls & assurance/Loss events/Actions, causal chain, baseline and appetite, assessment and linked records | Partial. Exact risk, causal chain and saved control link are available. Record-local navigation, rating context, assessments, actions and loss views remain open. |
| Control workspace | Exact control heading and scope, implementation and procedure, test history, independent review, requirements, supported risks and evidence | The exact control, saved procedure, test history, independent review, mapped requirements and scoped supported-risk links passed in staging. |
| Control test and independent review | Start test with published form, locked submission with sample and evidence, independent decision, correction, approval and exact return | Passed in staging. The published test, immutable submitted and corrected revisions, required evidence file, independent decision panels, and exact return are available within Risk & Losses. Visual differences are listed in the checkpoint below. |
| Risk editor | Inspect the final form, defaults, Review changes, cancel/return, success and denied states | Editing, review, cancel and save passed in isolated staging. Accountable owner and primary-control designation are read-only on this V1 path. |

Before marking a row complete, retain paired full-page renders of equivalent states at desktop, tablet and phone widths in both themes, inspect ordering, spacing, keyboard focus and navigation, and record unmatched or unavailable interactions.

3 December Overview comparison. Captured the shown Downloads page and the live app at the Ikeja branch scope, at 1163 × 678, 768 × 900 and 390 × 844 in light and dark. The prototype has illustrative ratings, losses and additional departments. The live fixture has one outage risk, zero ledger events in the tested period and no current ratings. The phone Overview keeps its tab row on one line and shows register results as cards with the ratings and treatment fields. Captures and measured panel positions are in `.local/demo-packages/2026-12-03-ikeja-approval/overview-comparison/`. App testing used V2 port 5256, the isolated V1 build based on `128a78f5` with local catalogue and direct-scope patches on port 8256, and the isolated Ikeja database.

Shared header checkpoint. V2.15's final header comes from `role-experience.js` with the responsive rules in `premium-foundation.css`. The desktop header keeps the three scope fields on the brand row and expands search and account text at 1440 px. At 1023 px and below the scope fields move to their own row. Below 768 px the fields use 44 px controls and hide the in-field clear buttons and reset button. The app retains the phone account menu for sign-out and labels global search unavailable. Prototype search, display settings and notification data were outside this correction. Browser assertions cover containment, row placement and responsive visibility at 1484, 1440, 1024, 768, 767 and 390 px in both themes. Prototype and live captures are retained under `.local/demo-packages/2026-12-03-ikeja-approval/responsive-header/`.

- [x] Save an outage risk in Teller Services with its owner, cause, event and impact. Link the existing or newly defined backup-power control and open both exact records.
- [x] Retain the control procedure, frequency, owner and evidence. Verify that a tester can submit evidence, an independent reviewer can return or accept it, and the decision or follow-up remains available on reload.

**3 December staging checkpoint, backup-power control.** On Ikeja Branch → Operations → Teller Services, Program Owner confirmed the saved daily UPS check and weekly transfer test, then submitted the weekly test for 30 November–6 December. The synthetic test dated 3 December covered four of four terminals with zero exceptions and saved the reference `STAGING-IKEJA-UPS-2026-12-03`. Chief Risk Officer independently accepted response revision 1 and confirmed the decision and rationale after reload. Program Owner had no review action. The exact assessment links back to the original control, risk and Teller Services scope. The control history displayed Reviewed in light and dark at desktop, tablet and phone sizes. Keyboard activation opened the test and the review dialog.

The request was issued through the existing V1 evidence endpoint with its own saved question definitions. It had no separate published form revision or uploaded attachment. The accepted response, rationale and evidence reference are persisted. The correction path is reserved for a separate test. The live target was V2 on 5256, V1 on 8256, with V1 based on `128a78f5` and the existing catalogue and direct-scope fixes, using the isolated `clearsight_risk_losses_20261203` database. See `.local/demo-packages/2026-12-03-ikeja-control-test/` for the exact request, response and review identities and full-page evidence.

**4 December staging checkpoint, published control test.** Program Owner submitted the Control assurance test form for publication. Internal Auditor approved revision 3. Program Owner opened **Record a control test** on the linked backup-power control in Ikeja Branch → Operations → Teller Services, saved and reopened a draft with the attached `ikeja-backup-power-staging-log.txt`, and submitted response revision 1. The synthetic test covered four of four terminals with zero exceptions for 1–3 December. Chief Risk Officer returned revision 1 for more detail on how availability was verified. Program Owner added the test-transaction check and resubmitted with the same attachment. Chief Risk Officer approved revision 2. Reload preserved both decisions and the evidence link. An authorized download matched the original synthetic log. The exact return opened the same control, risk and Teller Services scope.

V1 stored test request `01a23c80-5eb4-70dd-a38c-c0603bdb8085`, pinned form revision 3 of `01a23c71-4efd-7cfb-ba5f-63b22ebbf57e`, and retained artifact `01a23c80-5ee4-7aff-b87f-918de097ce84`. The return decision is `01a23c82-8e63-7eb1-8165-76d6d162b8ea` and the approval is `01a23fb4-5a05-7827-9f62-1fe0c3659a9a`. V2 used port 5264 and V1 port 8264 with enforced command authorization and the isolated PostgreSQL database `clearsight_risk_losses_20261203`. The V1 image digest was `sha256:9fc1f7b845f13161f0a3ae9f361dba2329e6daaf27ba21b79dfd498e518d78cf`.

Compared full-page Start test renders at 1163 × 678, 768 × 900 and 390 × 844 in light and dark. The app uses verified actor fields, a required upload in place of the optional document selector, and V1’s existing response and review screen for returned and submitted tests. V1 does not supply a current control effectiveness value to the editor. The published revision, documented differences, exact records and captures are in `.local/demo-packages/2026-12-03-phase2-control-assurance/`.

**4 December staging checkpoint, submitted and independent review screens.** From the linked backup-power control’s Test history, Program Owner opened the locked revision 1 with four of four terminals sampled, no exceptions, form revision 3 and the uploaded `ikeja-2026-12-04-transfer-log.txt`. Only Chief Risk Officer could record the decision. Chief Risk Officer returned revision 1 for the specific transaction used to verify availability. Program Owner followed **Correct and resubmit**, added the balance inquiry check for each terminal and resubmitted with the original attachment. Chief Risk Officer approved revision 2. The rationale persisted on reload. Revision 1 retained the original method and return rationale. Both revisions referenced the same attachment, and the approved revision’s downloaded bytes matched the original staging log. **Back to control** returned to the exact risk, control and Teller Services scope.

The V1 request was `01a23fbe-5b8e-7078-a0e2-5fe31664ac6f`, with response revisions `01a23fbf-6290-70ec-86b0-ea58539cae49` and `01a23fc4-aab8-77c1-8910-cdee957e3a15`. The return and approval receipts were `01a23fbf-78eb-70e9-9a53-e5774af9c710` and `01a23fc4-c694-7d97-be45-ea46608e0249`. The test used the same verified V1 image and isolated PostgreSQL database as the published test checkpoint.

Paired full-page comparisons cover the tester submission, independent review and recorded approval at 1163 × 678, 768 × 900 and 390 × 844 in both themes. The live screen shows the verified reviewer account, a correction deadline when returning a test, and a downloadable V1 artifact in the evidence slot. The live effectiveness card distinguishes the test conclusion from current control effectiveness, which V1 does not provide here. Work & Approvals continues to use the existing Program assessment destination. The scoped Risk & Losses walkthrough starts from the linked control’s Test history. See `.local/demo-packages/2026-12-04-control-test-review/` for the walkthrough, comparisons and stored outcome.

**4 December visual retest.** The State badge matches the archived prototype's computed colors for Approved (teal), Submitted (blue) and Changes requested (neutral outline). The submitted facts and recorded decision use the prototype's panel proportions, type rhythm and mobile stacking. The form revision stays visible beside the record heading, and the decision rationale sits above the reviewer and date. Verified at 1163 × 678, 768 × 900 and 390 × 844 in light and dark. The Approved and Changes requested checks used the existing saved staging revisions. Submitted was projected in the test browser by omitting the decision from its read response. Keyboard navigation between revisions passed. Evidence is in `.local/demo-packages/2026-12-04-control-test-polish/`.

**4 December staging checkpoint, Edit risk context.** Program Owner opened the prototype-shaped editor for Teller service outage in Ikeja Branch → Operations → Teller Services and verified the saved field defaults. Review changes showed the exact old and new cause and the change rationale. Back to edit retained the draft, and cancel returned to the exact risk without saving. Save updated risk revision 2 to revision 3, and a fresh read and the persisted V1 audit event confirmed the cause and rationale. Chief Risk Officer had no edit action. The selected scope, saved owner and linked backup-power control were preserved. Compared the archived editor and live app at 1163 × 678, 768 × 900 and 390 × 844 in both themes. The archived context editor saves directly. The app adds the requested Review changes step. V1 retains the existing owner and does not designate one control link as primary, so those fields show the current authority and linked control context without accepting edits. Evidence is in `.local/demo-packages/2026-12-04-ikeja-risk-editor/`.

**4 December staging checkpoint, Requirements and Supported risks.** Program Owner proposed the synthetic requirement **Verify teller backup power before opening** (`IKEJA-UPS-READINESS-DEMO`). Chief Risk Officer approved it, and Program Owner mapped it to the backup-power implementation. The control opened the exact approved source statement by keyboard. Its scoped list returned the saved **Teller service outage** risk and opened that exact record. The saved control link reopened the same implementation. Evidence Respondent received a denial for the same scoped relationship read. Compared the prototype and staging at 1163 × 678, 768 × 900 and 390 × 844 in both themes. V2 used port 5264 and V1 port 8264 against isolated PostgreSQL `clearsight_risk_losses_20261203`, with V1 image `sha256:c0804562e36fe741466b04f5183e8e9783ac0f4c350df2512c74070c8855759c`. Exact mapping and screenshots are in `.local/demo-packages/2026-12-04-ikeja-control-relationships/`.

## Phase 3 · Risk and Control Self-Assessment

- [ ] Verify a scoped cycle, first-line assignment and pinned assessment population. Submit a risk rating with control evidence, return it for correction, then independently approve a resubmission.
- [ ] Confirm when the effective residual rating changes. Verify prior revision history, separation of roles and out-of-scope denials.

## Phase 4 · KRI and branch reporting

- [ ] Map authoritative questions, workbook provenance, answer types, conditions, revisions and approved threshold ownership. Keep prototype thresholds out of operational data.
- [ ] Verify a searchable library and a reporting cycle pinned to a known revision. Assign one return per branch and demonstrate submission, independent correction and acceptance, late or missing returns, and follow-up on a saved exception.
- [ ] Verify continuous-indicator investigation and drill-down to the source data where supported.

## Phase 5 · Loss events and reporting

- [ ] Capture and independently review an outage loss. Verify import validation and duplicate handling, correction, recovery verification and applicable reversal, closure and reopening.
- [ ] Reconcile gross loss, verified recovery and net loss by period, branch and currency. Open the exact contributing records from the totals.

## Phase 6 · Cross-module acceptance and release

Production-readiness gate: confirm V1 enforces organization scope on direct risk reads and on list requests without an explicit organization filter. Test a same-entity actor outside Teller Services. Keep the governed access proposal, independent approval, and revocation receipts with the staging evidence.

- [ ] Verify Work & Approvals routes to exact records, completed items clear, and unauthorized actors cannot open restricted records.
- [ ] Demonstrate the Ikeja scenario end to end in one visible tab. Verify the branch owner, independent reviewer and head-office viewer each see the correct data.
- [ ] Obtain separate approval for this module's PR and release actions. Run exact-head CI, verify the deployed revisions and repeat the hosted smoke checks after deployment.

## Implementation order

The KRI Question Library was initially proposed as a bounded read-only task that could proceed during the Vendor release. The prototype already gave it a clear scope. The subsequent hierarchy review identified the dependency for assigning branch returns, linking accountable owners and rolling up results. Start implementation with Organization Setup and a scoped risk record. Map KRI contracts alongside that work.

## 3 December 2026 evidence

### Organization Setup

- V2 started from `def00ce` on `0y3/Me/vendor-onboarding-v215`, with an unstaged `AGENTS.md` and this new checklist. Phase 1 UI changes are on local branch `0y3/Me/risk-losses-v215`. The V1 Vendor worktree was clean at `128a78f5` and supplied the backend without code changes.
- The visible V2 entry is **Organization setup** at the bottom of the shared sidebar, in place of the previous disabled Settings item. Home navigation remains as it was. V2.15 covers the shared shell and Risk & losses routes. The October Enterprise Setup reference supplies the organization hierarchy, search, change summaries and selection panel. The V2 adaptation focuses on creating an area and approving or rejecting pending proposals. Editing, moving and retiring existing areas and the other Enterprise Setup destinations were outside this tranche.
- The V1 overview requires identity read. Its server-issued `can_configure_organization` flag represents identity configuration and governance write permissions. Proposal, approval and rejection recheck permissions server-side. The shared selector reads the signed-in actor's filterable hierarchy from `/api/v1/context`. A persisted organization position with `OVERSIGHT_READ` supplies the CRO's selector access in the isolated fixture.
- V2 on `127.0.0.1:5212` proxied to V1 on `127.0.0.1:8196`. The running PostgreSQL build was `128a78f59119c61cd74b6c7e8535512d5675c31d`, in command authorization enforcement mode with external delivery disabled. Database `clearsight_risk_losses_20261203` was copied from the previous isolated synthetic Work & Approvals fixture. Artifact storage was separate.

| Saved area | Code and type | Area ID | Proposal ID |
| --- | --- | --- | --- |
| Ikeja Branch | `IKEJA` · Branch | `01a23b39-3e37-7cf7-aa15-c802902949d3` | `01a23b39-3e42-71d1-b85a-c6a1a0abf216` |
| Operations | `IKEJA-OPS` · Department | `01a23b39-5395-7993-b59d-fa100ed0fe25` | `01a23b39-5398-7497-92ce-a98612720a96` |
| Teller Services | `IKEJA-TELLER` · Business unit | `01a23b39-6922-7455-85b6-26667bbdfcf1` | `01a23b39-692e-7093-98ac-e73d8a374a86` |

- Maker was System Administrator `00000000-0000-4000-8000-000000000105`. Checker was a distinct principal `00000000-0000-4000-8000-000000000104`, given the System Administrator role through V1's isolated development authenticator for the test. Its default GRC Administrator demo login lacks the required permissions. The maker received 409 attempting approval. The checker received 204, and all three version 1 records survived reload with the exact parent IDs.
- CRO `00000000-0000-4000-8000-000000000101` selected Ikeja Branch, then Operations, then Teller Services from the authorized hierarchy and carried that selection to Programs. Evidence Respondent `00000000-0000-4000-8000-000000000108` received 403 on the setup overview and the explicit Teller Services risk query, and had no selectable Teller Services entry.
- The initial browser run retained the write receipts. The redesigned panel was checked against the same records with keyboard open, Escape and focus restoration, branch collapse and expand, search through a collapsed branch, and the selected-area panel. Captures cover 1440, 1163, 768 and 390 px in light and dark with no horizontal page overflow. The selected area moves below the hierarchy at phone width. V2 build, Work link tests and focused V1 scope tests passed. Evidence lives in `.local/demo-packages/2026-12-03-risk-losses-phase1/`.

### Scoped risk and KRI

- The CRO's scoped outage create reached the versioned V1 risk command and returned 403 `approval_required`. No outage risk was saved. The reusable control catalogue returned a complete empty set for the demo CRO. The backup-power link and exact-record walkthrough remain open.
- V2.15's `kri-question-library.html` starts at `kri-library`. `branch-kri.js` supplies the final library, branch return and cycle handlers. The later `premium-risk.js` adapts their presentation. The archive links 51 questions to `Branch KRI .xlsx`, sheet `Branch KRI November '25`, columns D:BB, under local schema `BRANCH-OPS/2.0`. The archive states that the workbook supplied no thresholds.
- V1 records workbook cell provenance on response answers and provides typed Form fields and conditions with revision-pinned requests. The branch KRI design documents one register with per-branch responses. The published question and condition mapping still needs source reconciliation. Approved threshold owners, effective policy revisions and their link to the reporting cycle still need verification before Phase 4 passes.

### Ikeja workflow continuation

- Navigation correction follows V2.15 `assets/app.js` (`riskTabs`), the scoped landing override in `assets/experience.js`, and the risk record overrides in `workflow-completion.js` and `operations-interactions.js`. The landing page shows Overview, RCSA, Key indicators, Loss events and Controls in source order. This tranche connects Overview only. The risk and linked control omit module tabs and return to their respective parent views. The browser regression asserts the landing label, order and active state, absence of module navigation on both records, and their return links.

- Program Owner saved `IKEJA-TELLER-POWER` (`01a23c3a-0bd0-7e7c-a9f6-ab271043c0be`) in Teller Services, then linked the backup-power implementation `01a23c31-e407-7fc5-a1f0-fb821a9ec206` using catalogue entry `01a23c3b-ac7c-7d3d-92c6-fc563a88e925`. The browser reopened both saved records after reload and verified the control's return link. The patched local V2 preview on 5256 proxies to V1 on 8256 using the isolated staging database. V1 uses baseline `128a78f5` plus local catalogue decoder and direct scope changes.
- Production release remains blocked. Evidence Respondent received 403 on the direct risk URL, but an unfiltered risk-list search still returned the Teller Services risk. The scoped workflow check above covers the saved outcome only. Evidence and full-page captures are in `.local/demo-packages/2026-12-03-ikeja-approval/`.

- Staging access proposal `01a23c28-500f-705d-be18-d404cc1c073a` is pending in `clearsight_risk_losses_20261203`. System Administrator proposed position `IKEJA-TELLER-OWNER` for the demo Program Owner at Teller Services only. The position and its separate scoped oversight role binding require independent approval before the staging workflow can proceed.
- Later on 3 December, the isolated walkthrough used principal `00000000-0000-4000-8000-000000000104` as its default checker. That checker simulated the position change, independently approved it, and independently approved role proposal `01a23c31-b69e-7f1b-b43c-436374a7ccc8`. The Program Owner's subsequent V1 context showed Teller Services as filterable. V1's position workflow checks reviewer permission and maker-checker separation at decision time. The recorded default is for the demonstration and can be replaced by another eligible checker.

- The shared scope bar and Organization Setup tree now use the same inspection selection. A setup reader can inspect areas returned by the access overview. Operational screens continue to use only the actor's filterable areas from V1 context. The V2.15 header's Scope label, cascading selectors and clear actions apply to both views.
- The V2 Risks entry now reads the selected area's register, creates risks with the verified actor and selected area, links catalogue controls with the current risk revision, and opens a linked control by its Program implementation ID. The separate RCSA, indicator and loss tabs still await their own integrations.
- The live browser verified tree-to-header and header-to-tree selection, the unrelated account denial, and both themes at 1440, 1163, 768 and 390 px. In the CRO session, the Teller Services risk register returned an empty population and retained the selected scope after reload. The V2 build and Work link tests passed. Retained captures are under `.local/demo-packages/2026-12-03-ikeja-risk-scope/`.
- The isolated V1 route selects Program Owner `00000000-0000-4000-8000-000000000107` for accountable-owner commands. That identity's V1 context did not include Teller Services. A grant limited to Teller Services in the isolated fixture awaits explicit authorization. At this checkpoint neither the outage nor the control link has been saved.
