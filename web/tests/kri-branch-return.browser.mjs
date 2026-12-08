import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.KRI_STAGING_URL || 'http://127.0.0.1:5276/'
const branch = process.env.KRI_BRANCH_SCOPE
const returnId = process.env.KRI_RETURN_ID
const cycle = process.env.KRI_CYCLE_NAME
const evidence = process.env.KRI_EVIDENCE_FOLDER
const expectedState = process.env.KRI_EXPECTED_STATE || 'NOT_STARTED'
assert.ok(branch && returnId && cycle, 'Set KRI_BRANCH_SCOPE, KRI_RETURN_ID and KRI_CYCLE_NAME')
const browser = await chromium.launch({ channel: 'chrome' })
const checks = []
const register = new URL(base)
register.search = new URLSearchParams({ screen: 'risks', view: 'indicators', scope: branch })
const record = new URL(register)
record.searchParams.set('branch_return', returnId)
const endpoint = new URL('/api/v1/branch-kri/returns', base)
endpoint.search = new URLSearchParams({ organization_scope_id: branch, return_id: returnId })

async function login(label) {
  const page = await browser.newPage({ viewport: { width: 1163, height: 678 } })
  await page.goto(base)
  await page.getByRole('combobox', { name: 'Account', exact: true }).selectOption({ label })
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor({ state: 'hidden' })
  return page
}

