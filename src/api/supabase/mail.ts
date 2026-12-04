import type { MailMessage } from '../mail'
import { db } from './client'
import { fromDb } from './errors'
import { stampFull } from './labels'

/** Mail sent to the signed-in person (the database allows reading only their own mail, and an administrator's all). */
export async function listMailOutbox(): Promise<MailMessage[]> {
  const { data, error } = await db()
    .from('mail_outbox')
    .select('id, created_at, recipient_email, subject, body')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
  if (error) throw fromDb(error)
  return (data ?? []).map((r) => ({
    id: Number(r.id),
    at: stampFull(r.created_at as string),
    to: r.recipient_email as string,
    subject: r.subject as string,
    body: r.body as string,
  }))
}
