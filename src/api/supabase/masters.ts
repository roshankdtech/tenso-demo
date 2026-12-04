import type { Account, Item, ItemCategory, Warehouse } from '@/types'
import type { AccountInput } from '../masters'
import { db } from './client'
import { fromDb, fromFunction } from './errors'
import {
  ACCOUNT_STATUS_FROM_DB,
  CATEGORY_FROM_DB,
  CATEGORY_TO_DB,
  one,
  roleOf,
  stampFull,
} from './labels'

type ItemRow = {
  code: string
  category: string
  name: string
  spec: string | null
  minimum_lot: number
  unit: string
  unit_price: number | string
  answer_code: string | null
  active: boolean
}

type SiteRow = {
  site_code: string
  name: string
  destination_code: string
  address: string | null
  phone: string | null
  receiving_hours: string | null
  delivery_conditions: string | null
  answer_code: string | null
  customer_code: string | null
  shipping_fee: number | string
  active: boolean
}

function itemFrom(r: ItemRow): Item {
  return {
    code: r.code,
    category: (CATEGORY_FROM_DB[r.category] ?? 'その他') as ItemCategory,
    name: r.name,
    spec: r.spec ?? '',
    lot: r.minimum_lot,
    unit: r.unit,
    price: Number(r.unit_price),
    answerCode: r.answer_code ?? '',
    active: r.active,
  }
}

function warehouseFrom(r: SiteRow): Warehouse {
  return {
    id: r.site_code,
    name: r.name,
    destinationCode: r.destination_code,
    address: r.address ?? '',
    phone: r.phone ?? '',
    receivingHours: r.receiving_hours ?? '',
    deliveryConditions: r.delivery_conditions ?? '',
    answerCode: r.answer_code ?? '',
    customerCode: r.customer_code ?? '',
    shippingFee: Number(r.shipping_fee),
    active: r.active,
  }
}

export async function listItems(all = false): Promise<Item[]> {
  let query = db()
    .from('items')
    .select('code, category, name, spec, minimum_lot, unit, unit_price, answer_code, active')
    .order('code')
  if (!all) query = query.eq('active', true)
  const { data, error } = await query
  if (error) throw fromDb(error)
  return (data as ItemRow[]).map(itemFrom)
}

/** Creates or changes an item (master_item_save). */
export async function saveItem(item: Item, isNew: boolean): Promise<Item> {
  void isNew
  const { error } = await db().rpc('master_item_save', {
    p_code: item.code,
    p_name: item.name,
    p_category: CATEGORY_TO_DB[item.category],
    p_spec: item.spec,
    p_minimum_lot: item.lot,
    p_unit: item.unit,
    p_unit_price: item.price,
    p_answer_code: item.answerCode,
    p_active: item.active,
  })
  if (error) throw fromDb(error)
  return item
}

const SITE_COLUMNS =
  'site_code, name, destination_code, address, phone, receiving_hours, delivery_conditions, answer_code, customer_code, shipping_fee, active'

export async function listWarehouses(all = false): Promise<Warehouse[]> {
  let query = db().from('sites').select(SITE_COLUMNS).order('site_code')
  if (!all) query = query.eq('active', true)
  const { data, error } = await query
  if (error) throw fromDb(error)
  return (data as SiteRow[]).map(warehouseFrom)
}

/** Creates or changes a warehouse or destination (master_site_save). The ID is the site code. */
export async function saveWarehouse(warehouse: Warehouse, isNew: boolean): Promise<Warehouse> {
  void isNew
  const { error } = await db().rpc('master_site_save', {
    p_site_code: warehouse.id,
    p_name: warehouse.name,
    p_destination_code: warehouse.destinationCode,
    p_address: warehouse.address,
    p_phone: warehouse.phone,
    p_receiving_hours: warehouse.receivingHours,
    p_delivery_conditions: warehouse.deliveryConditions,
    p_answer_code: warehouse.answerCode,
    p_customer_code: warehouse.customerCode,
    p_shipping_fee: warehouse.shippingFee,
    p_active: warehouse.active,
  })
  if (error) throw fromDb(error)
  return warehouse
}

type AccountRow = {
  login_id: string
  person_name: string
  role: string
  email: string
  status: string
  last_login_at: string | null
  password_set: boolean
  site: { site_code: string } | { site_code: string }[] | null
}

const ACCOUNT_COLUMNS =
  'login_id, person_name, role, email, status, last_login_at, password_set, site:sites(site_code)'

function accountFrom(r: AccountRow): Account {
  return {
    id: r.login_id,
    person: r.person_name,
    role: roleOf(r.role),
    warehouseId: one(r.site)?.site_code ?? null,
    mail: r.email,
    lastLogin: stampFull(r.last_login_at),
    passwordSet: r.password_set,
    status: ACCOUNT_STATUS_FROM_DB[r.status] ?? '有効',
  }
}

export async function listAccounts(): Promise<Account[]> {
  const { data, error } = await db().from('profiles').select(ACCOUNT_COLUMNS).order('login_id')
  if (error) throw fromDb(error)
  return (data as unknown as AccountRow[]).map(accountFrom)
}

async function accountRowOf(loginId: string): Promise<AccountRow & { id: string; status: string }> {
  const { data, error } = await db()
    .from('profiles')
    .select(`id, status, ${ACCOUNT_COLUMNS}`)
    .eq('login_id', loginId)
    .single()
  if (error) throw fromDb(error)
  return data as unknown as AccountRow & { id: string; status: string }
}

async function callAdminAccounts(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await db().functions.invoke('admin-accounts', { body })
  if (error) throw await fromFunction(error)
  return (data ?? {}) as Record<string, unknown>
}

/**
 * Creates an account, or changes an existing one (name, role, warehouse, mail, and stop or activate).
 * A new account gets a random temporary password, returned once in temporaryPassword.
 */
export async function saveAccount(account: AccountInput, isNew: boolean): Promise<Account> {
  if (isNew) {
    const created = await callAdminAccounts({
      action: 'create',
      login_id: account.id,
      person_name: account.person,
      role: account.role,
      site_code: account.warehouseId ?? '',
      email: account.mail,
    })
    if (account.status === '停止') {
      await callAdminAccounts({ action: 'stop', user_id: created.id })
    }
    const row = await accountRowOf(account.id)
    return {
      ...accountFrom(row),
      temporaryPassword: created.temporary_password as string,
    }
  }
  const current = await accountRowOf(account.id)
  await callAdminAccounts({
    action: 'update',
    user_id: current.id,
    person_name: account.person,
    role: account.role,
    site_code: account.warehouseId ?? '',
    email: account.mail,
  })
  if (account.status === '停止' && current.status !== 'stopped') {
    await callAdminAccounts({ action: 'stop', user_id: current.id })
  } else if (account.status === '有効' && current.status !== 'active') {
    await callAdminAccounts({ action: 'activate', user_id: current.id })
  }
  return accountFrom(await accountRowOf(account.id))
}

/** Gives the person a new random temporary password (shown once) and ends their old sign-ins. */
export async function resetAccountPassword(id: string): Promise<Account> {
  const current = await accountRowOf(id)
  const result = await callAdminAccounts({ action: 'reset_password', user_id: current.id })
  return {
    ...accountFrom(await accountRowOf(id)),
    temporaryPassword: result.temporary_password as string,
  }
}

export async function unlockAccount(id: string): Promise<Account> {
  const current = await accountRowOf(id)
  await callAdminAccounts({ action: 'unlock', user_id: current.id })
  return accountFrom(await accountRowOf(id))
}
