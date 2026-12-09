# Repository responsibilities

The frontend application and frontend tests belong in `C:\Projects\clearsight2-grc` (v2). Backend services, backend tests, API contracts, database migrations and backend configuration belong in `C:\Projects\clearsight-grc` (v1). Implement backend changes in v1; do not leave backend implementation or tests in a v2 copy. Connect the v2 frontend to the existing v1 backend contracts. Preserve each repository's existing changes and follow its own `AGENTS.md` instructions.

# UI work

For prototype requests, first use the relevant HTML/CSS/JS templates in the approved design version described below. Create a separate prototype derived from those templates and preserve archived originals. Prototype work does not authorize implementation in the app; keep app implementation as a separate step requested by the user.

Use the archived `docs/design/references/clearsight-v2.15/` package as the current UI and interaction reference. Start with its `README.md`, `MANIFEST.json`, and `docs/route-manifest.json`, then inspect the relevant HTML, styles, scripts, and design notes. Trace the final route and later JavaScript overrides before implementing an interaction. The October references under `docs/design/references/clearsight-2026-10/source/` remain historical guidance for surfaces without a V2.15 equivalent. Preserve all archived originals.

Reuse the current app shell, routes, React components and shared semantic theme tokens. Reference HTML is design guidance, not production code to transplant. Preserve the existing Home navigation as requested by the user; record navigation differences from the reference explicitly.

Before adding or changing navigation, check the approved prototype's final rendered module landing page and each affected record view. Match labels, order, icons, active states, and the placement of module versus record navigation. Keep return destinations tied to the originating record and scope. Document any backend limitation and preserve the prototype label and placement for unavailable destinations. Add a focused browser assertion for each changed navigation contract.

Include relevant tests and a live demo with UI changes. Check light/dark, keyboard navigation and responsive composition. State unavailable backend functionality honestly and never ship illustrative reference figures as customer data.

For prototype PNG screenshots, capture the full page by default, not only the visible viewport, unless the user explicitly requests a crop or viewport screenshot.

Always test and provide a live demo of changes. Report what was verified and any functionality that could not be exercised.

## Implementing a prototype in the main app

When the user asks to implement a prototype in the app, treat the named prototype as the visual source of truth. Inspect its HTML, CSS, JavaScript, screenshots and design notes first, and inventory every screen, section, card, control, dialog, label, state, interaction and responsive layout. Preserve the existing page and navigation except for the entry point the user requests.

Trace the final browser-rendered route, including shared styles, route-specific selectors, the stylesheet cascade, theme rules, media queries, and JavaScript overrides. Record the reference values that affect the screen before editing. Include element placement and alignment, grid columns and gaps, padding, typography sizes and weights, line heights, foreground and surface colors, borders, and state styling. Verify the module landing page, each tab, and linked record views as separate screens, even when they share a shell.

Match those visual details using the existing app framework, shell, shared components and semantic tokens. Map reference colors to the app's light and dark tokens and verify the resulting computed colors. Prefer scoped styling for a screen-specific difference. If a shared component needs to change, check its other affected uses. Preserve the archived originals and implement the reference with app components.

Connect real backend behavior where available. If a prototype interaction cannot safely work the same way, preserve its intended appearance where possible, explain the exact difference and never invent data or imply an unavailable operation works.

For visual acceptance in every module, compare the final rendered prototype and live app side by side in equivalent states at the same desktop, tablet and mobile viewport sizes in light and dark. Verify layout, colors, and typography with screenshots and targeted computed-style checks where measurements matter. Check dialogs and states, test keyboard navigation and relevant workflows, and fix identified differences. Record the exact views, viewport sizes, themes, and evidence in the module's acceptance checklist, then demonstrate the live result. Keep visual acceptance open for any unresolved mismatch or unavailable comparison and report it explicitly.

## Current checkout and design context

Work directly in the main project directories above. At the start of a task, verify the working directory, branch, HEAD, and existing staged and unstaged changes in each affected repository. If the chat is attached to a separate checkout, explicitly target the main directories for code changes. Changing the working directory does not itself move the chat attachment or its change indicator.

The existing frontend development branch is `0y3/Me/clearsight-v2-15`. The existing backend development branch is `0y3/Me/frameworks-forms-backend`. Preserve the current branches unless the user requests a change. On 30 November 2026, their locally verified heads were `cfc7057` and `4fad7a29` respectively. These hashes are a dated checkpoint. Inspect current Git state before subsequent work.

Use V2.15 for Frameworks, Programs, Forms & assessments, Vendors, and the shared shell where it supplies the corresponding screen. Preserve the user's Home navigation and reuse the shared application shell. Record any navigation differences explicitly. Read the complete interaction chain, including assignment filters, named recipients, pinned revisions, saved response history, and cross-module return links.

Keep acceptance evidence in the existing module checklist. The current V2.15 workbook is `.local/outputs/v215-acceptance-2026-11-27/ClearSight V2.15 Acceptance Checklist - Current.xlsx`; inspect its current contents and any pending alternate copy before updating results. Vendor acceptance is recorded in `docs/VENDOR-V215-ACCEPTANCE.md`. Retain dated evidence when expanded criteria require a retest. Mark a full function as passed only after its required handoffs and saved outcomes have been verified.

## Runtime verification and walkthroughs

Keep working through the requested phases until their completion criteria are verified or a specific blocker prevents further authorized progress. Continue independent local implementation, tests, browser verification, and evidence while a PR or release decision is pending. Ask for approval before pushing, opening or updating a PR, merging, or deploying when the user has reserved those actions. Report the action awaiting approval and any remaining local blocker explicitly.

Verify the frontend's actual backend target and the backend revision running behind it before a demo. The latest related chats used port 5174 as the usual app and port 5200 as an isolated verification preview. Inspect the current runtime rather than assuming those ports or an older 5193 session are current. A pushed fix and a successful isolated preview do not prove that the usual app runs that backend.

For a fresh walkthrough, inspect current commits, uncommitted changes, acceptance evidence, and the app. Use earlier walkthroughs as historical evidence. Demonstrate the current normal entry points and record the account, exact inputs, pinned form revision, assignment or response identity, action, and saved result. Keep external recipient completion, coordinator receipt/submission, and independent review attributable to their respective actors.

Save new demo packages under the main frontend checkout's `.local/demo-packages/` in a dated folder. Capture full-page images by default and verify the illustrated HTML and its relative image links after packaging. Distinguish implementation, automated checks, browser verification, content approval, and production deployment in the handoff.
