import { expect, test } from '@playwright/test'
import { addSampleLines, chooseDestination, login, resetMock } from './helpers'
import ExcelJS from 'exceljs'

test.beforeEach(async ({ request }) => resetMock(request))

test('warehouse submits an order, the approver approves it, and the CSV is sent', async ({
  page,
}) => {
  // The background send can take about two minutes in the local stack.
  test.setTimeout(240_000)
  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  await chooseDestination(page)
  await addSampleLines(page)

  // The sample line for LB-TH1 needs whole lots of 68,000. Fix the quantity first.
  await page.locator('#line-qty-1').fill('68000')
  await page.getByRole('button', { name: 'Submit request' }).click()
  await expect(page).toHaveURL(/\/orders$/)
  await expect(page.getByText(/submitted\./)).toBeVisible()
  const row = page.locator('tbody tr', { hasText: '足立倉庫' }).first()
  await expect(row).toContainText('Awaiting approval')

  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await login(page, 'tenso-takahashi')
  await expect(page).toHaveURL(/\/pending$/)
  const pendingRow = page.locator('tbody tr').filter({ hasText: '足立倉庫' }).first()
  await pendingRow.getByRole('checkbox').check()
  await page.getByRole('button', { name: /^Approve \d+ selected$/ }).click()
  await expect(page.getByText(/approved\./)).toBeVisible()

  await page.getByRole('link', { name: 'Send log (CSV)' }).click()
  await expect(page).toHaveURL(/\/sendlog$/)
  // The send runs in the background queue (every two minutes), so reload until it shows.
  await expect(async () => {
    await page.reload()
    await expect(page.locator('tbody tr').first()).toContainText('Sent', { timeout: 5000 })
  }).toPass({ timeout: 180_000, intervals: [15_000] })
})

test('an order with a bad quantity cannot be submitted', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  await chooseDestination(page)
  await addSampleLines(page)
  await page.locator('#line-qty-0').fill('123')
  await expect(page.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  await expect(page.getByText(/Enter a multiple of 500/)).toBeVisible()
})

test('a request cannot be submitted until a destination is chosen', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  await addSampleLines(page)
  await expect(page.getByRole('button', { name: 'Submit request' })).toBeDisabled()
  await expect(page.getByText('Choose a destination before saving or submitting.')).toBeVisible()
  await chooseDestination(page)
  await expect(page.getByRole('button', { name: 'Submit request' })).toBeEnabled()
})

test('the approver can return an order without a reason, but must give one to reject', async ({
  page,
}) => {
  await login(page, 'tenso-takahashi')
  await page.goto('/orders/PO-2611-0031')
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await expect(page.getByText(/Enter the reason for Reject/)).toBeVisible()
  await page.getByRole('button', { name: 'Return', exact: true }).click()
  await expect(page.getByText(/Enter the reason for Return/)).toHaveCount(0)
})

test('billing shows the monthly total for the chosen month', async ({ page }) => {
  await login(page, 'kumon-admin')
  await page.goto('/billing')
  await expect(page.getByRole('heading', { name: /Invoice for November 2026/ })).toBeVisible()
  await expect(page.getByText('Total (one invoice)')).toBeVisible()
})

test('a saved draft can be deleted from the draft form', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/drafts')
  await expect(page.locator('table')).toBeVisible()
  const before = await page.locator('tbody tr').count()

  await page.goto('/orders/new')
  await chooseDestination(page)
  await addSampleLines(page)
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText(/Draft saved/)).toBeVisible()

  // The buttons are disabled while the save finishes; wait until Delete can be clicked.
  const deleteButton = page.getByRole('button', { name: 'Delete draft' })
  await expect(deleteButton).toBeEnabled()
  page.once('dialog', (dialog) => dialog.accept())
  await deleteButton.click()
  await expect(page).toHaveURL(/\/drafts$/)
  await expect(page.getByText(/Draft deleted/)).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(before)
})

test('the warehouse list can be filtered by delivery date range', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders')
  await expect(page.locator('tbody tr')).toHaveCount(2)

  // Only orders due on or after 12/3 stay: PO-2611-0034 is due 12/4, PO-2611-0029 is due 12/2.
  await page.locator('#delivery-from').fill('2026-12-03')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('PO-2611-0034')

  await page.locator('#delivery-from').fill('')
  await page.locator('#delivery-to').fill('2026-12-03')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('PO-2611-0029')
})

test('the calendar can be used from the keyboard', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  const input = page.locator('#due-date')
  const before = await input.inputValue()

  await page.getByRole('button', { name: 'Open calendar' }).click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')

  const expected = new Date(`${before}T00:00:00`)
  expected.setDate(expected.getDate() + 1)
  const pad = (n: number) => String(n).padStart(2, '0')
  const next = `${expected.getFullYear()}-${pad(expected.getMonth() + 1)}-${pad(expected.getDate())}`
  await expect(input).toHaveValue(next)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('an approved order shows its progress and that Kumon has not replied yet', async ({
  page,
}) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders/PO-2611-0027')
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
  const progress = page.locator('ol')
  await expect(progress.getByText('Sent', { exact: true })).toBeVisible()
  await expect(page.getByText('Sent to Kumon.', { exact: true })).toBeVisible()
})

test('the send log shows the full sent date', async ({ page }) => {
  await login(page, 'kumon-admin')
  await page.goto('/sendlog')
  await expect(page.locator('tbody tr', { hasText: 'PO-2611-0027' })).toContainText(
    '2026/11/24 10:05',
  )
})

