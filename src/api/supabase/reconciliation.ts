import type { ReconciliationQuery, ReconciliationRow } from '../reconciliation'
import { db } from './client'
import { fromDb } from './errors'
import { STATUS_FROM_DB, STATUS_TO_DB } from './labels'

/** Last day of a YYYY-MM month. */
function lastDayOf(month: string): string {
  const [year, mon] = month.split('-').map(Number)
  const day = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  return `${month}-${String(day).padStart(2, '0')}`
}

/** One row per order line, by submission month, warehouse and status (reconciliation_rows). */
export async function getReconciliation(query: ReconciliationQuery): Promise<ReconciliationRow[]> {
  const { data, error } = await db().rpc('reconciliation_rows', {
    p_from: `${query.from}-01`,
    p_to: lastDayOf(query.to),
    p_site_code: query.warehouseId || null,
    // No status selected means all of them, as in the mock.
    p_statuses: query.statuses.length > 0 ? query.statuses.map((s) => STATUS_TO_DB[s]) : null,
  })
  if (error) throw fromDb(error)
  return (data ?? []).map((r: Record<string, unknown>) => ({
    orderNo: r.order_no as string,
    warehouseCode: r.site_code as string,
    warehouseName: r.site_name as string,
    destinationCode: r.destination_code as string,
    submittedDate: r.submitted_date as string,
    decidedDate: (r.decided_date as string | null) ?? '',
    dueDate: r.due_date as string,
    status: STATUS_FROM_DB[r.status as string],
    proxy: r.proxy as boolean,
    selfApproved: r.self_approved as boolean,
    lineNo: r.line_no as number,
    itemCode: r.item_code as string,
    itemName: r.item_name as string,
    unit: r.unit as string,
    quantity: r.quantity as number,
    unitPrice: Number(r.unit_price),
    amount: Number(r.amount),
  }))
}
