import type { BillingMonth } from '../billing'
import type { BillingRow } from '@/types'
import { db } from './client'
import { ApiError } from '../client'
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

/**
 * The monthly statement as an Excel file (billing-excel): a summary sheet for all warehouses,
 * and one sheet per warehouse with its order lines. The signed-in person's token is sent.
 */
export async function getBillingExcel(month: string): Promise<Blob> {
  const { data: session } = await db().auth.getSession()
  const token = session.session?.access_token ?? ''
  const base = import.meta.env.VITE_SUPABASE_URL ?? ''
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
  const response = await fetch(`${base}/functions/v1/billing-excel?month=${encodeURIComponent(month)}`, {
    headers: { apikey: key, authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string }
    const code = body.error ?? null
    throw new ApiError(response.status, code ?? '', null, code)
  }
  return response.blob()
}