test('submitting an order records an email to the approver in the mail outbox', async ({
  page,
}) => {
  // Three sign-ins (two with emailed codes) take longer than the default 30 seconds in Firefox.
  test.setTimeout(60_000)
  await login(page, 'kumon-admin')
  await page.goto('/mail')
  await expect(
    page.getByRole('button', { name: /久門紙器工業への送信失敗 PO-2611-0028/ }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  await chooseDestination(page)
  await addSampleLines(page)
  await page.locator('#line-qty-1').fill('68000')
  await page.getByRole('button', { name: 'Submit request' }).click()
  await expect(page).toHaveURL(/\/orders$/)

  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await login(page, 'tenso-takahashi')
  await page.getByRole('link', { name: 'Mail inbox' }).click()
  await page
    .getByRole('button', { name: /新規申請 PO/ })
    .first()
    .click()
  await expect(page.getByText('takahashi@example.jp')).toBeVisible()
})

test('the mailbox updates by itself when a new email arrives', async ({ page, browser }) => {
  // Two sign-ins (one with an emailed code) and a 15-second wait for the refresh: allow more than the default 30 seconds.
  test.setTimeout(60_000)
  await login(page, 'tenso-takahashi')
  await page.goto('/mail')
  await expect(page.getByRole('button', { name: /新規申請 PO/ })).toHaveCount(0)

  // A warehouse user submits an order in a second browser session.
  const other = await browser.newContext()
  const warehouse = await other.newPage()
  await login(warehouse, 'adachi-sato')
  await warehouse.goto('/orders/new')
  await chooseDestination(warehouse)
  await addSampleLines(warehouse)
  await warehouse.locator('#line-qty-1').fill('68000')
  await warehouse.getByRole('button', { name: 'Submit request' }).click()
  await expect(warehouse).toHaveURL(/\/orders$/)

  // The approver's open mailbox shows it without a reload.
  await expect(page.getByRole('button', { name: /新規申請 PO/ }).first()).toBeVisible({
    timeout: 15000,
  })
  await other.close()
})

test('the approver can reduce and then increase a quantity before approving', async ({ page }) => {
  await login(page, 'tenso-takahashi')
  await page.goto('/orders/PO-2611-0031')
  await page.getByLabel('New quantity').first().fill('500')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByText(/Changes saved for PO-2611-0031/)).toBeVisible()
  // Back to the original 1,000 (a whole lot of this item).
  await page.getByLabel('New quantity').first().fill('1000')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByText(/Changes saved for PO-2611-0031/).last()).toBeVisible()
})

test('the requester can cancel a request that is not yet approved', async ({ page }) => {
  await login(page, 'adachi-suzuki')
  await page.goto('/orders/PO-2611-0029')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Cancel request', exact: true }).click()
  await expect(page.getByText(/PO-2611-0029 is cancelled/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel request', exact: true })).toHaveCount(0)
})

test('warehouse filters the catalog, adds items to the cart and submits it', async ({ page }) => {
  await login(page, 'adachi-sato')
  await page.goto('/orders/new')
  await chooseDestination(page)

  await page.locator('#catalog-category').selectOption('ラベル')
  await page.locator('#catalog-search').fill('LB-')

  // Every visible catalog row is a label; add the first one that is not in the cart yet.
  const addButton = page.locator('[id^="catalog-add-"]:not([disabled])').first()
  const code = (await addButton.getAttribute('id'))?.replace('catalog-add-', '') ?? ''
  await addButton.click()
  await expect(page.locator(`#catalog-add-${code}`)).toHaveText('In cart')
  await expect(page.locator(`#catalog-add-${code}`)).toBeDisabled()

  // The cart started empty, so the added item is the only line; its quantity is one lot.
  await expect(page.locator('#line-qty-0')).toHaveValue(/^\d+$/)
  await expect(page.locator('#line-qty-1')).toHaveCount(0)
  await page.getByRole('button', { name: 'Submit request' }).click()
  await expect(page).toHaveURL(/\/orders$/)
  await expect(page.getByText(/submitted\./)).toBeVisible()
})

test('approver filters the reconciliation data by status and saves it as CSV', async ({ page }) => {
  await login(page, 'tenso-takahashi')
  await page.goto('/reconciliation')
  await expect(page.getByRole('heading', { name: 'Reconciliation (order lines)' })).toBeVisible()
  await expect(page.locator('tbody tr').first()).toBeVisible()

  // Keep only approved orders (Awaiting delivery).
  for (const label of ['Awaiting approval', 'Returned', 'Rejected', 'Cancelled']) {
    await page.getByLabel(label, { exact: true }).uncheck()
  }
  await expect(page.locator('tbody tr').first().locator('td').nth(4)).toHaveText(
    'Awaiting delivery',
  )

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save lines as CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('照合_2026-11_2026-11.csv')
})

test('approver saves the reconciliation data as Excel, with the same lines as the screen', async ({
  page,
}) => {
  await login(page, 'tenso-takahashi')
  await page.goto('/reconciliation')
  // The table is hidden while the list loads, so wait for the total row (it is shown last) before counting.
  await expect(page.locator('tbody tr', { hasText: 'Total (before tax)' })).toBeVisible()
  // The table has one row per line plus the total row.
  const screenLines = (await page.locator('tbody tr').count()) - 1

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save lines as Excel' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('照合_2026-11_2026-11.xlsx')

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile((await download.path()) as string)
  const sheet = workbook.getWorksheet('照合')
  expect(sheet?.getCell('A1').value).toBe('発注番号')
  // Header row, the lines, then the total row.
  expect(sheet?.rowCount).toBe(screenLines + 2)
  expect(sheet?.getCell(sheet.rowCount, 1).value).toBe('合計')
})
