import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const baseURL = 'http://127.0.0.1:5212'
const output = process.env.CLEARSIGHT_PHASE1_EVIDENCE
assert.ok(output, 'Set an evidence directory for this isolated Phase 1 run.')
const tenant = '00000000-0000-4000-8000-000000000001'
const entity = '00000000-0000-4000-8000-000000000002'
const maker = '00000000-0000-4000-8000-000000000105'
const checker = '00000000-0000-4000-8000-000000000104'
const respondent = '00000000-0000-4000-8000-000000000108'
const browser = await chromium.launch({ channel: 'chrome' })
const existingReceipt = process.env.CLEARSIGHT_PHASE1_EXISTING_RECEIPT
const records = existingReceipt ? JSON.parse(await readFile(existingReceipt, 'utf8')).records : []
const overviewPath = '/api/v1/access/overview?limit=50'
const revisionsPath = '/api/v1/access/organization-scope-revisions'
await mkdir(output, { recursive: true })

try {
  const session = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
  session.setDefaultTimeout(8000)
  const page = await session.newPage()
  const accounts = await (await session.request.get('/api/v1/demo/accounts')).json()
  const admin = accounts.accounts.find(account => account.username === 'system-admin@demo.clearsight.local')
  assert.ok(admin)
  await page.goto('/?screen=organization')
  await page.getByRole('region', { name: 'Session' }).getByRole('combobox').selectOption(admin.username)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Organization structure' }).waitFor()
  await page.getByRole('button', { name: 'Add area' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Add area')
  await page.screenshot({ path: join(output, 'organization-before.png'), fullPage: true })

  const second = await browser.newContext({ baseURL, extraHTTPHeaders: {
    'X-ClearSight-Demo-Tenant': tenant,
    'X-ClearSight-Demo-Legal-Entity': entity,
    'X-ClearSight-Demo-Principal': checker,
    'X-ClearSight-Demo-Roles': 'SYSTEM_ADMIN',
  } })
  const secondPage = await second.newPage()
  second.setDefaultTimeout(8000)
  const secondContext = await (await second.request.get('/api/v1/context')).json()
  assert.equal(secondContext.actor.id, checker)
  const secondOverview = await (await second.request.get(overviewPath)).json()
  assert.equal(secondOverview.can_configure_organization, true)
  let parent = records.at(-1)?.id ?? ''
  for (const [name, code, kind] of existingReceipt ? [] : [
    ['Ikeja Branch', 'IKEJA', 'BRANCH'],
    ['Operations', 'IKEJA-OPS', 'DEPARTMENT'],
    ['Teller Services', 'IKEJA-TELLER', 'BUSINESS_UNIT'],
  ]) {
    await page.getByRole('button', { name: 'Add area' }).click()
    const add = page.getByRole('dialog')
    await add.getByLabel('Area name').fill(name)
    await add.getByLabel('Area code').fill(code)
    await add.getByLabel('Area type').selectOption(kind)
    await add.getByLabel('Parent area').selectOption(parent)
    const createdResponse = page.waitForResponse(response => response.url().endsWith(revisionsPath) && response.request().method() === 'POST')
    await add.getByRole('button', { name: 'Send for approval' }).click()
    const created = await createdResponse
    assert.equal(created.status(), 201, await created.text())
    const proposal = await created.json()
    assert.equal(proposal.maker_id, maker)
    assert.equal(proposal.proposed_parent_scope_id || '', parent)
    await page.getByText('Awaiting independent review', { exact: true }).waitFor()
    const selfApproval = await session.request.post(`${revisionsPath}/${proposal.id}/approve`, { data: { rationale: 'Phase 1 maker-checker verification' } })
    assert.equal(selfApproval.ok(), false)
    const pendingContext = await (await session.request.get('/api/v1/context')).json()
    assert.ok(!pendingContext.scope_hierarchy.organization_scopes.some(area => area.id === proposal.scope_id))

    await secondPage.goto('/?screen=organization')
    const row = secondPage.locator('.organization-proposal').filter({ hasText: code })
    await row.getByRole('button', { name: 'Approve', exact: true }).click()
    const approve = secondPage.getByRole('dialog')
    const rationale = `Verified ${name} and its parent for the local Phase 1 walkthrough.`
    await approve.getByLabel('Decision reason').fill(rationale)
    if (!parent) await secondPage.screenshot({ path: join(output, 'organization-approval.png'), fullPage: true })
    const approvedResponse = secondPage.waitForResponse(response => response.url().endsWith(`/${proposal.id}/approve`))
    await approve.getByRole('button', { name: 'Approve change' }).click()
    const approved = await approvedResponse
    assert.equal(approved.status(), 204, await approved.text())
    await secondPage.getByText('Area change approved.', { exact: true }).waitFor()

    await page.reload()
    await page.getByRole('button', { name: new RegExp(code + '$') }).waitFor()
    const persisted = await (await session.request.get(overviewPath)).json()
    const area = persisted.organization_scopes.find(item => item.id === proposal.scope_id)
    assert.ok(area)
    assert.equal(area.parent_scope_id || '', parent)
    assert.equal(area.name, name)
    assert.equal(area.version, 1)
    records.push({ name, code, kind, id: area.id, parent, proposal: proposal.id, maker, checker, rationale, revision: area.version, selfApprovalStatus: selfApproval.status() })
    parent = area.id
  }

  const unrelated = accounts.accounts.find(account => account.username === 'evidence@demo.clearsight.local')
  assert.ok(unrelated)
  const restricted = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } })
  const restrictedPage = await restricted.newPage()
  await restrictedPage.goto('/?screen=organization')
  await restrictedPage.getByRole('region', { name: 'Session' }).getByRole('combobox').selectOption(unrelated.username)
  await restrictedPage.getByRole('button', { name: 'Sign in', exact: true }).click()
  await restrictedPage.getByRole('alert').filter({ hasText: 'does not have access' }).waitFor()
  const denied = await restricted.request.get(overviewPath)
  assert.equal(denied.status(), 403)
  const restrictedContext = await (await restricted.request.get('/api/v1/context')).json()
  assert.equal(restrictedContext.actor.id, respondent)
  assert.ok(!restrictedContext.scope_hierarchy.organization_scopes.some(area => area.id === parent && area.filterable))
  const deniedScope = await restricted.request.get(`/api/v1/risks?organization_scope_id=${parent}`)
  assert.equal(deniedScope.status(), 403)
  await restrictedPage.screenshot({ path: join(output, 'organization-denied.png'), fullPage: true })

  await page.getByRole('button', { name: 'Collapse Ikeja Branch' }).click()
  await page.getByRole('button', { name: /IKEJA-TELLER$/ }).waitFor({ state: 'hidden' })
  await page.getByRole('searchbox', { name: 'Find an area' }).fill('Teller Services')
  await page.getByRole('button', { name: /IKEJA-TELLER$/ }).waitFor()
  await page.getByRole('searchbox', { name: 'Find an area' }).clear()
  await page.getByRole('button', { name: 'Expand Ikeja Branch' }).press('Enter')
  await page.getByRole('button', { name: /IKEJA-TELLER$/ }).click()
  const selection = page.getByRole('complementary', { name: 'Current selection' })
  await selection.getByRole('heading', { name: 'Teller Services' }).waitFor()
  assert.equal(await page.getByLabel('Branch scope', { exact: true }).inputValue(), records[0].id)
  assert.equal(await page.getByLabel('Department scope', { exact: true }).inputValue(), records[1].id)
  assert.equal(await page.getByLabel('Unit scope', { exact: true }).inputValue(), records[2].id)
  await page.getByLabel('Department scope', { exact: true }).selectOption('')
  await selection.getByRole('heading', { name: 'Ikeja Branch' }).waitFor()
  await page.getByLabel('Department scope', { exact: true }).selectOption(records[1].id)
  await page.getByLabel('Unit scope', { exact: true }).selectOption(records[2].id)
  await selection.getByRole('heading', { name: 'Teller Services' }).waitFor()
  assert.equal(await selection.getByRole('list', { name: 'Organization path' }).textContent(), 'Ikeja Branch / Operations / Teller Services')
  for (const [width, height] of [[1440, 900], [1163, 678], [768, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} appearance` })
      if (await toggle.count()) await toggle.click()
      assert.equal(await page.locator('.app').getAttribute('data-theme'), theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      const treeBounds = await page.locator('.organization-hierarchy').boundingBox()
      const selectionBounds = await selection.boundingBox()
      assert.ok(treeBounds && selectionBounds)
      if (width > 760) {
        assert.ok(selectionBounds.x >= treeBounds.x + treeBounds.width)
        assert.ok(Math.abs(selectionBounds.y - treeBounds.y) < 2)
      } else {
        assert.ok(selectionBounds.y > treeBounds.y + treeBounds.height)
      }
      await page.screenshot({ path: join(output, `organization-${width}-${theme}.png`), fullPage: true, timeout: 30000 })
    }
  }
  await writeFile(join(output, 'phase1-receipt.json'), JSON.stringify({ baseURL, tenant, entity, records, respondent, overviewDenied: denied.status(), selectedScopeDenied: deniedScope.status() }, null, 2))
} finally {
  await writeFile(join(output, 'organization-records.json'), JSON.stringify(records, null, 2))
  await browser.close()
}
