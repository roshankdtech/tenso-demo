import type { Order } from '@/types'
import { ApiError } from '../client'
import { db } from './client'
import { fromDb } from './errors'
import { getOrder } from './orders'

type Result = { order_no: string; result: string; code: string | null }

/**
 * Approves one or more orders. order_approve decides each order on its own and reports a result
 * per order. The approved ones stay approved even if another one is refused; the refusal is then
 * reported as an error. selfApprove is not sent: the database applies the self-decision rule, and
 * proxy entries are approved at entry time (order_proxy_enter).
 */
export async function approveOrders(nos: string[], selfApprove = false): Promise<Order[]> {
  void selfApprove
  const { data, error } = await db().rpc('order_approve', { p_order_nos: nos })
  if (error) throw fromDb(error)
  const results = data as Result[]
  const approved = await Promise.all(
    results.filter((r) => r.result === 'approved').map((r) => getOrder(r.order_no)),
  )
  const refused = results.find((r) => r.result === 'refused')
  if (refused) throw new ApiError(422, refused.code ?? '', null, refused.code)
  return approved
}

/** CR-5: the approver changes quantities (quantity 0 cancels a line). line is the 1-based line number. */
export async function adjustOrderLines(
  no: string,
  changes: Array<{ line: number; qty: number }>,
  reason = '',
): Promise<Order> {
  const { error } = await db().rpc('order_adjust_lines', {
    p_order_no: no,
    p_changes: changes.map((c) => ({ line_no: c.line, quantity: c.qty })),
    p_reason: reason,
  })
  if (error) throw fromDb(error)
  return getOrder(no)
}

async function decide(no: string, action: 'return' | 'reject', reason: string): Promise<Order> {
  const { data, error } = await db().rpc('order_send_back', {
    p_order_nos: [no],
    p_action: action,
    p_reason: reason,
  })
  if (error) throw fromDb(error)
  const row = (data as Result[])[0]
  if (row?.result === 'refused') throw new ApiError(422, row.code ?? '', null, row.code)
  return getOrder(no)
}

export async function returnOrder(no: string, reason: string): Promise<Order> {
  return decide(no, 'return', reason)
}

export async function rejectOrder(no: string, reason: string): Promise<Order> {
  return decide(no, 'reject', reason)
}
