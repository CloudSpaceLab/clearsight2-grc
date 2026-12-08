import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.KRI_STAGING_URL || 'http://127.0.0.1:5277'
const scope = process.env.KRI_BRANCH_SCOPE
const check = process.env.KRI_CHECK_ID
const sourceRequest = process.env.KRI_SOURCE_REQUEST
const out = process.env.KRI_EVIDENCE_FOLDER
assert.ok(scope && check && sourceRequest && out)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1163, height: 678 } })
  await page.goto(base)
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Chief Risk Officer' })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const register = `${base}/?screen=risks&view=indicators&scope=${scope}&kri=continuous`
  await page.goto(register)
  const link = page.getByRole('link', { name: 'Investigate Synthetic Ikeja native downtime', exact: true })
  await link.waitFor()
  assert.match(await link.locator('xpath=ancestor::tr').innerText(), /3 hours/)
  assert.match(await link.locator('xpath=ancestor::tr').innerText(), /Breached/)
  await page.getByRole('searchbox', { name: 'Search indicator or risk', exact: true }).fill('native downtime')
  assert.equal(await page.locator('.continuous-table tbody tr').count(), 1)
  for (const theme of ['light', 'dark']) {
    const toggle = page.getByRole('button', { name: 'Switch to ' + theme + ' appearance' })
    if (await toggle.count()) await toggle.click()
    for (const [width, height] of [[1163, 678], [768, 900], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.keyboard.press('Control+Home')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      assert.equal(await page.locator('.continuous-table tr').first().evaluate(element => getComputedStyle(element).display), 'table-row')
      await page.screenshot({ path: `${out}/native-register-${theme}-${width}.png`, fullPage: true })
    }
  }
  await page.setViewportSize({ width: 1163, height: 678 })
  await link.press('Enter')
  assert.equal(new URL(page.url()).searchParams.get('indicator'), check)
  await page.getByRole('img', { name: 'Dated indicator values' }).waitFor()
  await page.getByRole('button', { name: 'View source result', exact: true }).press('Enter')
  await page.getByRole('link', { name: 'Open source assessment', exact: true }).waitFor()
  const investigation = page.url()
  const result = (await (await page.request.get(`${base}/api/v1/monitoring-checks/${check}/results?version=3`)).json()).items[0]
  assert.equal(result.monitoring_check_id, check)
  assert.equal(result.monitoring_check_version, 3)
  assert.equal(result.evaluation.measurement.value, '3')
  assert.equal(result.evaluation.measurement.condition, 'BREACHED')
  assert.equal(result.evaluation.score, undefined)
  assert.equal(result.submission_provenance.request_id, sourceRequest)
  for (const theme of ['light', 'dark']) {
    const toggle = page.getByRole('button', { name: 'Switch to ' + theme + ' appearance' })
    if (await toggle.count()) await toggle.click()
    for (const [width, height] of [[1163, 678], [768, 900], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.keyboard.press('Control+Home')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      await page.screenshot({ path: `${out}/native-investigation-${theme}-${width}.png`, fullPage: true })
    }
  }
  await page.setViewportSize({ width: 1163, height: 678 })
  await page.getByRole('link', { name: 'Open source assessment', exact: true }).press('Enter')
  await page.getByText('Synthetic Ikeja utility downtime source · November native measurement retest', { exact: true }).first().waitFor()
  assert.equal(new URL(page.url()).searchParams.get('request'), sourceRequest)
  await page.screenshot({ path: `${out}/native-exact-assessment.png`, fullPage: true })
  const sourceAnswersVisible = await page.getByText('Utility downtime in hours', { exact: true }).count() > 0
  const exactSource = page.url()
  await page.locator('[aria-label^="Account menu for"]').click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Evidence Respondent' })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Utility downtime in hours', exact: true }).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('request'), sourceRequest)
  await page.getByRole('tab', { name: 'Response history', exact: true }).click()
  assert.equal(page.url(), exactSource)
  await page.getByText('Response revision 1', { exact: true }).click()
  await page.getByRole('heading', { name: 'Utility downtime in hours', exact: true }).waitFor()
  await page.screenshot({ path: `${out}/native-authorized-source-history.png`, fullPage: true })
  await page.getByRole('tab', { name: 'Questions & responses', exact: true }).press('Enter')
  await page.getByRole('heading', { name: 'Utility downtime in hours', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Response history', exact: true }).press('Enter')
  assert.equal(page.url(), exactSource)
  await page.getByRole('button', { name: /Synthetic Ikeja utility downtime source · December staging/ }).click()
  assert.equal(new URL(page.url()).searchParams.get('indicator_return'), new URL(exactSource).searchParams.get('indicator_return'))
  await page.goto(exactSource)
  await page.locator('[aria-label^="Account menu for"]').click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Chief Risk Officer' })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.locator('[aria-label="Account menu for Chief Risk Officer"]').waitFor()
  await page.getByRole('link', { name: 'Back to indicator', exact: true }).press('Enter')
  assert.equal(page.url(), investigation)
  await page.getByRole('link', { name: 'Open linked risk: Teller service outage', exact: true }).press('Enter')
  assert.equal(new URL(page.url()).searchParams.get('risk'), '01a23c3a-0bd0-7e7c-a9f6-ab271043c0be')
  assert.equal(new URL(page.url()).searchParams.get('scope'), scope)
  await page.getByText('Teller service outage', { exact: true }).first().waitFor()
  await page.goBack()
  assert.equal(page.url(), investigation)
  await page.getByRole('link', { name: 'Indicators', exact: true }).press('Enter')
  assert.equal(page.url(), register)
  await writeFile(`${out}/native-browser-verification.json`, JSON.stringify({ actor: 'Chief Risk Officer', sourceActor: 'Evidence Respondent', check, sourceRequest, scope,
    result, keyboardNavigation: true, responsiveThemeChecks: 12, exactAssessmentAndReturn: true, sourceAnswersVisible, assignedRespondentSourceRead: true, sourceHistoryPreservesRequestAndReturn: true,
    sourceReadLimitation: sourceAnswersVisible ? undefined : 'V1 opens the exact source assessment but restricts submitted answers to its assigned respondent and reviewer. CRO can read the saved native result.', syntheticPolicyOnly: true }, null, 2))
  console.log('Passed real saved native value, condition, dated history and exact assessment/return navigation; twelve responsive/theme captures. Source answer visibility: ' + sourceAnswersVisible)
} finally { await browser.close() }
