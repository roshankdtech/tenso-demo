import type { OrderStatus } from '@/types'
import { apiClient } from './client'

/** One order line in the reconciliation data (CR-13). Amounts are yen before tax. */
export type ReconciliationRow = {
  orderNo: string
  /** Warehouse code (the site code), as on the order CSV. */
  warehouseCode: string
  warehouseName: string
  destinationCode: string
  /** Submission date, YYYY-MM-DD. */
  submittedDate: string
  /** Approval date, YYYY/MM/DD. Empty until approved. */
  decidedDate: string
  dueDate: string
  status: OrderStatus
  proxy: boolean
  selfApproved: boolean
  lineNo: number
  itemCode: string
  itemName: string
  unit: string
  quantity: number
  unitPrice: number
  amount: number
}

export type ReconciliationQuery = {
  /** First and last submission month, YYYY-MM (inclusive). */
  from: string
  to: string
  /** Warehouse id; empty for all warehouses. */
  warehouseId: string
  statuses: OrderStatus[]
}

export async function getReconciliation(query: ReconciliationQuery): Promise<ReconciliationRow[]> {
  const { data } = await apiClient.get<ReconciliationRow[]>('/reconciliation/', {
    params: {
      from: query.from,
      to: query.to,
      warehouse: query.warehouseId || undefined,
      status: query.statuses.join(','),
    },
  })
  return data
}
