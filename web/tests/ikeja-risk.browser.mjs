import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const baseURL = process.env.CLEARSIGHT_IKEJA_PREVIEW || 'http://127.0.0.1:5212'
const output = process.env.CLEARSIGHT_IKEJA_EVIDENCE
assert.ok(output, 'Set an evidence directory for the isolated Ikeja run.')
const scope = '01a23b39-6922-7455-85b6-26667bbdfcf1'
const data = {
  'Risk name': 'Teller service outage',
  'Risk code': 'IKEJA-TELLER-POWER',
  'Category': 'Operational resilience',
  'Risk statement': 'Loss of utility power can interrupt teller transaction processing at Ikeja Branch.',
  'Cause': 'Utility supply failure during branch opening hours',
  'Event': 'Teller terminals lose power and cannot process transactions',
  'Impact': 'Customers cannot complete over-the-counter transactions until backup power restores service.',
}

const browser = await chromium.launch({ channel: 'chrome' })
await mkdir(output, { recursive: true })
try {
  const session = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } })
  const page = await session.newPage()
  await page.goto('/?screen=risks')
  await page.getByRole('region', { name: 'Session' }).getByRole('combobox').selectOption('owner@demo.clearsight.local')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByLabel('Unit scope', { exact: true }).selectOption(scope)
  const moduleNavigation = page.getByRole('navigation', { name: 'Risk & Losses', exact: true })
  await moduleNavigation.getByRole('link', { name: 'Overview', exact: true }).waitFor()
  assert.deepEqual(await moduleNavigation.locator(':scope > *').allTextContents(), ['Overview', 'RCSA', 'Key indicators', 'Loss events', 'Controls'])
  assert.equal(await moduleNavigation.locator('[aria-current="page"]').textContent(), 'Overview')
  const overviewHeadings = await page.locator('main .risk-workspace h2').allTextContents()
  assert.deepEqual(overviewHeadings, ['Losses in this scope', 'Linked loss events', 'Residual risk distribution', 'Risk register'])
  const lossSummary = page.getByRole('region', { name: 'Losses in this scope' })
  assert.deepEqual(await lossSummary.locator('dt').allTextContents(), ['Gross loss', 'Recovered', 'Net loss', 'Loss events'])
  const addRisk = page.getByRole('button', { name: 'Add risk', exact: true })
  const headingActions = await page.locator('.risk-heading-actions').getByRole('button').allTextContents()
  assert.deepEqual(headingActions, ['Risk insights', 'Record loss', 'Add risk', 'Copilot'])
  await addRisk.press('Enter')
  await page.getByRole('dialog', { name: 'Add risk' }).waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('dialog', { name: 'Add risk' }).count(), 0)
  assert.equal(await addRisk.evaluate(button => document.activeElement === button), true)
  await page.setViewportSize({ width: 1163, height: 678 })
  await page.screenshot({ path: join(output, 'live-overview-1163-light.png'), fullPage: true, timeout: 30000 })
  assert.equal(await page.locator('.risk-matrix-cell').count(), 25)
  await page.setViewportSize({ width: 390, height: 844 })
  const tabs = await moduleNavigation.getByText('Overview', { exact: true }).boundingBox()
  const controls = await moduleNavigation.getByText('Controls', { exact: true }).boundingBox()
  assert.ok(tabs && controls && Math.abs(tabs.y - controls.y) < 1, 'Phone module navigation stays on one row')
  await page.locator('.risk-register-table td[data-label="Residual"]').first().waitFor()
  await page.setViewportSize({ width: 1163, height: 678 })
  const context = await (await session.request.get('/api/v1/context')).json()
  assert.equal(context.actor.id, '00000000-0000-4000-8000-000000000107')
  const riskLink = page.getByRole('link', { name: /Teller service outage/ })
  const savedList = await session.request.get(`/api/v1/risks?organization_scope_id=${scope}&search=IKEJA-TELLER-POWER`)
  assert.ok(savedList.ok(), await savedList.text())
  if (!(await savedList.json()).items?.some(item => item.risk.code === data['Risk code'])) {
    await page.getByRole('button', { name: 'Add risk' }).press('Enter')
    for (const [field, value] of Object.entries(data)) await page.getByLabel(field, { exact: true }).fill(value)
    const saved = page.waitForResponse(response => response.url().endsWith('/api/v1/risks') && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Save risk', exact: true }).click()
    const created = await saved
    assert.equal(created.status(), 201, await created.text())
  } else {
    await riskLink.click()
  }
  await page.getByRole('heading', { name: data['Risk name'] }).waitFor()
  assert.equal(await moduleNavigation.count(), 0)
  assert.equal(await page.getByRole('link', { name: 'Back to risks', exact: true }).count(), 1)
  const riskId = new URL(page.url()).searchParams.get('risk')
  assert.ok(riskId)
  const controlName = 'Backup power for teller terminals'
  const controlLink = page.getByRole('link', { name: new RegExp(controlName) })
  const previous = await (await session.request.get(`/api/v1/risks/${riskId}`)).json()
  if (!previous.control_details?.some(item => item.implementation_name === controlName)) {
    await page.getByRole('button', { name: 'Link control', exact: true }).click()
    await page.getByLabel('Reusable control').selectOption({ label: `${controlName} · Ikeja Teller Service Continuity` })
    const linked = page.waitForResponse(response => response.url().endsWith(`/risks/${riskId}/controls`) && response.request().method() === 'POST')
    await page.getByRole('button', { name: 'Save link', exact: true }).click()
    const registered = await linked
    assert.equal(registered.status(), 201, await registered.text())
  }
  await controlLink.waitFor()
  await page.reload()
  await controlLink.waitFor()
  const exact = await (await session.request.get(`/api/v1/risks/${riskId}`)).json()
  assert.equal(exact.risk.organization_scope_id, scope)
  assert.equal(exact.risk.owner_principal_id, context.actor.id)
  assert.equal(exact.risk.cause, process.env.CLEARSIGHT_IKEJA_EXPECTED_CAUSE || data.Cause)
  assert.equal(exact.risk.event, data.Event)
  assert.equal(exact.risk.impact, data.Impact)
  const control = exact.control_details.find(item => item.implementation_name === controlName)
  assert.ok(control)
  const riskURL = page.url()
  await page.screenshot({ path: join(output, 'risk-1440-light.png'), fullPage: true, timeout: 30000 })
  await controlLink.press('Enter')
  await page.getByRole('heading', { name: controlName }).waitFor()
  assert.equal(await moduleNavigation.count(), 0)
  assert.equal(await page.getByRole('link', { name: 'Back to risks', exact: true }).count(), 0)
  assert.equal(await page.getByRole('link', { name: `Back to ${data['Risk name']}`, exact: true }).count(), 1)
  const controlURL = page.url()
  assert.equal(new URL(controlURL).searchParams.get('control'), control.implementation_id)
  await page.reload()
  await page.getByRole('heading', { name: controlName }).waitFor()

  const overviewWithPeriod = new URL('/?screen=risks', baseURL)
  overviewWithPeriod.searchParams.set('scope', scope)
  overviewWithPeriod.searchParams.set('period', '30')
  await page.goto(overviewWithPeriod.href)
  await riskLink.press('Enter')
  await controlLink.press('Enter')
  await page.getByRole('link', { name: `Back to ${data['Risk name']}`, exact: true }).press('Enter')
  await page.getByRole('link', { name: 'Back to risks', exact: true }).press('Enter')
  assert.equal(page.url(), overviewWithPeriod.href)
  assert.equal(await page.getByLabel('Loss summary period').inputValue(), '30')
  await page.goto(controlURL)

  if (process.env.CLEARSIGHT_IKEJA_CONTROL_REQUIREMENT) {
    const requirements = page.getByRole('region', { name: 'Requirements', exact: true })
    const requirement = requirements.locator('summary').filter({ hasText: process.env.CLEARSIGHT_IKEJA_CONTROL_REQUIREMENT })
    await requirement.press('Enter')
    assert.ok(await requirement.locator('..').getAttribute('open') !== null)
    const supported = page.getByRole('region', { name: 'Supported risks', exact: true })
    await supported.getByRole('link', { name: `Open risk ${data['Risk name']}`, exact: true }).press('Enter')
    assert.equal(page.url(), riskURL)
    await controlLink.press('Enter')
    assert.equal(page.url(), controlURL)
  }

  if (process.env.CLEARSIGHT_IKEJA_CONTROL_FORM) {
    await page.getByRole('link', { name: 'Record a control test', exact: true }).press('Enter')
    await page.getByRole('heading', { name: 'Record a control test', exact: true }).waitFor()
    assert.equal(new URL(page.url()).searchParams.get('scope'), scope)
    assert.equal(new URL(page.url()).searchParams.get('control'), control.implementation_id)
    await page.getByText(process.env.CLEARSIGHT_IKEJA_CONTROL_FORM, { exact: true }).waitFor()
    await page.getByLabel('Upload evidence', { exact: true }).waitFor()
    await page.getByRole('link', { name: 'Back to control', exact: true }).click()
    assert.equal(page.url(), controlURL)
  }

  // The isolated control-test walkthrough supplies its saved request.
  const controlTestRequest = process.env.CLEARSIGHT_IKEJA_CONTROL_TEST
  if (controlTestRequest) {
    const history = page.getByRole('region', { name: 'Test history' })
    const record = history.getByRole('listitem')
      .filter({ has: page.locator(`a[href*="test=${encodeURIComponent(controlTestRequest)}"],a[href*="request=${encodeURIComponent(controlTestRequest)}"]`) })
    await record.getByRole('link').press('Enter')
    const target = new URL(page.url()).searchParams
    assert.equal(target.get('test') || target.get('request'), controlTestRequest)
    if (target.has('test')) {
      assert.equal(target.get('scope'), scope)
      assert.equal(target.get('control'), control.implementation_id)
      await page.getByRole('heading', { name: 'Submitted test record', exact: true }).waitFor()
      await page.getByRole('heading', { name: 'Recorded decision', exact: true }).waitFor()
      assert.equal(await page.getByRole('button', { name: 'Record decision', exact: true }).count(), 0)
    }
    await page.getByRole('link', { name: 'Back to control', exact: true }).click()
    const destination = new URL(page.url()).searchParams
    assert.equal(destination.get('scope'), scope)
    assert.equal(destination.get('risk'), riskId)
    assert.equal(destination.get('control'), control.implementation_id)
    await record.getByText('· Reviewed', { exact: true }).waitFor()
  }

  for (const [width, height] of [[1484, 678], [1440, 900], [1024, 900], [768, 900], [767, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    for (const theme of ['light', 'dark']) {
      const toggle = page.getByRole('button', { name: `Switch to ${theme} appearance` })
      if (await toggle.count()) await toggle.click()
      assert.equal(await page.locator('.app').getAttribute('data-theme'), theme)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      const header = await page.locator('.app-shell > .topbar').boundingBox()
      const logo = await page.locator('.topbar .logo').boundingBox()
      const scopeBar = await page.getByRole('region', { name: 'Organization scope' }).boundingBox()
      assert.ok(header && logo && scopeBar)
      assert.ok(scopeBar.x + scopeBar.width <= header.x + header.width)
      assert.ok(scopeBar.y + scopeBar.height <= header.y + header.height)
      if (width >= 1024) assert.ok(scopeBar.x >= logo.x + logo.width - 1)
      else assert.ok(scopeBar.y >= logo.y + logo.height)
      assert.equal(await page.locator('.topbar .global-search span').isVisible(), width >= 1440)
      assert.equal(await page.getByRole('button', { name: 'Clear all', exact: true }).isVisible(), width >= 768)
      await page.screenshot({ path: join(output, `control-${width}-${theme}.png`), fullPage: true, timeout: 30000 })
    }
  }
  await page.getByRole('link', { name: `Back to ${data['Risk name']}` }).click()
  await page.getByRole('heading', { name: data['Risk name'] }).waitFor()
  assert.equal(page.url(), riskURL)
  await writeFile(join(output, 'ikeja-risk-receipt.json'), JSON.stringify({ actor: context.actor, scope, fields: data, risk: exact.risk, control, riskURL, controlURL }, null, 2))
} finally {
  await browser.close()
}