try {
  for (const label of ['Program Owner', 'Internal Auditor', 'Chief Risk Officer']) {
    const page = await login(label)
    await page.goto(register.href)
    const link = page.getByRole('link', { name: 'Open return for ' + cycle, exact: true })
    await page.getByRole('searchbox', { name: 'Find a branch, owner or return status', exact: true }).fill(cycle)
    await link.press('Enter')
    assert.equal(new URL(page.url()).searchParams.get('branch_return'), returnId)
    assert.equal(new URL(page.url()).searchParams.get('scope'), branch)
    const recordHeading = page.getByRole('heading', { name: / · Branch KRI$/, level: 1 })
    await recordHeading.waitFor()
    assert.equal(await page.getByRole('navigation', { name: 'Key indicators', exact: true }).count(), 0)
    await page.reload()
    await recordHeading.waitFor()
    await page.getByText('Question revision', { exact: true }).waitFor()
    const saved = await (await page.request.get(endpoint.href)).json()
    assert.equal(saved.items[0].id, returnId)
    assert.equal(saved.items[0].definition_version, 3)
    assert.equal(saved.items[0].state, expectedState)
    if (expectedState === 'ACCEPTED') {
      await page.getByRole('heading', { name: 'Review focus' }).waitFor()
      await page.getByRole('button', { name: 'All details', exact: true }).press('Enter')
      assert.match(await page.getByRole('region', { name: 'Return observations' }).innerText(), /08:10 WAT/)
      await page.getByRole('button', { name: 'Exceptions', exact: true }).press('Enter')
      await page.getByText('Exception assessment is unavailable for this return.').waitFor()
      await page.getByRole('button', { name: 'Attention', exact: true }).press('Enter')
      const sectionNav = page.getByRole('navigation', { name: 'Return sections' })
      await sectionNav.getByRole('button', { name: 'General', exact: true }).press('Enter')
      await page.getByRole('heading', { name: 'General', exact: true }).waitFor()
      await sectionNav.getByRole('button', { name: 'Review & submit', exact: true }).press('Enter')
      const [approval, correctionSubmit, correction, originalSubmit] = saved.items[0].history
      assert.deepEqual(saved.items[0].history.map(event => event.action), ['ACCEPT', 'SUBMIT', 'REQUEST_CORRECTION', 'SUBMIT'])
      assert.equal(approval.actor_name, 'Internal Auditor')
      assert.equal(correctionSubmit.actor_name, 'Program Owner')
      assert.equal(correction.actor_name, 'Internal Auditor')
      assert.equal(originalSubmit.actor_name, 'Program Owner')
      assert.equal(approval.response_id, correctionSubmit.response_id)
      assert.equal(correction.response_id, originalSubmit.response_id)
      assert.notEqual(correctionSubmit.response_id, originalSubmit.response_id)
      const snapshots = page.getByText('View submitted answers', { exact: true })
      await snapshots.first().press('Enter')
      await snapshots.last().press('Enter')
      const history = page.getByRole('region', { name: 'Version and review history' })
      assert.match(await history.innerText(), /08:10 WAT/)
      assert.match(await history.innerText(), /outage log recorded three hours/)
      assert.equal(await page.getByRole('heading', { name: 'Independent review', exact: true }).count(), 0)
      if (evidence && label === 'Internal Auditor') {
        for (const viewport of [{ width: 1163, height: 678 }, { width: 768, height: 900 }, { width: 390, height: 844 }]) {
          await page.setViewportSize(viewport)
          for (const theme of ['light', 'dark']) {
            const toggle = page.getByRole('button', { name: 'Switch to ' + theme + ' appearance' })
            if (await toggle.count()) await toggle.click()
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await page.screenshot({ path: evidence + '/approved-return-' + viewport.width + '-' + theme + '.png', fullPage: true })
          }
        }
      }
    }
    if (evidence && expectedState === 'NOT_STARTED') await page.screenshot({ path: evidence + '/open-return-' + label.toLowerCase().replaceAll(' ', '-') + '.png', fullPage: true })
    await page.getByRole('link', { name: 'All returns', exact: true }).press('Enter')
    assert.equal(new URL(page.url()).searchParams.get('scope'), branch)
    assert.equal(new URL(page.url()).searchParams.get('branch_return'), null)
    checks.push({ actor: label, id: returnId, openedFromRegister: true, reloaded: true, state: saved.items[0].state, revision: 3 })
    await page.close()
  }
  const restricted = await login('Evidence Respondent')
  await restricted.goto(record.href)
  await restricted.getByText('This organization area is unavailable to your account.', { exact: true }).waitFor()
  assert.equal((await restricted.request.get(endpoint.href)).status(), 403)
  checks.push({ actor: 'Evidence Respondent', denied: 403 })
  if (expectedState === 'ACCEPTED') {
    const draft = await login('Program Owner')
    const payload = await (await draft.request.get(endpoint.href)).json()
    assert.ok(payload.items.length)
    // Intercept only the assigned-return responses. The existing approved record is read-only.
    const fixturePrincipal = process.env.KRI_PROGRAM_OWNER_ID || '00000000-0000-4000-8000-000000000107'
    const fixture = 'branch-editor-fixture'
    await draft.route(endpoint.href, route => route.fulfill({ json: { items: [{
      ...payload.items[0], state: 'NOT_STARTED', can_capture: true, history: [],
    }] } }))
    await draft.route(`**/branch-kri/returns/${returnId}/capture`, route => route.fulfill({ json: { request_id: fixture } }))
    await draft.route(`**/evidence/requests/${fixture}`, route => route.fulfill({ json: {
      id: fixture, subject_id: returnId, subject_type: 'BRANCH_KRI_RETURN', recipient: { principal_id: fixturePrincipal },
      form_template_version: 3, version: 1, sections: [{ id: 'utilities', title: 'Premises & utilities' }],
      fields: [{ id: 'outages', label: 'Test outage count', type: 'integer', required: true, section_id: 'utilities' }],
    } }))
    await draft.route(`**/evidence/requests/${fixture}/draft`, route => route.fulfill({ json: { version: 0, answers: {} } }))
    await draft.goto(record.href)
    await draft.getByRole('button', { name: 'Open assigned response' }).click()
    const sectionNav = draft.getByRole('navigation', { name: 'Response sections' })
    await sectionNav.getByRole('button', { name: 'Review & submit' }).press('Enter')
    assert.equal(await draft.getByRole('button', { name: 'Submit for review' }).isEnabled(), false)
    await draft.getByRole('button', { name: 'Test outage count', exact: true }).press('Enter')
    await draft.getByRole('spinbutton', { name: 'Test outage count' }).fill('0')
    await sectionNav.getByRole('button', { name: 'Review & submit' }).press('Enter')
    assert.equal(await draft.getByRole('button', { name: 'Submit for review' }).isEnabled(), true)
    checks.push({ actor: 'Program Owner', draftFixture: true, requiredAnswerGatesSubmission: true, zeroAccepted: true })
  }
  if (evidence) await writeFile(evidence + (expectedState === 'ACCEPTED' ? '/approved-return-browser.json' : '/saved-return-browser.json'), JSON.stringify({ branch, cycle, record: record.href, checks }, null, 2))
  console.log('Passed exact return navigation, reload and denied scope.')
} finally {
  await browser.close()
}
