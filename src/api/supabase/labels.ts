import type { ItemCategory, OrderStatus, Role } from '@/types'

/** Database enum values to the labels the screens show. */
export const STATUS_FROM_DB: Record<string, OrderStatus> = {
  draft: '下書き',
  in_progress: '進行中',
  returned: '差し戻し',
  approved: '決裁済',
  rejected: '却下',
  cancelled: '取消',
}

export const STATUS_TO_DB: Record<OrderStatus, string> = {
  下書き: 'draft',
  進行中: 'in_progress',
  差し戻し: 'returned',
  決裁済: 'approved',
  却下: 'rejected',
  取消: 'cancelled',
}

export const CATEGORY_FROM_DB: Record<string, ItemCategory> = {
  cardboard: '段ボール',
  label: 'ラベル',
  bag: '袋類',
  other: 'その他',
}

export const CATEGORY_TO_DB: Record<ItemCategory, string> = {
  段ボール: 'cardboard',
  ラベル: 'label',
  袋類: 'bag',
  その他: 'other',
}

export const ACCOUNT_STATUS_FROM_DB: Record<string, '有効' | '停止' | 'ロック中'> = {
  active: '有効',
  stopped: '停止',
  locked: 'ロック中',
}

/** Labels for the order history (the screens show the label as it is). */
export const HISTORY_LABEL: Record<string, string> = {
  submitted: '申請',
  resubmitted: '再申請',
  proxy_entered: '代理入力',
  approved: '決裁',
  returned: '差し戻し',
  rejected: '却下',
  cancelled: '取消',
  adjusted: '数量変更',
  sent_to_kumon: 'Kumon送信',
}

export function roleOf(value: string): Role {
  return value === 'approver' || value === 'admin' ? value : 'warehouse'
}

const tokyo = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function tokyoParts(iso: string): Record<string, string> {
  return Object.fromEntries(tokyo.formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
}

/** 11/25 10:02 (Japan time), as the screens show it. */
export function stampShort(iso: string | null): string {
  if (!iso) return ''
  const p = tokyoParts(iso)
  return `${p.month}/${p.day} ${p.hour}:${p.minute}`
}

/** 2026/11/25 10:02 (Japan time). */
export function stampFull(iso: string | null): string {
  if (!iso) return ''
  const p = tokyoParts(iso)
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`
}

/** 2026/11/25 (Japan time), for approval dates. */
export function dayOf(iso: string | null): string {
  if (!iso) return ''
  const p = tokyoParts(iso)
  return `${p.year}/${p.month}/${p.day}`
}

/** A related row comes back as an object or as a one-item array, depending on how it is embedded. */
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}
