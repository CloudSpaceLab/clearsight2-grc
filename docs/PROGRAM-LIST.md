# Program discovery — actor-scoped, bounded list

`GET /api/v1/programs?limit=25&cursor=...` is registered only when secure Program-read activation succeeds. It shares the signed actor validation used for `GET /api/v1/programs/{id}`.

- Scope is derived solely from the authenticated actor, never a client tenant, principal, entity or department argument.
- PostgreSQL applies tenant/legal-entity filters and exact active organization-scope grants **before** ordering, paginating or returning records.
- Keyset position is a UTC timestamp/UUID of the previous last visible Program, not an authorization token. The same actor's access is re-evaluated every page; no total counts or unrestricted offsets.
- Response includes only Program ID, name, source revision and last-updated timestamp. No compliance posture, restricted Matter details, evidence or assessment data.
- Page sizes are bounded to 1–50, default 25; malformed pagination and all unknown filters fail closed.
- Response serialization validates every row's permitted tenant/entity/department, even if repository data were inconsistent.
- The opt-in startup schema check prepares *both* detail and list queries.

The [full pinned v1 migration rehearsal](../.github/workflows/v1-schema-compatibility.yml) remains authoritative for schema compatibility; the PostgreSQL fixture tests are also run in regular CI.

## Production preconditions

Complete v2-isolated DB provisioning and migration management, trusted edge identity header stripping and rotation, performance/EXPLAIN under load, stable snapshot revision handling, and source-backed Program status projection before enterprise rollout. Existing role-scoped access policy is not enlarged by the list endpoint.

## V2.15 catalogue acceptance

The [V2.15 Programs reference](design/references/clearsight-v2.15/programs.html) defines the page header, adoption action, four summary cards, search and result count, six register columns, empty state, and mobile row cards. Its sample values and demo footer apply only to the archived reference.

- The existing Programs navigation opens the catalogue. Home and the Program detail route keep their current entry points. The reference's workspace navigation and display-preferences dialog belong to its shared shell. The app uses its existing shell and theme toggle.
- **Adopt a framework** opens the existing Framework Library so the user can select the source edition or starter template before adopting. **New Program**, the lifecycle filter, and cursor paging retain existing app functionality alongside the reference controls.
- Counts describe the bounded actor-visible catalogue returned by the v1 list query. Drafts count saved adoption records returned for those Programs. Search uses the Program code and name, active framework labels, and any displayed owner name.
- Program codes are generated when opening the New Program form and sent to v1 on creation. The catalogue rows, New Program form, workspace breadcrumb, and activation review omit the Program code. The adoption link into the catalogue searches by Program name.
- Internal and third-party totals require a canonical scope classification. The Scope column shows the available Program type, jurisdiction, and lifecycle in place of target counts. Assessment coverage and satisfied requirements require authoritative per-Program figures. Those cells display **Unavailable**. The catalogue can display the signed-in owner's name where the backend identifies that actor as owner. Names for other owners require an authorized display-name source.

### Checks

- [x] The v1 Program Owner demo loaded eight authorized records. Keyboard search and Open, lifecycle filtering, no matches, clearing filters, and return from an existing Program were exercised. The Framework Library handoff and the New Program dialog's Escape and focus restoration were verified without submitting a new record.
- [x] The previously failing ISO walkthrough Program opened and its Documents register rendered with a framework adoption that did not supply a starter configuration.
- [x] Compared the app and reference at 1440, 768, and 390 px in light and dark. Both use four summary cards across at desktop, two across at tablet and mobile, and register cards on mobile. Neither page overflowed horizontally at the tested widths.
- [x] Frontend type check, production build, and Program catalogue regression passed. Browser sign-in and filtered-empty states were exercised. The existing transport tests cover denial and unavailability.
- [x] Verified the NDPA row and New Program form omit the Program code on the live app. Both fit at 390 px without page-level horizontal overflow.
- [ ] Live retry and forbidden views, multi-page navigation with more than 25 authorized Programs, and submitting a new Program were not exercised in this demo.
