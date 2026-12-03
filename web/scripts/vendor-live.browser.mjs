import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const app = process.env.VENDOR_APP_URL || 'http://127.0.0.1:5174/'
const source = process.env.VENDOR_REFERENCE || resolve('docs/design/references/clearsight-v2.15/inbox.html')
const artifacts = process.env.VENDOR_SCREENSHOTS
if (artifacts) await mkdir(artifacts, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE })
const save = (page, name) => artifacts && page.screenshot({ path: resolve(artifacts, name + '.png'), fullPage: true })
const heading = (page, name) => page.getByRole('heading', { level: 1, name, exact: true })
const tabs = ['Engagements', 'Onboarding', 'Review checkpoints', 'Suspended & exited', 'Assessments', 'Documents']
const url = (view, id) => {
  const query = new URLSearchParams({ screen: 'vendors' })
  if (view) query.set('vendor_view', view)
  if (id) query.set('vendor', id)
  return new URL('?' + query, app).href
}

try {
  const page = await browser.newPage()
  const ref = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url())
  const account = page.getByRole('combobox', { name: 'Account' })
  await account.selectOption({ label: process.env.VENDOR_DEMO_ACCOUNT || 'Program Owner' })
  const list = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/vendors')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const response = await list
  assert.equal(response.status(), 200)
  const records = (await response.json()).items
  assert.ok(records.length)
  await page.getByRole('heading', { name: 'Service engagements', exact: true }).waitFor()
  const session = page.getByRole('region', { name: 'Session', exact: true })
  const accountMenu = page.getByLabel(/^Account menu for /)
  await accountMenu.waitFor()
  const banner = page.getByRole('banner')
  const sidebar = page.getByRole('complementary', { name: 'Main navigation' })
  const destinations = [['Frameworks', 'frameworks'], ['Programs', 'programs'], ['Forms & assessments', 'assessment'], ['Vendors', 'vendors']]
  for (const mode of ['dark', 'light']) {
    const appearance = banner.getByRole('button', { name: 'Switch to ' + mode + ' appearance' })
    if (await appearance.isVisible()) await appearance.click()
    assert.equal(await page.locator('html').getAttribute('data-theme'), mode)
    for (const [width, height] of [[1163, 678], [768, 900], [390, 844]]) {
      await page.setViewportSize({ width, height })
      const headerSignature = async () => {
        const headerBox = await banner.boundingBox()
        assert.equal(headerBox.width, await page.evaluate(() => document.documentElement.clientWidth))
        assert.equal(headerBox.y, 0)
        assert.equal(await session.isVisible(), false)
        return [headerBox.height, await banner.getByRole('combobox', { name: 'Branch scope', exact: true }).boundingBox()]
      }
      const initialHeader = await headerSignature()
      const menu = banner.getByRole('button', { name: 'Toggle navigation' })
      let initialSidebar
      for (const [index, [name, screen]] of destinations.entries()) {
        if (width < 768) {
          assert.equal(await sidebar.isVisible(), false)
          await menu.press('Enter')
          await sidebar.getByRole('button', { name: 'Work & Approvals', exact: true }).waitFor()
          assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Work & Approvals')
        }
        const currentScreen = destinations.at(index - 1)[0]
        const selected = sidebar.getByRole('button', { name: currentScreen, exact: true })
        assert.equal(await selected.getAttribute('aria-current'), 'page')
        const workspace = sidebar.locator('.shell-organization')
        assert.equal(await workspace.getByText('Demo workspace', { exact: true }).count(), 0)
        assert.equal(await sidebar.getByRole('button', { name: 'Home', exact: true }).count(), 0)
        assert.equal(await sidebar.getByText('Your workspace', { exact: true }).isVisible(), width !== 768)
        await page.mouse.move(width - 8, 8)
        const sidebarSignature = await selected.evaluate(item => {
          const rail = item.closest('aside')
          const railStyle = getComputedStyle(rail)
          const activeStyle = getComputedStyle(item)
          return [rail.getBoundingClientRect().width, railStyle.background, activeStyle.background, activeStyle.fontSize, activeStyle.borderRadius]
        })
        initialSidebar ??= sidebarSignature
        assert.deepEqual(sidebarSignature, initialSidebar)
        if (width < 768) {
          await page.keyboard.press('Escape')
          assert.equal(await menu.getAttribute('aria-expanded'), 'false')
          assert.equal(await menu.evaluate(element => document.activeElement === element), true)
          await menu.press('Enter')
        }
        await sidebar.getByRole('button', { name, exact: true }).click()
        await page.waitForURL(current => current.searchParams.get('screen') === screen)
        const [height, branch] = await headerSignature()
        assert.equal(height, initialHeader[0])
        assert.equal(branch.x, initialHeader[1].x)
        assert.ok(Math.abs(branch.width - initialHeader[1].width) <= 2)
      }
    }
  }
  await page.setViewportSize({ width: 1163, height: 678 })
  await page.getByRole('heading', { name: 'Service engagements', exact: true }).waitFor()
  console.log('Shared sidebar and header checked across all four workspaces at desktop, tablet, and mobile widths in light and dark mode.')
  const recordRows = page.locator('.vendor-table tbody tr')
  assert.equal(await recordRows.count(), records.length)
  assert.deepEqual(await recordRows.locator('th small').allTextContents(), records.map(row => row.relationship.service_name))
  assert.deepEqual(await page.getByRole('tab').allTextContents(), tabs)

  await page.getByRole('tab', { name: 'Engagements' }).press('ArrowRight')
  await heading(page, 'Vendor onboarding').waitFor()
  assert.equal(await page.getByText('Vendor records use your signed-in identity.').count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Onboarding')
  await page.getByRole('tab', { name: 'Onboarding' }).press('End')
  assert.equal(await page.getByRole('tab', { name: 'Documents' }).getAttribute('aria-selected'), 'true')
  await page.getByRole('tab', { name: 'Documents' }).press('Home')
  await heading(page, 'Vendor relationships').waitFor()

  const service = (records.find(row => row.relationship.id === process.env.VENDOR_SERVICE_ID) ?? records[0]).relationship
  const summary = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/vendors/form-summaries')
  await page.getByRole('tab', { name: 'Assessments' }).click()
  assert.equal((await summary).status(), 200)
  const supplierWork = page.waitForResponse(response => {
    const url = new URL(response.url())
    return url.pathname === '/api/v1/vendor-work' && url.searchParams.get('relationship_id') === service.id
  })
  await page.getByRole('combobox', { name: 'Service engagement' }).selectOption(service.id)
  const supplierWorkResponse = await supplierWork
  assert.equal(supplierWorkResponse.status(), 200)
  assert.ok((await supplierWorkResponse.json()).items.every(item => item.relationship_id === service.id))
  await page.getByRole('tab', { name: 'Engagements' }).click()
  await page.getByRole('searchbox', { name: 'Search suppliers or engagements' }).fill(service.service_name)
  const search = page.waitForResponse(response => new URL(response.url()).searchParams.get('search') === service.service_name)
  await page.getByRole('searchbox', { name: 'Search suppliers or engagements' }).press('Enter')
  assert.equal((await search).status(), 200)
  await page.getByRole('link', { name: 'Open ' + service.service_name, exact: true }).waitFor()
  await page.getByRole('link', { name: 'Open ' + service.service_name, exact: true }).press('Enter')
  await heading(page, service.service_name).waitFor()
  await page.getByRole('link', { name: 'Named supplier requests', exact: true }).click()
  await heading(page, 'Supplier response requests').waitFor()
  await page.getByRole('link', { name: 'Back to engagement', exact: true }).click()
  await page.getByRole('link', { name: 'Review service lifecycle', exact: true }).click()
  await heading(page, 'Service review & lifecycle').waitFor()
  await page.getByRole('link', { name: 'Start / resume review' }).click()
  await heading(page, 'Service due diligence').waitFor()
  await page.getByText('Loading vendor records…', { exact: true }).first().waitFor({ state: 'hidden' })
  assert.ok(await page.locator('.vendor-workspace').textContent())

  await page.goto(url('intake'))
  await heading(page, 'Onboard a vendor').waitFor()
  await page.getByLabel('Legal supplier name').fill('Browser test supplier')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.waitForFunction(() => document.activeElement?.textContent === 'Define the service and its internal owner')
  await page.getByLabel('Service name', { exact: true }).fill('Browser test service')
  await page.getByRole('button', { name: 'Save & exit' }).click()
  await heading(page, 'Vendor onboarding').waitFor()
  await page.getByRole('link', { name: 'Resume draft' }).click()
  await page.getByLabel('Service name', { exact: true }).waitFor()
  assert.equal(await page.getByLabel('Service name', { exact: true }).inputValue(), 'Browser test service')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Save proposed engagement', exact: true }).waitFor()
  assert.ok(await page.getByText('Browser test service', { exact: true }).isVisible())

  // Exercise the document-review dialog with a read-only fixture. This sends no review command.
  const currentAssessment = await page.request.get(new URL('/api/v1/vendors/' + encodeURIComponent(service.id) + '/assessments/current', app).href)
  const { assessment } = await currentAssessment.json()
  assert.equal(currentAssessment.status(), 200)
  if (process.env.VENDOR_REQUIRE_REVIEW === '1') {
    const liveReview = await page.request.get(new URL('/api/v1/vendor-assessments/' + encodeURIComponent(assessment.id), app).href)
    assert.equal(liveReview.status(), 200, 'V1 must return the exact requested assessment detail')
    assert.equal((await liveReview.json()).assessment.id, assessment.id)
  }
  const assessmentPattern = '**/api/v1/vendor-assessments/' + encodeURIComponent(assessment.id)
  let mockedDocument = false
  await page.route(assessmentPattern, async route => {
    mockedDocument = true
    await route.fulfill({ json: {
      assessment: { ...assessment, status: 'UNDER_REVIEW' },
      documents: [{ field_id: 'test-field', artifact_id: 'test-file', file_name: 'Browser test document', document_type: 'Test evidence', artifact_status: 'ACCEPTED', status: 'SUBMITTED' }],
    } })
  })
  await page.goto(url('documents', service.id))
  const review = page.getByRole('button', { name: 'Review', exact: true }).first()
  await review.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Review Browser test document' })
  assert.equal(await dialog.isVisible(), true)
  assert.equal(mockedDocument, true)
  await page.keyboard.press('Escape')
  assert.equal(await dialog.isVisible(), false)
  assert.equal(await review.evaluate(button => button === document.activeElement), true)
  await page.unroute(assessmentPattern)

  const deniedPattern = '**/api/v1/vendors/' + encodeURIComponent(service.id)
  await page.route(deniedPattern, route => route.fulfill({ status: 403, json: { message: 'The relationship is unavailable in your scope.' } }))
  await page.goto(url('engagement', service.id))
  await page.getByRole('alert').getByText('The relationship is unavailable in your scope.').waitFor()
  assert.equal(await heading(page, service.service_name).count(), 0)
  await page.unroute(deniedPattern)
  if (process.env.VENDOR_ISOLATED_WRITES === '1') {
    const demo = await page.request.get(new URL('/api/v1/context', app).href)
    assert.equal((await demo.json()).demo_mode, true)
    const serviceName = 'Vendor browser verification ' + Date.now()
    await page.goto(url('intake'))
    await page.getByLabel('Legal supplier name').fill(serviceName)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByLabel('Service name', { exact: true }).fill(serviceName)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    const saved = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/vendors' && r.request().method() === 'POST')
    await page.getByRole('button', { name: 'Save proposed engagement' }).click()
    const receipt = await saved
    assert.equal(receipt.status(), 201)
    await heading(page, serviceName).waitFor()
    const createdId = new URL(page.url()).searchParams.get('vendor')
    const created = await page.request.get(new URL('/api/v1/vendors/' + encodeURIComponent(createdId), app).href)
    assert.equal((await created.json()).relationship.status, 'PROPOSED')
    console.log('Real V1 intake creation and proposed status verified in the isolated demo.')

    await page.goto(url('requests', service.id))
    const cancelRequest = async row => {
      const purpose = await row.locator('th strong').textContent()
      await row.getByRole('button', { name: 'Open request' }).click()
      await page.locator('summary').filter({ hasText: /^Cancel request$/ }).click()
      await page.getByLabel('Reason', { exact: true }).fill('Verification completed for this test request.')
      const cancelled = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/cancel') && r.request().method() === 'POST')
      await page.getByRole('button', { name: 'Cancel request', exact: true }).click()
      const cancellation = await cancelled
      assert.equal(cancellation.status(), 200, await cancellation.text())
      await page.getByRole('row').filter({ has: page.getByText(purpose, { exact: true }) }).getByText('Cancelled', { exact: true }).waitFor()
    }
    await page.getByRole('button', { name: 'Prepare request' }).waitFor()
    const workRow = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'Open request' }) })
    await workRow.first().or(page.getByText('No linked supplier work was returned for this service.')).waitFor()
    const priorTest = workRow.filter({ hasText: /Vendor browser verification \d+/ }).filter({ has: page.getByText('Preparing', { exact: true }) }).first()
    if (await priorTest.isVisible()) {
      await cancelRequest(priorTest)
      await page.goto(url('requests', service.id))
    }
    await page.getByRole('button', { name: 'Prepare request' }).click()
    const requestForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save request' }) })
    await requestForm.getByRole('group', { name: 'Work and questionnaire' }).waitFor()
    await requestForm.getByRole('group', { name: 'Supplier and deadline' }).waitFor()
    await requestForm.getByRole('button', { name: 'Cancel', exact: true }).press('Enter')
    await requestForm.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'Prepare request' }).press('Enter')
    const link = page.getByLabel('Linked work')
    await link.selectOption({ index: 1 })
    await page.getByRole('combobox', { name: 'Form', exact: true }).selectOption({ index: 1 })
    await page.getByLabel('Supplier email', { exact: true }).fill('supplier@example.invalid')
    await page.getByLabel('Response deadline').fill(new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10))
    await page.getByLabel('Request purpose').fill(serviceName)
    await page.getByLabel('Instructions').fill('Verify the request preparation and cancellation workflow in the isolated demo.')
    const prepared = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/work/prepare') && r.request().method() === 'POST')
    await page.getByRole('button', { name: 'Save request' }).click()
    const preparation = await prepared
    assert.equal(preparation.status(), 202, await preparation.text())
    await cancelRequest(page.getByRole('row').filter({ hasText: serviceName }))
    console.log('Real V1 supplier work preparation and cancellation verified without dispatch.')
  }
  assert.deepEqual(errors, [])
  if (process.env.VENDOR_CHECK_STATES_ONLY === '1') {
    console.log('Live vendor routing, keyboard intake, denied record and document dialog checks passed.')
  } else {

  const sourceURL = pathToFileURL(source).href
  await ref.goto(sourceURL + '#/vendors?tab=onboarding')
  await ref.getByRole('combobox', { name: 'Working identity' }).selectOption({ label: 'Sarah Adams' })
  await ref.goto(sourceURL + '#/vendors')
  await heading(ref, 'Vendor relationships').waitFor()
  const sourceEngagement = await ref.locator('a[href^="#/vendor?id="]').first().getAttribute('href')
  const views = [
    ['register', url(), 'Vendor relationships', '#/vendors'],
    ['onboarding', url('onboarding'), 'Vendor onboarding', '#/vendors?tab=onboarding'],
    ['engagement', url('engagement', service.id), service.service_name, sourceEngagement],
    ['dossier', url('dossier', service.id), service.service_name, null],
    ['intake', url('intake'), 'Onboard a vendor', '#/vendors'],
    ['assessment', url('assessment', service.id), 'Service due diligence', null],
    ['requests', url('requests', service.id), 'Supplier response requests', sourceEngagement.replace('/vendor?', '/vendor-requests?')],
    ['documents', url('documents', service.id), 'Vendor documents', null],
    ['lifecycle', url('review', service.id), 'Service review & lifecycle', sourceEngagement.replace('/vendor?', '/vendor-review?')],
  ]
  const anatomy = [['.topbar', '.topbar'], ['.vendor-banner', '.vo-entry'], ['.vendor-heading', '.page-head'],
    ['.vendor-portfolio-metrics', '.metrics'], ['.vendor-tabs', '.tabs'], ['.vendor-toolbar', '.toolbar']]
  for (const mode of ['light', 'dark']) {
    await page.evaluate(theme => localStorage.setItem('clearsight-theme', theme), mode)
    for (const width of [390, 768, 1024, 1163, 1280, 1440]) {
      const height = width === 1163 ? 678 : 1000
      await page.setViewportSize({ width, height })
      await ref.setViewportSize({ width, height })
      for (const [name, target, title, hash] of views) {
        await page.goto(target)
        await heading(page, title).waitFor()
        await page.getByText('Loading vendor records…', { exact: true }).first().waitFor({ state: 'hidden' })
        assert.equal(await page.locator('html').getAttribute('data-theme'), mode)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflow at ' + width)
        if (name === 'register') {
          await page.locator('.vendor-table tbody tr').first().waitFor()
          const metrics = page.locator('.vendor-portfolio-metrics > article')
          assert.equal(await metrics.count(), 4)
          assert.equal((await metrics.nth(width < 1024 ? 1 : 3).boundingBox()).y, (await metrics.first().boundingBox()).y)
          if (width === 390) {
            const menu = page.getByRole('button', { name: 'Toggle navigation' })
            await menu.press('Enter')
            assert.equal(await menu.getAttribute('aria-expanded'), 'true')
            await page.keyboard.press('Escape')
            assert.equal(await menu.getAttribute('aria-expanded'), 'false')
            assert.equal(await menu.evaluate(button => document.activeElement === button), true)
          }
        }
        await save(page, 'app-' + name + '-' + mode + '-' + width)
        if (hash && (artifacts || name === 'register')) {
          await ref.goto(sourceURL + hash)
          if (await ref.locator('html').getAttribute('data-theme') !== mode) {
            await ref.getByRole('button', { name: 'Display preferences' }).click()
            await ref.locator('#pd213-' + mode).check()
            await ref.getByRole('button', { name: 'Apply preferences' }).click()
          }
          assert.equal(await ref.locator('html').getAttribute('data-theme'), mode)
          if (name === 'intake') await ref.getByRole('button', { name: 'Onboard a vendor' }).click()
          assert.equal(await ref.getByRole('heading', { name: 'Access is unavailable for this location' }).count(), 0)
          if (name === 'register') for (const [actual, reference] of anatomy) {
            const [a, r] = await Promise.all([page.locator(actual).first().boundingBox(), ref.locator(reference).first().boundingBox()])
            for (const key of ['x', 'y', 'width', 'height']) {
              assert.ok(Math.abs(a[key] - r[key]) <= 12, `${actual} ${key} at ${width}px ${mode}: app ${a[key]}, reference ${r[key]}`)
            }
          }
          await save(ref, 'reference-' + name + '-' + mode + '-' + width)
        }
      }
    }
  }
  assert.deepEqual(errors, [])
  console.log('Live register geometry, keyboard navigation, intake, and 108 vendor view and viewport checks passed.')
  }
  await page.goto(url())
  await accountMenu.click()
  await session.getByRole('button', { name: 'Sign out', exact: true }).click()
  await session.getByRole('button', { name: 'Sign in', exact: true }).waitFor()
  await page.getByText('Sign in to view vendor relationships for your legal entity.', { exact: true }).waitFor()
  console.log('The shared account menu signs out from Vendors and restores the sign-in form.')
} finally {
  await browser.close()
}
