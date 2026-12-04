// @vitest-environment node
// Runs the Supabase layer against a local Supabase stack (BE-12.1). Skipped unless these are set:
//   SUPABASE_TEST_URL, SUPABASE_TEST_PUBLISHABLE_KEY, SUPABASE_TEST_SECRET_KEY
// The local stack must be running, with the Edge Functions served (npx supabase functions serve).
// Approvers and administrators normally get an emailed code; here their session is made directly
// with the service key, the same way login-verify makes it after a correct code.
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import * as sb from './index'
import { db } from './client'

// Read from the environment without Node's type definitions (the app's TypeScript settings omit them).
const env =
  (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process
    ?.env ?? {}
const url = env.SUPABASE_TEST_URL ?? ''
const publishable = env.SUPABASE_TEST_PUBLISHABLE_KEY ?? ''
const secret = env.SUPABASE_TEST_SECRET_KEY ?? ''
const enabled = url !== '' && publishable !== '' && secret !== ''

if (enabled) {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', publishable)
}

async function signInDirectly(loginId: string): Promise<void> {
  const admin = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: `${loginId}@tenso.invalid`,
  })
  if (linkError || !link.properties) throw linkError ?? new Error('no link')
  const anon = createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: verified, error: otpError } = await anon.auth.verifyOtp({
    token_hash: link.properties.hashed_token,
    type: 'magiclink',
  })
  if (otpError || !verified.session) throw otpError ?? new Error('no session')
  const { error } = await db().auth.setSession({
    access_token: verified.session.access_token,
    refresh_token: verified.session.refresh_token,
  })
  if (error) throw error
}

