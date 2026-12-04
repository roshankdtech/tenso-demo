import type { SendLogEntry } from '@/types'
import { apiClient } from './client'

export async function listSendLog(): Promise<SendLogEntry[]> {
  const { data } = await apiClient.get<SendLogEntry[]>('/sendlog/')
  return data
}

/** The CSV exactly as it was sent. Loaded when someone saves it. */
export async function getSendLogCsv(id: number): Promise<string> {
  const { data } = await apiClient.get<string>(`/sendlog/${id}/csv/`, { responseType: 'text' })
  return data
}

/** Sends a failed CSV again. */
export async function retrySend(id: number): Promise<SendLogEntry> {
  const { data } = await apiClient.post<SendLogEntry>(`/sendlog/${id}/retry/`)
  return data
}
