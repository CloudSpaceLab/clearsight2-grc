import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const baseURL = process.env.CLEARSIGHT_IKEJA_PREVIEW || 'http://127.0.0.1:5256'
const output = process.env.CLEARSIGHT_IKEJA_EVIDENCE
assert.ok(output, 'Set an evidence directory for the isolated Ikeja browser test.')
await mkdir(output, { recursive: true })

const scope = '01a23b39-6922-7455-85b6-26667bbdfcf1'
const november = { id: '01a23c5e-bd0a-7455-9098-72139f76dfc5', title: 'Staging · November teller outage', gross: 2500000n }
const october = { id: '01a23c5e-bd57-7d3a-9ad0-c9834c18d4ab', title: 'Staging · October teller outage', gross: 4500000n }
const browser = await chromium.launch({ channel: 'chrome' })
const results = []
try {
  const session = await browser.newContext({ baseURL, viewport: { width: 1163, height: 678 }, colorScheme: 'light' })
  const page = await session.newPage()
  await page.goto('/?screen=risks')
  const menu = page.locator('[aria-label^="Account menu for"]')
  await menu.or(page.getByRole('combobox', { name: 'Account', exact: true })).first().waitFor()
  if (await menu.count()) { await menu.click(); await page.getByRole('button', { name: 'Sign out', exact: true }).click() }
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption('cro@demo.clearsight.local')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByLabel('Branch scope', { exact: true }).selectOption({ label: 'Ikeja Branch' })
  await page.getByLabel('Department scope', { exact: true }).selectOption({ label: 'Operations' })
  await page.getByLabel('Unit scope', { exact: true }).selectOption({ label: 'Teller Services' })
  const selector = page.getByLabel('Loss summary period', { exact: true })
  const open = page.getByRole('link', { name: 'View events', exact: true })
  await open.waitFor()
  for (const days of [30, 90, 365]) {
    const snapshotResponse = page.waitForResponse(response => response.url().includes('/api/v1/metrics/losses/period?') &&
      new URL(response.url()).searchParams.get('organization_scope_id') === scope)
    await selector.selectOption(String(days))
    const snapshot = await (await snapshotResponse).json()
    const expected = days === 30 ? [november] : [november, october]
    assert.equal(snapshot.event_count, expected.length)
    const gross = expected.reduce((total, event) => total + event.gross, 0n)
    assert.equal(snapshot.currencies.find(item => item.currency === 'NGN').gross.minor_units, gross.toString())
    assert.equal(snapshot.currencies.find(item => item.currency === 'NGN').net.minor_units, gross.toString())
    await open.waitFor()
    const url = new URL(await open.getAttribute('href'), baseURL)
    assert.equal(url.searchParams.get('scope'), scope)
    assert.equal(url.searchParams.get('period'), String(days))
    assert.equal(url.searchParams.get('event_snapshot'), snapshot.source_id)
    if (days === 30) await page.screenshot({ path: join(output, 'overview-1163-light.png'), fullPage: true, timeout: 30000 })
    const memberResponse = page.waitForResponse(response => response.url().includes('/operational_loss_events/members?') &&
      new URL(response.url()).searchParams.get('source_id') === snapshot.source_id)
    await open.press('Enter')
    const members = await (await memberResponse).json()
    assert.equal(members.count, expected.length)
    assert.deepEqual(members.items.map(item => item.target_id).sort(), expected.map(item => item.id).sort())
    const moduleNav = page.getByRole('navigation', { name: 'Risk & Losses' })
    assert.equal(await moduleNav.locator('[aria-current="page"]').textContent(), 'Loss events')
    const events = page.getByRole('table')
    for (const item of expected) await events.getByText(item.title, { exact: true }).waitFor()
    assert.equal(await events.locator('tbody tr').count(), expected.length)
    assert.equal(await page.getByLabel('Unit scope', { exact: true }).inputValue(), scope)
    await page.getByText('Last ' + days + ' days', { exact: true }).waitFor()
    await page.reload()
    await events.getByText(november.title, { exact: true }).waitFor()
    if (days === 30) {
      for (const [width, height] of [[1163, 678], [768, 900], [390, 844]]) {
        await page.setViewportSize({ width, height })
        for (const theme of ['light', 'dark']) {
          const toggle = page.getByRole('button', { name: 'Switch to ' + theme + ' appearance' })
          if (await toggle.count()) await toggle.click()
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
          await page.screenshot({ path: join(output, 'events-' + width + '-' + theme + '.png'), fullPage: true, timeout: 30000 })
        }
      }
      await page.setViewportSize({ width: 1163, height: 678 })
    }
    results.push({ days, scope, source: snapshot.source_id, start: snapshot.period_start, end: snapshot.period_end, grossMinor: gross.toString(), members: expected.map(item => item.id) })
    if (days === 90) await page.goBack()
    else await page.getByRole('link', { name: 'Back to Overview', exact: true }).press('Enter')
    await open.waitFor()
    assert.equal(await selector.inputValue(), String(days))
    assert.equal(await page.getByLabel('Unit scope', { exact: true }).inputValue(), scope)
    assert.equal(new URL(page.url()).searchParams.get('period'), String(days))
  }
  await writeFile(join(output, 'verification.json'), JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
