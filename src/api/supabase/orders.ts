import type { HistoryEntry, Order, OrderLine, OrderStatus } from '@/types'
import type { OrderInput, OrderScope } from '../orders'
import { db } from './client'
import { fromDb } from './errors'
import { HISTORY_LABEL, STATUS_FROM_DB, dayOf, stampShort } from './labels'

type ListRow = {
  order_no: string
  site_code: string
  owner_name: string
  owner_login_id: string
  status: string
  round: number
  due_date: string
  note: string
  reason: string
  proxy: boolean
  self_approved: boolean
  submitted_at: string | null
  decided_at: string | null
  csv_sent: boolean
}

type DetailJson = {
  order_no: string
  site_code: string
  status: string
  round: number
  due_date: string
  note: string
  reason: string
  proxy: boolean
  proxy_reason: string | null
  proxy_notice: string | null
  self_approved: boolean
  submitted_at: string | null
  decided_at: string | null
  owner_name: string
  owner_login_id: string
  csv_sent: boolean
  lines: { line_no: number; item_code: string; quantity: number }[]
  history: { action: string; actor_name: string; reason: string | null; at: string }[]
}

/** The line amounts and the creation times are read separately (the list does not return them). */
async function linesOf(orderNos: string[]): Promise<Map<string, OrderLine[]>> {
  const result = new Map<string, OrderLine[]>()
  if (orderNos.length === 0) return result
  const { data, error } = await db()
    .from('order_lines')
    .select('order_no, line_no, item_code, quantity')
    .in('order_no', orderNos)
    .order('line_no')
  if (error) throw fromDb(error)
  for (const row of data ?? []) {
    const list = result.get(row.order_no) ?? []
    list.push({ code: row.item_code, qty: row.quantity })
    result.set(row.order_no, list)
  }
  return result
}

async function createdAtOf(orderNos: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  if (orderNos.length === 0) return result
  const { data, error } = await db()
    .from('orders')
    .select('order_no, created_at')
    .in('order_no', orderNos)
  if (error) throw fromDb(error)
  for (const row of data ?? []) result.set(row.order_no, row.created_at)
  return result
}

function orderFrom(args: {
  no: string
  warehouseId: string
  due: string
  status: string
  round: number
  note: string
  submittedAt: string | null
  createdAt: string | null
  lines: OrderLine[]
  history: HistoryEntry[]
  ownerId: string
  ownerName: string
  proxy: boolean
  proxyReason: string
  proxyNotice: string
  selfApproved: boolean
  reason: string
  decidedAt: string | null
  csvSent: boolean
}): Order {
  return {
    no: args.no,
    warehouseId: args.warehouseId,
    due: args.due,
    created: stampShort(args.submittedAt ?? args.createdAt),
    status: STATUS_FROM_DB[args.status] as OrderStatus,
    round: args.round,
    note: args.note ?? '',
    lines: args.lines,
    history: args.history,
    ownerId: args.ownerId,
    ownerName: args.ownerName,
    proxy: args.proxy,
    proxyReason: args.proxyReason ?? '',
    proxyNotice: args.proxyNotice ?? '',
    selfApproved: args.selfApproved,
    reason: args.reason ?? '',
    decided: dayOf(args.decidedAt),
    csvSent: args.csvSent,
  }
}

export async function listOrders(scope: OrderScope): Promise<Order[]> {
  const { data, error } = await db().rpc('order_list', { p_scope: scope, p_statuses: null })
  if (error) throw fromDb(error)
  const rows = (data ?? []) as ListRow[]
  const nos = rows.map((r) => r.order_no)
  const [lines, createdAt] = await Promise.all([linesOf(nos), createdAtOf(nos)])
  return rows.map((r) =>
    orderFrom({
      no: r.order_no,
      warehouseId: r.site_code,
      due: r.due_date,
      status: r.status,
      round: r.round,
      note: r.note,
      submittedAt: r.submitted_at,
      createdAt: createdAt.get(r.order_no) ?? null,
      lines: lines.get(r.order_no) ?? [],
      history: [],
      ownerId: r.owner_login_id,
      ownerName: r.owner_name,
      proxy: r.proxy,
      proxyReason: '',
      proxyNotice: '',
      selfApproved: r.self_approved,
      reason: r.reason,
      decidedAt: r.decided_at,
      csvSent: r.csv_sent,
    }),
  )
}

export async function getOrder(no: string): Promise<Order> {
  const { data, error } = await db().rpc('order_detail', { p_order_no: no })
  if (error) throw fromDb(error)
  const detail = data as DetailJson
  const createdAt = await createdAtOf([no])
  return orderFrom({
    no: detail.order_no,
    warehouseId: detail.site_code,
    due: detail.due_date,
    status: detail.status,
    round: detail.round,
    note: detail.note,
    submittedAt: detail.submitted_at,
    createdAt: createdAt.get(no) ?? null,
    lines: detail.lines.map((l) => ({ code: l.item_code, qty: l.quantity })),
    history: detail.history.map((h) => ({
      at: stampShort(h.at),
      action: HISTORY_LABEL[h.action] ?? h.action,
      by: h.actor_name,
      reason: h.reason ?? '',
    })),
    ownerId: detail.owner_login_id,
    ownerName: detail.owner_name,
    proxy: detail.proxy,
    proxyReason: detail.proxy_reason ?? '',
    proxyNotice: detail.proxy_notice ?? '',
    selfApproved: detail.self_approved,
    reason: detail.reason,
    decidedAt: detail.decided_at,
    csvSent: detail.csv_sent,
  })
}

function linesPayload(body: OrderInput): { code: string; qty: number }[] {
  return body.lines.map((l) => ({ code: l.code, qty: l.qty }))
}

/** Saves a draft, submits, or resubmits an order (order_save). Returns the order number. */
async function saveOrder(no: string | null, body: OrderInput): Promise<string> {
  const { data, error } = await db().rpc('order_save', {
    p_order_no: no,
    p_due_date: body.due,
    p_note: body.note,
    p_lines: linesPayload(body),
    p_submit: !body.draft,
    p_site_code: body.warehouseId ?? null,
  })
  if (error) throw fromDb(error)
  return (data as { order_no: string }[])[0].order_no
}

export async function createOrder(body: OrderInput): Promise<Order> {
  if (body.proxy) {
    // An approver enters the order for a warehouse (代理申請). The reason and the approval choice go with it.
    const { data, error } = await db().rpc('order_proxy_enter', {
      p_site_code: body.warehouseId ?? '',
      p_reason: body.proxy.reason,
      p_due_date: body.due,
      p_note: body.note,
      p_lines: linesPayload(body),
      p_approve: body.proxy.autoApprove,
    })
    if (error) throw fromDb(error)
    return getOrder((data as { order_no: string }[])[0].order_no)
  }
  return getOrder(await saveOrder(null, body))
}

/** Saves changes to a draft, or resubmits a returned order when `draft` is false. */
export async function updateOrder(no: string, body: OrderInput): Promise<Order> {
  return getOrder(await saveOrder(no, body))
}

/** Deletes a draft. Only the warehouse user who saved it can do this. */
export async function deleteDraft(no: string): Promise<void> {
  const { error } = await db().rpc('order_delete_draft', { p_order_no: no })
  if (error) throw fromDb(error)
}

/** The requester cancels an order that is not yet approved. */
export async function cancelOrder(no: string): Promise<Order> {
  const { error } = await db().rpc('order_cancel', { p_order_no: no, p_reason: '' })
  if (error) throw fromDb(error)
  return getOrder(no)
}
