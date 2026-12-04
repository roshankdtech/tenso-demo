import type { BillingMonth } from '../billing'
import type { BillingRow } from '@/types'
import { db } from './client'
import { fromDb } from './errors'

/** The monthly billing table per warehouse (billing_month). Month is YYYY-MM. */
export async function getBilling(month: string): Promise<BillingMonth> {
  const { data, error } = await db().rpc('billing_month', { p_month: month })
  if (error) throw fromDb(error)
  const rows: BillingRow[] = (data ?? []).map((r: Record<string, unknown>) => ({
    warehouseId: r.site_code as string,
    warehouseName: r.warehouse_name as string,
    destinationCode: r.destination_code as string,
    orderCount: r.order_count as number,
    selfApprovedCount: r.self_approved_count as number,
    materialAmount: Number(r.material_amount),
    shippingAmount: Number(r.shipping_amount),
  }))
  return { month, rows }
}
