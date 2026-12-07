import assert from 'node:assert/strict'

const record = process.env.RCSA_APPROVED_RECORD_URL
assert.ok(record, 'Set RCSA_APPROVED_RECORD_URL to an approved single-risk cycle in isolated staging')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ channel: 'chrome' })

try {
  const page = await browser.newPage()
  await page.goto(record)
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Program Owner' })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByText('Independent challenge completed.', { exact: true }).waitFor()
  const population = page.getByRole('complementary', { name: 'Cycle population' }).getByRole('link').first()
  const riskName = await population.locator('strong').textContent()
  const scope = new URL(record).searchParams.get('scope')

  for (const [width, height] of [[1163, 678], [768, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.getByRole('link', { name: 'View risk register', exact: true }).press('Enter')
    const register = page.locator('#risk-register')
    await register.waitFor()
    const destination = new URL(page.url())
    assert.equal(destination.searchParams.get('scope'), scope)
    assert.equal(destination.searchParams.has('cycle'), false)
    assert.equal(destination.hash, '#risk-register')
    await page.getByRole('row').filter({ has: page.getByText(riskName, { exact: true }) }).waitFor()
    assert.equal(await register.evaluate(heading => {
      const header = document.querySelector('header.topbar').getBoundingClientRect()
      const bounds = heading.getBoundingClientRect()
      return heading === document.activeElement && bounds.top >= header.bottom && bounds.bottom < innerHeight
    }), true)
    await page.goBack()
    assert.equal(page.url(), record)
  }
} finally {
  await browser.close()
}
