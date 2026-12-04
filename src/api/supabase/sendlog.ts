import type { SendLogEntry } from '@/types'
import { db } from './client'
import { fromDb, fromFunction } from './errors'
import { one, stampFull } from './labels'

type LogRow = {
  id: number | string
  order_no: string
  attempt: number
  sent_at: string
  file_name: string
  line_count: number
  ok: boolean
  error: string | null
}

/**
 * The CSV as it was sent, from the stored copy (a short signed link made by csv-link).
 * Throws when there is no stored copy (for example a send that failed before the copy was made).
 */
async function csvTextOf(orderNo: string, attempt: number): Promise<string> {
  const { data, error } = await db().functions.invoke('csv-link', {
    body: { order_no: orderNo, attempt },
  })
  if (error) throw await fromFunction(error)
  const response = await fetch(data.url as string)
  if (!response.ok) throw new Error(`CSV download failed: ${response.status}`)
  // The file is saved with a byte-order mark, which downloadText adds again.
  return (await response.text()).replace(/^\uFEFF/, '')
}

async function toEntries(rows: LogRow[]): Promise<SendLogEntry[]> {
  if (rows.length === 0) return []
  const orderNos = [...new Set(rows.map((r) => r.order_no))]
  const { data, error } = await db()
    .from('orders')
    .select('order_no, site:sites(name)')
    .in('order_no', orderNos)
  if (error) throw fromDb(error)
  const names = new Map<string, string>()
  for (const row of data ?? []) {
    names.set(
      row.order_no as string,
      one(row.site as unknown as { name: string } | { name: string }[] | null)?.name ?? '',
    )
  }
  return rows.map((r) => ({
    id: Number(r.id),
    at: stampFull(r.sent_at),
    orderNo: r.order_no,
    warehouseName: names.get(r.order_no) ?? '',
    fileName: r.file_name,
    lineCount: r.line_count,
    ok: r.ok,
    error: r.error ?? '',
  }))
}

const LOG_COLUMNS = 'id, order_no, attempt, sent_at, file_name, line_count, ok, error'

export async function listSendLog(): Promise<SendLogEntry[]> {
  const { data, error } = await db()
    .from('send_log')
    .select(LOG_COLUMNS)
    .order('sent_at', { ascending: false })
    .order('id', { ascending: false })
  if (error) throw fromDb(error)
  return toEntries(data as LogRow[])
}

/** The CSV of one send, loaded when someone saves it (not with the list). */
export async function getSendLogCsv(id: number): Promise<string> {
  const { data: row, error: rowError } = await db()
    .from('send_log')
    .select('order_no, attempt')
    .eq('id', id)
    .single()
  if (rowError) throw fromDb(rowError)
  return csvTextOf(row.order_no as string, row.attempt as number)
}

/** Sends a failed CSV again. The send worker sends it within about two minutes. */
export async function retrySend(id: number): Promise<SendLogEntry> {
  const { data: row, error: rowError } = await db()
    .from('send_log')
    .select('order_no')
    .eq('id', id)
    .single()
  if (rowError) throw fromDb(rowError)
  const { error } = await db().rpc('sendlog_retry', { p_order_no: row.order_no })
  if (error) throw fromDb(error)
  const { data, error: latestError } = await db()
    .from('send_log')
    .select(LOG_COLUMNS)
    .eq('order_no', row.order_no)
    .order('attempt', { ascending: false })
    .limit(1)
  if (latestError) throw fromDb(latestError)
  const [entry] = await toEntries(data as LogRow[])
  return entry
}
