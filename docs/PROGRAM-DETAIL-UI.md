# Authorized Program detail — first UI binding

The approved Program Workspace can resolve an explicitly requested Program using `?screen=programs&program=<UUID>`. It performs a same-origin `GET /api/v1/programs/{id}` with the current browser session and `cache: no-store`; **it never supplies tenant IDs, principal IDs, role claims, signed identity envelopes or shared signing keys**.

The existing server-only authenticator and PostgreSQL read repository enforce the actual tenant, legal entity, scope and record authorization. The browser ID is a requested locator, not a permission grant.

The response is checked for matching ID, a nonempty name, revision and updated time. Only approved metadata populates the Program header. Compliance values, issues, evidence, assessments, owner, action buttons and organization scope remain unavailable until their own authorized, source-versioned read models exist.

Status handling is explicit: `401` sign-in required, `403` access denied, `404` unavailable/absent Program, other errors unavailable with retry. A stale fetch is aborted on Program changes; no sample data is inserted.

## Activation dependencies

The v2 API defaults to catalog-only. The route exists only with `CLEARSIGHT_V2_PROGRAM_READ_ENABLED=true`, a compatible isolated database, TLS-verified PostgreSQL and upstream trusted signed identities. The same-origin edge must strip identity signature headers from external requests and issue fresh signed actor context on authenticated requests.

**Not yet complete:** Program picker, authenticated user session UX, full v1 migration, evidence-backed compliance status, role-scoped operational panels and reports. No desktop/browser data binding is considered production-ready without those checks.

## V2.15 workspace acceptance

The [Program workspace reference](design/references/clearsight-v2.15/program-workspace.html) is the design source for the detail screen opened from the Programs catalogue. The overview uses the reference's respondent strip, page actions, target bar, four posture cards, tab row, requirement outcomes, response and accountability cards, and linked documents register.

| Reference surface | React and v1 behavior |
| --- | --- |
| Workspace navigation | The six reference tabs are Overview, Requirements, Assessments, Documents, Monitoring and Activity. Home and Programs keep their existing destinations. The Copilot source list can open a linked Program issue. |
| Shared organization scope | Branch, Department, and Unit appear in the shared header across Home, Frameworks, Programs, and Forms. Options come from the signed-in v1 hierarchy. A selection narrows the Programs catalogue and Home risk and loss metrics. Individual Program records, Frameworks, and Forms keep their authorized record scope. |
| Respondent and assessment actions | The respondent strip reflects authorized Program requests. Full response history opens assignments, submitted revisions and recorded activity for the Program, with respondent and state filters. Export includes the filtered assignment and activity metadata. |
| Named assignment | The header action opens the assignment dialog in the current tab. V1 requires an approved form and reporting period, pins the independent reviewer from the adoption, and accepts the named respondent and due date. A selectable reviewer and an assignment reason are unavailable in this contract. |
| Target and posture | The target control shows the verified Program legal entity. The four posture cards use the authorized current conclusion records within the effective Program scope. Explicit exclusions and deferred requirements are outside the denominator. Prior conclusions without a current matching source count under Needs refresh. Target switching requires an additional scope contract. |
| Requirement outcomes and inspection | The table shows approved requirements with the reference's Conclusion and Reviewed columns. The centered inspection links the approved wording and submitted evidence to a separate conclusion and rationale. The backend binds the acting reviewer to the session and requires the current reviewed submission for the mapped requirement. |
| Source, monitoring and collaboration | The Overview rail shows the next or latest authorized assessment and source/accountability. Program settings and framework details are available from Requirements. Monitoring reuses recurring assessment schedules. Copilot opens inline with three local tasks, authorized sources and a follow-up draft for human review. Program-level mentions require a recipient and delivery contract. The dialog shows the current source and explains why Add mention is unavailable. |
| Documents and activity | Linked documents open at the authorized submission, field and artifact. Attach opens the existing document dialog. The full Documents tab consolidates the existing register and review. Activity keeps its period, filters and export. |
| Monitoring | Question policies show the freshness, attachment requirement and verification method from the pinned questionnaire in each active starter adoption. Recurring assessment settings use the existing owner proposal and independent approval workflow. Prototype fixture execution is unavailable in this workspace. |

