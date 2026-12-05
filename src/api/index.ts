import * as http from './http'
import * as supabase from './supabase'

export { apiClient, ApiError, setAuthToken, setUnauthorizedHandler } from './client'
export type { LoginResult } from './auth'
export type { OrderScope, OrderInput } from './orders'
export type { AccountInput } from './masters'
export type { BillingMonth } from './billing'
export type { ReconciliationQuery, ReconciliationRow } from './reconciliation'
export type { MailMessage } from './mail'

/** VITE_BACKEND=supabase uses the Supabase backend; otherwise the REST client (with the mock in demo mode). */
const impl = import.meta.env.VITE_BACKEND === 'supabase' ? supabase : http

export const login = impl.login
export const verifyCode = impl.verifyCode
export const fetchCurrentUser = impl.fetchCurrentUser
export const changePassword = impl.changePassword
export const logout = impl.logout
export const listOrders = impl.listOrders
export const getOrder = impl.getOrder
export const createOrder = impl.createOrder
export const updateOrder = impl.updateOrder
export const deleteDraft = impl.deleteDraft
export const cancelOrder = impl.cancelOrder
export const approveOrders = impl.approveOrders
export const adjustOrderLines = impl.adjustOrderLines
export const returnOrder = impl.returnOrder
export const rejectOrder = impl.rejectOrder
export const listItems = impl.listItems
export const saveItem = impl.saveItem
export const listWarehouses = impl.listWarehouses
export const saveWarehouse = impl.saveWarehouse
export const listAccounts = impl.listAccounts
export const saveAccount = impl.saveAccount
export const resetAccountPassword = impl.resetAccountPassword
export const unlockAccount = impl.unlockAccount
export const listSendLog = impl.listSendLog
export const retrySend = impl.retrySend
export const getSendLogCsv = impl.getSendLogCsv
export const getBilling = impl.getBilling
export const getBillingExcel = impl.getBillingExcel
export const getReconciliation = impl.getReconciliation
export const listMailOutbox = impl.listMailOutbox
