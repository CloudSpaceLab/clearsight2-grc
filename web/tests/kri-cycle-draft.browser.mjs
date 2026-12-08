import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.KRI_STAGING_URL || 'http://127.0.0.1:5277'
const scope = process.env.KRI_BRANCH_SCOPE
const out = process.env.KRI_EVIDENCE_FOLDER
assert.ok(scope && out)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1163, height: 678 } })
  const register = `${base}/?screen=risks&view=indicators&scope=${scope}`
  await page.goto(register)
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label: 'Program Owner' })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const mutations = []
  page.on('request', request => { if (request.method() === 'POST' && request.url().endsWith('/branch-kri/cycles')) mutations.push(request.url()) })
  await page.getByRole('link', { name: 'New reporting cycle', exact: true }).press('Enter')
  assert.equal(await page.getByLabel('Cycle name', { exact: true }).inputValue(), 'Branch operational return')
  assert.match(await page.getByLabel('Reporting month', { exact: true }).inputValue(), /^\d{4}-\d{2}$/)
  await page.getByLabel('Cycle name', { exact: true }).fill('Synthetic draft recovery and cancellation')
  await page.getByLabel('Reporting month', { exact: true }).fill('2026-04')
  await page.getByLabel('Submission due date', { exact: true }).fill('2026-12-14')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  assert.equal(await page.getByRole('combobox', { name: 'Return owner', exact: true }).inputValue(), '00000000-0000-4000-8000-000000000107')
  assert.equal(await page.getByRole('combobox', { name: 'Independent reviewer', exact: true }).inputValue(), '')
  await page.getByRole('combobox', { name: 'Independent reviewer', exact: true }).selectOption({ label: 'Internal Auditor' })
  assert.equal(await page.getByRole('checkbox', { name: 'Ikeja Branch', exact: true }).isChecked(), false)
  await page.getByRole('checkbox', { name: 'Ikeja Branch', exact: true }).check()
  await page.getByLabel('Region', { exact: true }).fill('Synthetic Lagos')
  await page.getByLabel('Directorate', { exact: true }).fill('Synthetic South West')
  await page.getByRole('link', { name: 'Save & exit', exact: true }).press('Enter')
  await page.getByRole('link', { name: 'New reporting cycle', exact: true }).press('Enter')
  assert.equal(await page.getByLabel('Region', { exact: true }).inputValue(), 'Synthetic Lagos')
  assert.equal(await page.getByLabel('Directorate', { exact: true }).inputValue(), 'Synthetic South West')
  assert.equal(await page.getByRole('checkbox', { name: 'Ikeja Branch', exact: true }).isChecked(), true)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  assert.match(await page.locator('.branch-cycle-fields').innerText(), /Synthetic South West \/ Synthetic Lagos/)
  await page.screenshot({ path: out + '/wizard-recovered-review.png', fullPage: true })
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('link', { name: 'Discard cycle', exact: true }).press('Enter')
  await page.getByRole('link', { name: 'New reporting cycle', exact: true }).press('Enter')
  assert.equal(await page.getByLabel('Cycle name', { exact: true }).inputValue(), 'Branch operational return')
  assert.equal(mutations.length, 0)
  await page.getByRole('link', { name: 'Discard cycle', exact: true }).press('Enter')
  await writeFile(out + '/wizard-draft-verification.json', JSON.stringify({ actor: 'Program Owner', reviewer: 'Internal Auditor', scope,
    defaults: true, branchSelectionExplicit: true, regionDirectorateRecovery: true, saveExitRecovery: true, discardClearsDraft: true, savedCycleMutations: mutations.length }, null, 2))
  console.log('Passed wizard defaults, explicit branch choice, metadata recovery, review, discard and no saved cycle mutation.')
} finally { await browser.close() }