### Checks

- [x] Frontend production build passed. The frontend regression suite passed 103 checks and skipped the paired v1 schema check.
- [x] Opened two Programs from the catalogue with the local v1 Program Owner account. Verified workspace keyboard navigation, an Activity period change, and opening and closing the assignment, schedule, and attachment dialogs.
- [x] Opened an exact linked PDF from Overview, rendered its first page, and verified that Escape closes the preview before the record dialog and restores focus to the originating row.
- [x] Compared the live overview and reference at 1440, 768, and 390 px in light and dark. No page-level horizontal overflow was observed at those widths.
- [x] After refreshing the local v1 API, both Programs returned populated workspace results. Supplier Access Assurance had five approved requirements and seven assessments. Information Security had five approved requirements and one assessment. The saved rows agreed with the previous workspace at port 4187.
- [x] Removed the extra Overview counts, control-area disclosure, recent assessments table, Needs attention, and Program setup cards to match the CTO's Overview structure. Assessment details and counts remain in Assessments. Program settings and source inspection remain in Requirements.
- [x] Opened Copilot on the Assessments tab. Verified summary, evidence gaps, requirement source inspection, draft review, and keyboard focus return.
- [x] Verified seven saved assignments in Full response history, filtered by respondent, exported the filtered metadata, reopened the route after a reload, and opened an exact saved response revision.
- [x] Loaded the approved adoption and pinned reviewer from live v1. Verified invalid date handling and the assignment save payload with a browser-intercepted request.
- [x] Checked the marked controls and response history at 1440, 768, and 390 px in both themes. Verified that the Evidence Respondent account sees its own assignments and cannot start a named assignment.
- [x] Compared the marked Copilot panel and organization scope header with the CTO inbox prototype at 1440, 1162, 768, and 390 px in both themes. Verified keyboard access to the source disclosure and wrapping of long source titles.
- [x] Used isolated browser fixtures to verify cascading selections, exclusion of non-filterable areas, selection persistence across navigation, scope-specific catalogue, risk and loss requests, and clearing the selection.
- [x] Walked all four saved NDPA requirement inspections on port 5174 with Enter and Escape and verified focus return. The assessment link opened the saved response. The Overview fit at 1440, 768, and 390 px in both themes, and the centered dialog fit at all three widths.
- [x] Opened Response due date in New assessment and Frequency in Monitoring as Program Owner. The saved NDPA assessment showed Reviewed, Chief Compliance Officer, 11 December 2026, and Chief Risk Officer. No active schedule was present.
- [x] Recorded and reopened all four synthetic NDPA requirement conclusions on port 5174 as Chief Risk Officer. Verified the saved rationale, reviewer and date after a page reload. Checked the conclusion dialog at 1440, 768, and 390 px in light and dark, and exercised opening and saving by keyboard.
- [x] Matched the prototype's green, amber, and red conclusion mapping. Verified the saved amber badge on Overview, Requirements, and Inspect, including its dark-theme colors.
- [x] Verified the NDPA posture values on port 5174 after reload and matched them to the four saved decisions. Checked layout at 1440, 1162, 768, and 390 px in both themes. Regression coverage distinguishes current conclusions, prior conclusions, unassessed requirements, and exclusions.
- [x] Verified all 12 saved NDPA question policies on port 5174, including four mandatory attachment fields. Opened the schedule proposal form as the Program Owner and confirmed that the Chief Risk Officer could view the empty schedule list. Checked the policy table at 1440, 768 and 390 px in both themes.
- [ ] The Program Owner demo account has no selectable organization areas. Live filtering requires v1 to return areas authorized for the signed-in account.
- [ ] No assignment or document submission was sent during the demo.
- [ ] Target switching, mentions, and prototype monitoring fixture execution require backend contracts.