// The approve and return checks change orders, so run them on a freshly reset database:
//   npx supabase db reset   (in backend/), then the tests.
describe.skipIf(!enabled)('Supabase layer against the local stack', () => {
  it('warehouse: signs in, reads orders, and creates and deletes a draft', async () => {
    const result = await sb.login('adachi-sato', 'password')
    expect(result.status).toBe('signed-in')
    expect(result.user).toMatchObject({ id: 'adachi-sato', role: 'warehouse', warehouseId: 'W01' })

    const mine = await sb.listOrders('mine')
    for (const order of mine) {
      expect(['進行中', '差し戻し']).toContain(order.status)
      expect(Array.isArray(order.lines)).toBe(true)
    }

    const detail = await sb.getOrder('PO-2611-0029')
    expect(detail).toMatchObject({
      status: '差し戻し',
      ownerId: 'adachi-suzuki',
      warehouseId: 'W01',
    })
    expect(detail.lines).toHaveLength(2)
    expect(detail.history.length).toBeGreaterThan(0)

    const draft = await sb.createOrder({
      due: '2026-12-20',
      note: 'integration test',
      lines: [{ code: 'DB-060', qty: 500 }],
      draft: true,
    })
    expect(draft).toMatchObject({ status: '下書き', ownerId: 'adachi-sato', warehouseId: 'W01' })
    await sb.deleteDraft(draft.no)
    await expect(sb.getOrder(draft.no)).rejects.toMatchObject({ code: 'order.not_found' })

    expect(Array.isArray(await sb.listMailOutbox())).toBe(true)

    await sb.logout()
    await expect(sb.fetchCurrentUser()).rejects.toMatchObject({ status: 401 })
  })

  it('approver: lists the inbox, masters, billing and reconciliation, and approves an order', async () => {
    await signInDirectly('tenso-takahashi')
    const user = await sb.fetchCurrentUser()
    expect(user).toMatchObject({ id: 'tenso-takahashi', role: 'approver', warehouseId: null })

    const pending = await sb.listOrders('pending')
    for (const order of pending) expect(order.status).toBe('進行中')

    const items = await sb.listItems(true)
    expect(items.length).toBeGreaterThan(0)
    expect(['段ボール', 'ラベル', '袋類', 'その他']).toContain(items[0].category)

    const warehouses = await sb.listWarehouses(true)
    expect(warehouses.find((w) => w.id === 'W01')).toBeDefined()

    const billing = await sb.getBilling('2026-11')
    expect(billing.month).toBe('2026-11')
    expect(billing.rows.length).toBeGreaterThan(0)

    const approved = await sb.getReconciliation({
      from: '2026-11',
      to: '2026-11',
      warehouseId: '',
      statuses: ['決裁済'],
    })
    expect(approved.length).toBeGreaterThan(0)
    for (const row of approved) expect(row.status).toBe('決裁済')

    expect(Array.isArray(await sb.listSendLog())).toBe(true)

    const [done] = await sb.approveOrders(['PO-2611-0031'])
    expect(done).toMatchObject({ no: 'PO-2611-0031', status: '決裁済' })
    expect(done.decided).toMatch(/^\d{4}\/\d{2}\/\d{2}$/)
  })

  it('approver: adjusts a line and returns an order', async () => {
    await signInDirectly('tenso-takahashi')
    const adjusted = await sb.adjustOrderLines('PO-2611-0030', [{ line: 1, qty: 1500 }], 'check')
    expect(adjusted.lines[0]).toMatchObject({ code: 'DB-060', qty: 1500 })

    const returned = await sb.returnOrder('PO-2611-0032', 'integration check')
    expect(returned).toMatchObject({
      no: 'PO-2611-0032',
      status: '差し戻し',
      reason: 'integration check',
    })
  })

  it('administrator: reads accounts and changes a stop and activate', async () => {
    await signInDirectly('kumon-admin')
    // Saving an unchanged item and warehouse checks the argument mapping of the save functions (admins only).
    const [item] = await sb.listItems(true)
    expect(await sb.saveItem(item, false)).toEqual(item)
    const warehouse = (await sb.listWarehouses(true)).find((w) => w.id === 'W01')!
    expect(await sb.saveWarehouse(warehouse, false)).toEqual(warehouse)

    const accounts = await sb.listAccounts()
    const adachi = accounts.find((a) => a.id === 'adachi-sato')
    expect(adachi).toMatchObject({ role: 'warehouse', warehouseId: 'W01', status: '有効' })

    const stopped = await sb.saveAccount({ ...adachi!, status: '停止' }, false)
    expect(stopped.status).toBe('停止')
    const active = await sb.saveAccount({ ...adachi!, status: '有効' }, false)
    expect(active.status).toBe('有効')
  })

  // Temporary passwords: the administrator creates an account, the person signs in with the temporary
  // password and must choose their own; an administrator's reset gives a new temporary password.
  it('administrator: issues temporary passwords, and the person must change theirs at the first sign-in', async () => {
    await signInDirectly('kumon-admin')
    const loginId = `tmp-${Date.now().toString(36)}`
    const created = await sb.saveAccount(
      {
        id: loginId,
        person: 'テスト 太郎',
        role: 'warehouse',
        warehouseId: 'W01',
        mail: `${loginId}@example.jp`,
        status: '有効',
      },
      true,
    )
    expect(created.temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/)
    const temporary = created.temporaryPassword!

    const first = await sb.login(loginId, temporary)
    expect(first.status).toBe('signed-in')
    expect(first.user).toMatchObject({ id: loginId, mustChangePassword: true })
    await sb.changePassword(temporary, 'chosen-by-me-2026')
    expect((await sb.fetchCurrentUser()).mustChangePassword).toBe(false)
    await sb.logout()

    await signInDirectly('kumon-admin')
    const reset = await sb.resetAccountPassword(loginId)
    expect(reset.temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/)
    expect(reset.temporaryPassword).not.toBe(temporary)
    await sb.logout()

    const again = await sb.login(loginId, reset.temporaryPassword!)
    expect(again.user).toMatchObject({ id: loginId, mustChangePassword: true })
    await sb.logout()
  })
})
