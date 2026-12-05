import type { BillingRow } from '@/types'
import { ApiError, apiClient } from './client'

export type BillingMonth = { month: string; rows: BillingRow[] }

export async function getBilling(month: string): Promise<BillingMonth> {
  const { data } = await apiClient.get<BillingMonth>('/billing/', { params: { month } })
  return data
}

/** The Excel statement comes from the Supabase backend only; the demo does not have it. */
export async function getBillingExcel(month: string): Promise<Blob> {
  void month
  throw new ApiError(501, 'Not available in the demo', null, 'billing.excelDemo')
}
