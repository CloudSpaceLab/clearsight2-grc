import assert from 'node:assert/strict'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.KRI_STAGING_URL || 'http://127.0.0.1:5265/'
const scope = process.env.KRI_BRANCH_SCOPE
assert.ok(scope, 'Set KRI_BRANCH_SCOPE to the isolated staging branch')
const browser = await chromium.launch({ channel: 'chrome' })

async function signIn(page, label) {
  await page.goto(base)
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor({ state: 'hidden' })
}

try {
  const page = await browser.newPage()
  await signIn(page, 'Chief Risk Officer')
  const overview = new URL(base)
  overview.search = new URLSearchParams({ screen: 'risks', scope })
  await page.goto(overview.href)
  await page.getByRole('link', { name: 'Key indicators', exact: true }).press('Enter')
  await page.getByRole('heading', { name: 'Branch KRI returns', exact: true }).waitFor()
  const branchReturns = page.url()
  assert.equal(new URL(branchReturns).searchParams.get('scope'), scope)
  assert.equal(await page.getByRole('link', { name: 'Branch returns', exact: true }).getAttribute('aria-current'), 'page')
  assert.equal(await page.getByRole('button', { name: 'New reporting cycle', exact: true }).isEnabled(), false)
  await page.getByRole('link', { name: 'Continuous indicators', exact: true }).press('Enter')
  const livePopulation = await (await page.request.get(new URL('/api/v1/risk-indicators?organization_scope_id=' + scope, base).href)).json()
  if (!livePopulation.items.length) await page.getByText('No indicators were returned for this scope.', { exact: true }).waitFor()
  else await page.getByRole('searchbox', { name: 'Search indicator or risk', exact: true }).waitFor()
  const register = new URL(page.url())
  assert.equal(register.searchParams.get('scope'), scope)
  await page.goBack()
  assert.equal(page.url(), branchReturns)
  await page.goBack()
  assert.equal(page.url(), overview.href)

  const restricted = await browser.newPage()
  await signIn(restricted, 'Evidence Respondent')
  const denial = await restricted.request.get(new URL('/api/v1/risk-indicators?organization_scope_id=' + encodeURIComponent(scope), base).href)
  assert.equal(denial.status(), 403)
  await restricted.goto(register.href)
  await restricted.getByText('This organization area is unavailable to your account.', { exact: true }).waitFor()
  assert.equal(await restricted.getByRole('heading', { name: 'Indicator register' }).count(), 0)

  // Intercept only this browser's reads to exercise a populated result without writing staging data.
  const fixture = { check_id: 'check-test', check_code: 'TEST-1', check_name: 'Synthetic transfer observation',
    check_version: 2, state: 'WATCH', reason: 'Synthetic browser fixture', program_id: 'program-test',
    native_measurement: { value: '0', unit: 'count' }, result_id: 'result-test' }
  await page.route('**/api/v1/risk-indicators?**', route => {
    assert.equal(new URL(route.request().url()).searchParams.get('organization_scope_id'), scope)
    return route.fulfill({ json: { items: [{ indicator: fixture, risks: [] }], complete: true } })
  })
  await page.route('**/api/v1/monitoring-results/result-test', route => route.fulfill({ json: {
    id: 'result-test', program_id: 'program-test', monitoring_check_id: 'check-test', monitoring_check_version: 2,
    input_kind: 'SYSTEM_SOURCE', input_reference_id: 'source-test', input_reference_version: 3,
  } }))
  await page.goto(register.href)
  await page.getByRole('searchbox', { name: 'Search indicator or risk' }).fill('TEST-1')
  await page.getByRole('link', { name: 'Investigate Synthetic transfer observation' }).press('Enter')
  assert.equal(new URL(page.url()).searchParams.get('indicator'), 'check-test')
  await page.getByText('0 count', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'View source result' }).press('Enter')
  await page.getByText('source-test', { exact: true }).waitFor()
  await page.getByRole('link', { name: 'Indicators', exact: true }).press('Enter')
  assert.equal(page.url(), register.href)
  console.log('Passed live scoped entry and denied scope, plus a browser-only populated source and return check.')
} finally {
  await browser.close()
}
