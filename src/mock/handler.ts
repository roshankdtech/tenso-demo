import type {
  Account,
  HistoryEntry,
  Item,
  Order,
  OrderLine,
  OrderStatus,
  Role,
  SendLogEntry,
  User,
  Warehouse,
} from '@/types/index.ts'

// Dev-only stand-in for the Django API, used until the backend is running.
// Enabled when VITE_MOCK_API=true (see .env.development). Sample data is the prototype's.

/** The parts of a request the mock uses. Each host (Vite, demo server, browser) fills these in. */
export type MockRequest = {
  method: string
  /** Path and query, without the /api prefix, e.g. /orders/?scope=mine */
  url: string
  /** The Cookie header value, e.g. "mock_session=…" */
  cookie: string
  /** The request body as text (JSON), or '' */
  bodyText: string
}

/** The parts of a response the mock writes. */
export type MockResponse = {
  statusCode: number
  setHeader(name: string, value: string): void
  end(text?: string): void
}

export type MockResult = { status: number; headers: Record<string, string>; body: string }

/** A response that collects what the handler writes, so any host can send it on. */
export function createMockResponse(): MockResponse & { result(): MockResult } {
  let body = ''
  const headers: Record<string, string> = {}
  const response: MockResponse & { result(): MockResult } = {
    statusCode: 200,
    setHeader(name, value) {
      headers[name] = value
    },
    end(text = '') {
      body = text
    },
    result() {
      return { status: response.statusCode, headers, body }
    },
  }
  return response
}

const SESSION_COOKIE = 'mock_session'
const CUSTOMER_CODE = 'TS0001'
const APPROVER = 'tenso 髙橋'

// ----- sample master data -----

const items: Item[] = [
  item(
    'DB-060',
    '段ボール',
    '段ボール 60サイズ',
    'A式 260×180×100 K5×K5 Bフルート',
    500,
    68,
    'AN-D0601',
  ),
  item(
    'DB-080',
    '段ボール',
    '段ボール 80サイズ',
    'A式 330×250×180 K5×K5 Bフルート',
    500,
    92,
    'AN-D0801',
  ),
  item(
    'DB-100',
    '段ボール',
    '段ボール 100サイズ',
    'A式 400×300×250 K5×K5 Aフルート',
    300,
    128,
    'AN-D1001',
  ),
  item(
    'DB-120',
    '段ボール',
    '段ボール 120サイズ',
    'A式 480×350×330 K6×K6 Aフルート',
    200,
    165,
    'AN-D1201',
  ),
  item(
    'DB-TCB',
    '段ボール',
    'トレカ挟み込み用 段ボール板',
    '板 100×150 Eフルート（トレカ挟み込み用）',
    1000,
    18,
    'AN-B0101',
  ),
  item(
    'DB-REC',
    '段ボール',
    'レコード用 段ボール板',
    '板 320×320 Bフルート（レコード用）',
    500,
    24,
    'AN-B0201',
  ),
  item(
    'LB-TH1',
    'ラベル',
    'サーマルラベル 100×150',
    'サーマル 100×150 1巻1,000枚',
    68000,
    3.13,
    'AN-L0101',
  ),
  item('LB-CL1', 'ラベル', 'カラーラベル', 'カラー 70×50 1巻2,000枚', 10000, 4.2, 'AN-L0201'),
  item('BG-PEM', '袋類', '宅配用ポリ袋 M', '宅配用ポリ袋 M 250×350+50', 1000, 9.5, 'AN-P0101'),
  item('BG-PEL', '袋類', '宅配用ポリ袋 L', '宅配用ポリ袋 L 320×450+50', 1000, 12, 'AN-P0201'),
]

function item(
  code: string,
  category: Item['category'],
  name: string,
  spec: string,
  lot: number,
  price: number,
  answerCode: string,
): Item {
  return { code, category, name, spec, lot, unit: '枚', price, answerCode, active: true }
}

const warehouses: Warehouse[] = [
  wh(
    'W01',
    '足立倉庫',
    'T-1201',
    '東京都足立区○○1-2-3（住所は例）',
    '03-0000-0101',
    '9:00〜16:00',
    'パレット納品',
    'N-1201',
    3500,
  ),
  wh(
    'W02',
    '日野倉庫',
    'T-1202',
    '東京都日野市○○4-5-6（住所は例）',
    '042-000-0102',
    '9:00〜15:00',
    'パレット納品',
    'N-1202',
    4200,
  ),
  wh(
    'W03',
    '草加倉庫',
    'T-1203',
    '埼玉県草加市○○7-8-9（住所は例）',
    '048-000-0103',
    '10:00〜16:00',
    'パレット納品',
    'N-1203',
    3500,
  ),
  wh(
    'W04',
    '厚木倉庫',
    'T-1204',
    '神奈川県厚木市○○1-1-1（住所は例）',
    '046-000-0104',
    '9:00〜16:00',
    'パレット納品（指定パレットへ積替え）',
    'N-1204',
    4800,
  ),
  wh(
    'W05',
    '春日部倉庫',
    'T-1205',
    '埼玉県春日部市○○2-2-2（住所は例）',
    '048-000-0105',
    '9:00〜15:30',
    'パレット納品',
    'N-1205',
    3800,
  ),
  wh(
    'W06',
    '足立倉庫（バイー）',
    'T-1206',
    'Address to be confirmed by Tenso',
    '',
    '',
    '',
    '',
    3500,
  ),
]

function wh(
  id: string,
  name: string,
  destinationCode: string,
  address: string,
  phone: string,
  receivingHours: string,
  deliveryConditions: string,
  answerCode: string,
  shippingFee: number,
): Warehouse {
  return {
    id,
    name,
    destinationCode,
    address,
    phone,
    receivingHours,
    deliveryConditions,
    answerCode,
    customerCode: CUSTOMER_CODE,
    shippingFee,
    active: true,
  }
}

type StoredAccount = Account & { password: string; label: string; mailAddress: string }

const accounts: StoredAccount[] = [
  acct('adachi-sato', 'warehouse', 'W01', '佐藤', 'sato.adachi@example.jp', '11/26 09:58'),
  acct('adachi-suzuki', 'warehouse', 'W01', '鈴木', 'suzuki.adachi@example.jp', '11/25 11:02'),
  acct('adachi-tenso', 'warehouse', 'W01', 'Adachi (Tenso)', 'adachi.tenso@example.jp', '—'),
  acct('adachi-buyee', 'warehouse', 'W06', 'Adachi (Buyee)', 'adachi.buyee@example.jp', '—'),
  acct('hino-tanaka', 'warehouse', 'W02', '田中', 'tanaka.hino@example.jp', '11/26 08:40'),
  acct('soka-ito', 'warehouse', 'W03', '伊藤', 'ito.soka@example.jp', '11/26 09:12'),
  acct('atsugi-watanabe', 'warehouse', 'W04', '渡辺', 'watanabe.atsugi@example.jp', '11/25 16:28'),
  acct(
    'atsugi-kobayashi',
    'warehouse',
    'W04',
    '小林',
    'kobayashi.atsugi@example.jp',
    '10/31 15:00',
    '停止',
  ),
  acct(
    'kasukabe-yamamoto',
    'warehouse',
    'W05',
    '山本',
    'yamamoto.kasukabe@example.jp',
    '11/25 08:47',
  ),
  acct('tenso-takahashi', 'approver', null, APPROVER, 'takahashi@example.jp', '11/26 10:05'),
  acct(
    'tenso-dairi',
    'approver',
    null,
    'tenso 代理承認者（例）',
    'dairi@example.jp',
    '11/20 17:02',
    'ロック中',
  ),
  acct('kumon-admin', 'admin', null, '久門紙器工業 管理者', 'edi-admin@example.jp', '11/26 10:20'),
]

function acct(
  id: string,
  role: Role,
  warehouseId: string | null,
  person: string,
  mail: string,
  lastLogin: string,
  status: Account['status'] = '有効',
): StoredAccount {
  const warehouse = warehouseId ? warehouses.find((w) => w.id === warehouseId) : undefined
  const label =
    role === 'warehouse'
      ? `${warehouse?.name ?? ''} ${person}`
      : role === 'approver'
        ? `${person}（承認者）`
        : person
  return {
    id,
    person,
    role,
    warehouseId,
    mail,
    lastLogin,
    passwordSet: true,
    status,
    password: 'password',
    label,
    mailAddress: mail,
  }
}

// ----- sample orders (from the prototype) -----

const orders: Order[] = [
  order(
    'PO-2611-0031',
    'W02',
    '2026-12-01',
    '11/26 08:42',
    '進行中',
    [l('DB-080', 1000), l('BG-PEM', 2000)],
    'hino-tanaka',
    { history: [h('11/26 08:42', '申請', '日野倉庫 田中')] },
  ),
  order(
    'PO-2611-0032',
    'W03',
    '2026-12-02',
    '11/26 09:15',
    '進行中',
    [l('LB-TH1', 68000)],
    'soka-ito',
    { history: [h('11/26 09:15', '申請', '草加倉庫 伊藤')] },
  ),
  order(
    'PO-2611-0030',
    'W04',
    '2026-12-01',
    '11/25 16:30',
    '進行中',
    [l('DB-060', 1500), l('DB-100', 300)],
    'atsugi-watanabe',
    { note: 'パレット納品希望', history: [h('11/25 16:30', '申請', '厚木倉庫 渡辺')] },
  ),
  order(
    'PO-2611-0029',
    'W01',
    '2026-12-02',
    '11/25 11:05',
    '差し戻し',
    [l('DB-120', 400), l('DB-TCB', 1000)],
    'adachi-suzuki',
    {
      reason:
        'Cannot receive on 12/2. Please change the delivery date to 12/3 or later and resubmit.',
      history: [
        h('11/25 11:05', '申請', '足立倉庫 鈴木'),
        h(
          '11/25 15:40',
          '差し戻し',
          APPROVER,
          'Cannot receive on 12/2. Please change the delivery date to 12/3 or later and resubmit.',
        ),
      ],
    },
  ),
  order(
    'PO-2611-0027',
    'W01',
    '2026-11-27',
    '11/24 09:20',
    '決裁済',
    [l('DB-060', 1000), l('LB-CL1', 10000)],
    'adachi-sato',
    {
      decided: '2026/11/24',
      history: [h('11/24 09:20', '申請', '足立倉庫 佐藤'), h('11/24 10:05', '決裁', APPROVER)],
    },
  ),
  order(
    'PO-2611-0028',
    'W05',
    '2026-11-28',
    '11/25 08:50',
    '決裁済',
    [l('BG-PEL', 3000), l('DB-080', 500)],
    'kasukabe-yamamoto',
    {
      decided: '2026/11/25',
      history: [h('11/25 08:50', '申請', '春日部倉庫 山本'), h('11/25 10:02', '決裁', APPROVER)],
    },
  ),
  order(
    'PO-2611-0033',
    'W01',
    '2026-12-05',
    '11/26 09:58',
    '下書き',
    [l('BG-PEL', 1000)],
    'adachi-sato',
    {},
  ),
  order(
    'PO-2611-0034',
    'W01',
    '2026-12-04',
    '11/26 08:30',
    '進行中',
    [l('BG-PEM', 2000)],
    'tenso-takahashi',
    {
      proxy: true,
      proxyReason: '足立倉庫の佐藤様から電話で依頼を受けたため',
      proxyNotice: '11/26 08:30 足立倉庫 佐藤・鈴木へメールで通知',
      history: [
        h(
          '11/26 08:30',
          '代理申請',
          'tenso 髙橋（足立倉庫の代理）',
          '足立倉庫の佐藤様から電話で依頼を受けたため',
        ),
        h('11/26 08:30', '倉庫へ通知', 'システム', '足立倉庫 佐藤・鈴木へメール'),
      ],
    },
  ),
  order(
    'PO-2611-0021',
    'W01',
    '2026-11-19',
    '11/18 09:00',
    '決裁済',
    [l('DB-080', 1500), l('BG-PEM', 3000)],
    'adachi-suzuki',
    {
      decided: '2026/11/18',
      history: [h('11/18 09:00', '申請', '足立倉庫 鈴木'), h('11/18 10:10', '決裁', APPROVER)],
    },
  ),
  order(
    'PO-2611-0014',
    'W02',
    '2026-11-12',
    '11/11 13:20',
    '決裁済',
    [l('DB-060', 2000), l('LB-TH1', 68000)],
    'hino-tanaka',
    {
      decided: '2026/11/11',
      history: [h('11/11 13:20', '申請', '日野倉庫 田中'), h('11/11 15:02', '決裁', APPROVER)],
    },
  ),
  order(
    'PO-2611-0019',
    'W03',
    '2026-11-17',
    '11/14 10:00',
    '決裁済',
    [l('DB-100', 600), l('BG-PEL', 2000)],
    'soka-ito',
    { decided: '2026/11/14' },
  ),
  order(
    'PO-2611-0009',
    'W04',
    '2026-11-08',
    '11/06 09:30',
    '決裁済',
    [l('DB-120', 400), l('DB-REC', 1000)],
    'atsugi-kobayashi',
    { decided: '2026/11/06' },
  ),
  order(
    'PO-2611-0017',
    'W05',
    '2026-11-14',
    '11/12 15:10',
    '決裁済',
    [l('DB-060', 1000)],
    'kasukabe-yamamoto',
    { decided: '2026/11/12' },
  ),
  order(
    'PO-2611-0024',
    'W03',
    '2026-11-20',
    '11/19 16:40',
    '却下',
    [l('LB-CL1', 10000)],
    'soka-ito',
    {
      reason: 'Duplicate request, cancelled',
      history: [
        h('11/19 16:40', '申請', '草加倉庫 伊藤'),
        h('11/20 09:10', '却下', APPROVER, 'Duplicate request, cancelled'),
      ],
    },
  ),
]

function l(code: string, qty: number): OrderLine {
  return { code, qty }
}

function h(at: string, action: string, by: string, reason?: string): HistoryEntry {
  return reason ? { at, action, by, reason } : { at, action, by }
}

function order(
  no: string,
  warehouseId: string,
  due: string,
  created: string,
  status: OrderStatus,
  lines: OrderLine[],
  ownerAccountId: string,
  extra: Partial<Order> & { history?: HistoryEntry[] },
): Order {
  const owner = accounts.find((a) => a.id === ownerAccountId)
  return {
    no,
    warehouseId,
    due,
    created,
    status,
    round: 1,
    note: '',
    lines,
    history: [],
    ownerId: ownerAccountId,
    ownerName: owner ? displayName(owner) : '',
    proxy: false,
    proxyReason: '',
    proxyNotice: '',
    selfApproved: false,
    reason: '',
    decided: '',
    csvSent: false,
    ...extra,
  }
}

/** Demo mail outbox: messages the app would send. Nothing is sent to real addresses. */
type MailMessage = { id: number; at: string; to: string; subject: string; body: string }
const outbox: MailMessage[] = [
  {
    id: 1,
    at: '2026/11/25 10:02',
    to: 'edi-admin@example.jp',
    subject: '久門紙器工業への送信失敗 PO-2611-0028',
    body: '（理由: タイムアウト）。送信履歴から再送してください。',
  },
]
let nextMailId = 2

function sendMail(recipients: string[], subject: string, body: string): void {
  for (const to of recipients) {
    outbox.unshift({ id: nextMailId++, at: fullStamp(), to, subject, body })
  }
}

function warehouseNameOf(o: Order): string {
  return warehouses.find((w) => w.id === o.warehouseId)?.name ?? o.warehouseId
}

/** New order waiting for approval: every active approver. */
function notifyApprovers(o: Order): void {
  const to = accounts
    .filter((a) => a.role === 'approver' && a.status === '有効')
    .map((a) => a.mailAddress)
  sendMail(
    to,
    `新規申請 ${o.no}`,
    `${warehouseNameOf(o)} が ${o.no} を申請しました。承認をお願いします。`,
  )
}

/** Proxy order or decision for a warehouse: every active staff member of that warehouse. */
function notifyWarehouse(o: Order, subject: string, body: string): void {
  const to = accounts
    .filter((a) => a.role === 'warehouse' && a.warehouseId === o.warehouseId && a.status === '有効')
    .map((a) => a.mailAddress)
  sendMail(to, subject, body)
}

/** Return or rejection: the person who made the request, and the active staff of their warehouse. */
function notifyDecision(o: Order, subject: string, body: string): void {
  const to = new Set<string>()
  for (const a of accounts) {
    if (a.status !== '有効') continue
    const isOwner = a.id === o.ownerId
    const isSiteStaff = a.role === 'warehouse' && a.warehouseId === o.warehouseId
    if (isOwner || isSiteStaff) to.add(a.mailAddress)
  }
  sendMail([...to], subject, body)
}

/** Approval: the person who made the request, and every active administrator (each once). */
function notifyApproval(o: Order): void {
  const to = new Set<string>()
  for (const a of accounts) {
    if (a.status !== '有効') continue
    if (a.role === 'admin' || a.id === o.ownerId) to.add(a.mailAddress)
  }
  sendMail([...to], `発注承認 ${o.no}`, `${o.no} が承認されました。`)
}

/** Quantity changes: the person who made the request. */
function notifyOwner(o: Order, subject: string, body: string): void {
  const owner = accounts.find((a) => a.id === o.ownerId)
  if (owner && owner.status === '有効') sendMail([owner.mailAddress], subject, body)
}

/** The mock keeps the CSV text with each entry; the list leaves it out (it is loaded on demand). */
type StoredSendLog = SendLogEntry & { csvText: string }

function listedEntry(e: StoredSendLog): SendLogEntry {
  return {
    id: e.id,
    at: e.at,
    orderNo: e.orderNo,
    warehouseName: e.warehouseName,
    fileName: e.fileName,
    lineCount: e.lineCount,
    ok: e.ok,
    error: e.error,
  }
}

const sendLog: StoredSendLog[] = [
  sendEntry(
    1,
    '2026/11/25 10:02',
    'PO-2611-0028',
    false,
    '送信サーバーの応答がありません（タイムアウト）',
  ),
  sendEntry(2, '2026/11/24 10:05', 'PO-2611-0027', true, ''),
  sendEntry(3, '2026/11/18 10:10', 'PO-2611-0021', true, ''),
  sendEntry(4, '2026/11/14 10:31', 'PO-2611-0019', true, ''),
  sendEntry(5, '2026/11/12 15:40', 'PO-2611-0017', true, ''),
  sendEntry(6, '2026/11/11 15:02', 'PO-2611-0014', true, ''),
  sendEntry(7, '2026/11/06 10:12', 'PO-2611-0009', true, ''),
]
let nextLogId = 8
let nextOrderSeq = 35

function sendEntry(
  id: number,
  at: string,
  orderNo: string,
  ok: boolean,
  error: string,
): StoredSendLog {
  const target = orders.find((o) => o.no === orderNo)
  return {
    id,
    at,
    orderNo,
    warehouseName: warehouses.find((w) => w.id === target?.warehouseId)?.name ?? '',
    fileName: `order_${orderNo}.csv`,
    lineCount: target?.lines.length ?? 0,
    csvText: target ? csvOf(target) : '',
    ok,
    error,
  }
}

// ----- helpers -----

function csvField(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csvOf(o: Order): string {
  const w = warehouses.find((x) => x.id === o.warehouseId)
  const header = [
    '発注番号',
    '行番号',
    '発注日',
    '得意先コード',
    '届け先コード',
    '届け先名',
    '納品希望日',
    '品目コード',
    '品名',
    '数量',
    '単位',
    '単価',
    '金額',
    '申請倉庫',
    '備考',
  ]
  const rows = o.lines.flatMap((line, index) => {
    const it = items.find((x) => x.code === line.code)
    if (!it || !w) return []
    return [
      [
        o.no,
        index + 1,
        o.decided || '2026/11/26',
        CUSTOMER_CODE,
        w.destinationCode,
        w.name,
        o.due.replace(/-/g, '/'),
        it.code,
        it.name,
        line.qty,
        it.unit,
        it.price,
        Math.round(it.price * line.qty),
        w.name,
        o.note,
      ]
        .map(csvField)
        .join(','),
    ]
  })
  return [header.join(','), ...rows].join('\r\n') + '\r\n'
}

function nowStamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Date and time with the year, e.g. 2026/11/26 08:42. */
function fullStamp(): string {
  const d = new Date()
  const pad = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function todayDecided(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

/** Name as written in the history: warehouse accounts show their site, approvers and admins their name. */
function displayName(a: StoredAccount): string {
  return a.role === 'warehouse' ? a.label : a.person
}

function toUser(a: StoredAccount): User {
  return {
    id: a.id,
    person: a.person,
    role: a.role,
    warehouseId: a.warehouseId,
    label: a.label,
    mail: a.mailAddress,
    mustChangePassword: !a.passwordSet,
  }
}

/** A random temporary password for the mock (the real server makes its own). */
function tempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  return Array.from(
    { length: 12 },
    () => alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join('')
}

function isCsvSent(no: string): boolean {
  const latest = sendLog.filter((e) => e.orderNo === no)
  return latest.length > 0 && latest.some((e) => e.ok)
}

function withCsvState(o: Order): Order {
  return { ...o, csvSent: isCsvSent(o.no) }
}

function approveNow(target: Order, actor: StoredAccount, selfApprove: boolean): void {
  const stamp = nowStamp()
  target.status = '決裁済'
  target.decided = todayDecided()
  if (selfApprove) target.selfApproved = true
  target.history.push(h(stamp, selfApprove ? '決裁（代理・即決裁）' : '決裁', displayName(actor)))
  notifyApproval(target)
  const w = warehouses.find((x) => x.id === target.warehouseId)
  sendLog.unshift({
    id: nextLogId++,
    at: fullStamp(),
    orderNo: target.no,
    warehouseName: w?.name ?? '',
    fileName: `order_${target.no}.csv`,
    lineCount: target.lines.length,
    csvText: csvOf(target),
    ok: true,
    error: '',
  })
}

// Starting data, copied at startup so a reset can restore it.
const pristine = structuredClone({ items, warehouses, accounts, orders, sendLog, outbox })

function restoreSampleData(): void {
  items.splice(0, items.length, ...structuredClone(pristine.items))
  warehouses.splice(0, warehouses.length, ...structuredClone(pristine.warehouses))
  accounts.splice(0, accounts.length, ...structuredClone(pristine.accounts))
  orders.splice(0, orders.length, ...structuredClone(pristine.orders))
  sendLog.splice(0, sendLog.length, ...structuredClone(pristine.sendLog))
  outbox.splice(0, outbox.length, ...structuredClone(pristine.outbox))
  nextMailId = pristine.outbox.length + 1
  nextLogId = pristine.sendLog.length + 1
  nextOrderSeq = 35
  sessions.clear()
  failedLogins.clear()
}

// ----- session and request helpers -----

const sessions = new Map<string, string>() // session id -> account id
const failedLogins = new Map<string, number>()
const pendingCodes = new Map<string, string>() // account id -> code sent (demo accepts any 6 digits)

function sessionIdFrom(req: MockRequest): string | null {
  const cookie = req.cookie
  const match = cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  return match ? match.slice(SESSION_COOKIE.length + 1) : null
}

function currentAccount(req: MockRequest): StoredAccount | null {
  const id = sessionIdFrom(req)
  const accountId = id ? sessions.get(id) : undefined
  return accountId ? (accounts.find((a) => a.id === accountId) ?? null) : null
}

function startSession(res: MockResponse, accountId: string): void {
  const id = crypto.randomUUID()
  sessions.set(id, accountId)
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax`)
  const account = accounts.find((a) => a.id === accountId)
  if (account) account.lastLogin = nowStamp()
}

function send(res: MockResponse, status: number, body?: unknown): void {
  res.statusCode = status
  if (body === undefined) {
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function readBody(req: MockRequest): Promise<Record<string, unknown>> {
  try {
    return Promise.resolve(
      req.bodyText ? (JSON.parse(req.bodyText) as Record<string, unknown>) : {},
    )
  } catch {
    return Promise.resolve({})
  }
}

function canSeeOrder(account: StoredAccount, o: Order): boolean {
  if (account.role === 'warehouse')
    return o.warehouseId === account.warehouseId || o.ownerId === account.id
  return true
}

function nextOrderNo(): string {
  return `PO-2611-00${nextOrderSeq++}`
}

function validLines(input: unknown): OrderLine[] {
  if (!Array.isArray(input)) return []
  return input
    .map((x) => x as { code?: unknown; qty?: unknown })
    .filter((x) => typeof x.code === 'string' && Number(x.qty) > 0)
    .map((x) => ({ code: String(x.code), qty: Number(x.qty) }))
}

/** A line problem as a code the app translates, with the values it needs. */
type Problem = { code: string; params?: Record<string, string | number> }

function lineProblem(line: OrderLine): Problem | null {
  const it = items.find((x) => x.code === line.code)
  if (!it) return { code: 'itemRequired' }
  if (!Number.isInteger(line.qty) || line.qty <= 0) return { code: 'qtyInvalid' }
  if (line.qty % it.lot !== 0)
    return { code: 'lotMultiple', params: { lot: it.lot, unit: it.unit } }
  return null
}

function problemBody(problem: Problem): {
  detail: string
  code: string
  params?: Record<string, string | number>
} {
  return { detail: problem.code, code: problem.code, params: problem.params }
}

// ----- the plugin -----

/**
 * Handles one /api request. `req.url` must be the path without the /api prefix
 * (Vite's middleware strips it; the standalone demo server strips it too).
 */
async function routeMockRequest(req: MockRequest, res: MockResponse): Promise<void> {
  const url = new URL(req.url, 'http://mock.local')
  // Paths are matched with a trailing slash, like the Django API routes.
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`
  const method = req.method.toUpperCase()
  const account = currentAccount(req)
  const body = method === 'GET' ? {} : await readBody(req)

  // Test helper: restore the sample data and sign everyone out.
  if (method === 'POST' && path === '/__mock/reset/') {
    restoreSampleData()
    return send(res, 204)
  }

  // Auth
  if (method === 'GET' && path === '/auth/me/') {
    return account ? send(res, 200, toUser(account)) : send(res, 401, { detail: 'Not logged in.' })
  }
  if (method === 'GET' && path === '/auth/demo-accounts/') {
    return send(
      res,
      200,
      accounts.map((a) => ({ ...toUser(a), status: a.status })),
    )
  }
  if (method === 'POST' && path === '/auth/login/') {
    const username = String(body.username ?? '')
    const password = String(body.password ?? '')
    const a = accounts.find((x) => x.id === username)
    if (!a) return send(res, 401, { detail: 'Invalid.', code: 'login.invalid' })
    if (a.status === '停止') return send(res, 403, { detail: 'Stopped.', code: 'login.stopped' })
    if (a.status === 'ロック中') return send(res, 423, { detail: 'Locked.', code: 'login.locked' })
    if (password === 'x' || password === '') {
      const n = (failedLogins.get(a.id) ?? 0) + 1
      failedLogins.set(a.id, n)
      if (n >= 5) {
        a.status = 'ロック中'
        failedLogins.delete(a.id)
        return send(res, 423, { detail: 'Locked.', code: 'login.locked' })
      }
      return send(res, 401, { detail: 'Wrong.', code: 'login.invalid', left: 5 - n })
    }
    failedLogins.delete(a.id)
    if (a.role === 'warehouse') {
      startSession(res, a.id)
      return send(res, 200, { status: 'signed-in', user: toUser(a) })
    }
    pendingCodes.set(a.id, '000000')
    return send(res, 200, { status: 'code-sent', user: toUser(a) })
  }
  if (method === 'POST' && path === '/auth/verify-code/') {
    const a = accounts.find((x) => x.id === String(body.username ?? ''))
    const code = String(body.code ?? '')
    if (!a || !/^\d{6}$/.test(code))
      return send(res, 401, { detail: 'Wrong code.', code: 'login.code_invalid' })
    startSession(res, a.id)
    return send(res, 200, toUser(a))
  }
  if (method === 'POST' && path === '/auth/demo-login/') {
    const a = accounts.find((x) => x.id === String(body.username ?? ''))
    if (!a || a.status !== '有効') return send(res, 404, { detail: 'Not found.' })
    startSession(res, a.id)
    return send(res, 200, toUser(a))
  }
  if (method === 'POST' && path === '/auth/logout/') {
    const id = sessionIdFrom(req)
    if (id) sessions.delete(id)
    res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; Max-Age=0`)
    return send(res, 204)
  }

  if (!account) return send(res, 401, { detail: 'Not logged in.' })

  if (method === 'POST' && path === '/auth/change-password/') {
    const current = String(body.current ?? '')
    const next = String(body.next ?? '')
    if (current !== account.password)
      return send(res, 422, {
        detail: 'The current password is not correct.',
        field: 'current',
        code: 'password.current_wrong',
      })
    if (next.length < 8)
      return send(res, 422, {
        detail: 'Use at least 8 characters.',
        field: 'next',
        code: 'password.too_short',
      })
    if (next === current)
      return send(res, 422, {
        detail: 'Choose a password different from the current one.',
        field: 'next',
        code: 'password.same_as_current',
      })
    account.password = next
    account.passwordSet = true
    return send(res, 204)
  }

  // Masters (read: everyone; write: admin)
  if (method === 'GET' && path === '/items/') return send(res, 200, items)
  if (method === 'GET' && path === '/warehouses/') return send(res, 200, warehouses)
  if (
    (method === 'POST' && path === '/items/') ||
    (method === 'PUT' && path.startsWith('/items/'))
  ) {
    if (account.role !== 'admin') return send(res, 403, { detail: 'Forbidden.' })
    const code = method === 'PUT' ? decodeURIComponent(path.split('/')[2]) : String(body.code ?? '')
    const incoming = body as unknown as Item
    const existing = items.find((x) => x.code === code)
    if (method === 'POST' && existing) return send(res, 422, { detail: 'Duplicate code.' })
    if (existing) Object.assign(existing, { ...incoming, code })
    else items.push({ ...incoming, code })
    return send(
      res,
      200,
      items.find((x) => x.code === code),
    )
  }
  if (
    (method === 'POST' && path === '/warehouses/') ||
    (method === 'PUT' && path.startsWith('/warehouses/'))
  ) {
    if (account.role !== 'admin') return send(res, 403, { detail: 'Forbidden.' })
    const incoming = body as unknown as Warehouse
    if (method === 'POST') {
      const id = `W${String(warehouses.length + 1).padStart(2, '0')}`
      warehouses.push({ ...incoming, id })
      return send(
        res,
        200,
        warehouses.find((x) => x.id === id),
      )
    }
    const id = path.split('/')[2]
    const existing = warehouses.find((x) => x.id === id)
    if (!existing) return send(res, 404, { detail: 'Not found.' })
    Object.assign(existing, { ...incoming, id })
    return send(res, 200, existing)
  }

  // Accounts (admin)
  if (path.startsWith('/accounts/') || path === '/accounts/') {
    if (account.role !== 'admin') return send(res, 403, { detail: 'Forbidden.' })
    if (method === 'GET' && path === '/accounts/') {
      return send(
        res,
        200,
        accounts.map((a) => ({
          id: a.id,
          person: a.person,
          role: a.role,
          warehouseId: a.warehouseId,
          mail: a.mail,
          lastLogin: a.lastLogin,
          passwordSet: a.passwordSet,
          status: a.status,
        })),
      )
    }
    if (method === 'POST' && path === '/accounts/') {
      const id = String(body.id ?? '')
      if (accounts.some((x) => x.id === id)) return send(res, 422, { detail: 'Taken.' })
      const created = acct(
        id,
        body.role as Role,
        (body.warehouseId as string) ?? null,
        String(body.person ?? ''),
        String(body.mail ?? ''),
        '―',
      )
      created.status = (body.status as Account['status']) ?? '有効'
      created.passwordSet = false
      accounts.push(created)
      return send(res, 200, { ...created, temporaryPassword: tempPassword() })
    }
    const parts = path.split('/')
    const id = decodeURIComponent(parts[2] ?? '')
    const target = accounts.find((x) => x.id === id)
    if (!target) return send(res, 404, { detail: 'Not found.' })
    if (method === 'POST' && parts[3] === 'reset-password') {
      target.passwordSet = false
      return send(res, 200, { ...target, temporaryPassword: tempPassword() })
    }
    if (method === 'POST' && parts[3] === 'unlock') {
      target.status = '有効'
      failedLogins.delete(target.id)
      return send(res, 200, target)
    }
    if (method === 'PUT') {
      if (target.id === account.id && (body.status === '停止' || body.role !== account.role)) {
        return send(res, 422, { detail: 'Own account cannot be stopped or re-roled.' })
      }
      Object.assign(target, {
        person: String(body.person ?? target.person),
        role: (body.role as Role) ?? target.role,
        warehouseId: body.role === 'warehouse' ? ((body.warehouseId as string) ?? null) : null,
        mailAddress: String(body.mail ?? target.mailAddress),
        mail: String(body.mail ?? target.mail),
        status: (body.status as Account['status']) ?? target.status,
      })
      Object.assign(target, {
        label:
          target.role === 'warehouse'
            ? `${warehouses.find((w) => w.id === target.warehouseId)?.name ?? ''} ${target.person}`
            : target.role === 'approver'
              ? `${target.person}（承認者）`
              : target.person,
      })
      return send(res, 200, { ...target, password: undefined })
    }
  }

  // Orders
  if (method === 'GET' && path === '/orders/') {
    const scope = url.searchParams.get('scope')
    const mine = (o: Order) => o.warehouseId === account.warehouseId || o.ownerId === account.id
    let list: Order[] = orders
    if (scope === 'mine')
      list = orders.filter(
        (o) =>
          account.role === 'warehouse' &&
          mine(o) &&
          (o.status === '進行中' || o.status === '差し戻し'),
      )
    if (scope === 'drafts')
      list = orders.filter(
        (o) => account.role === 'warehouse' && o.status === '下書き' && o.ownerId === account.id,
      )
    if (scope === 'latest')
      list = orders.filter(
        (o) =>
          account.role === 'warehouse' && mine(o) && (o.status === '決裁済' || o.status === '却下'),
      )
    if (scope === 'pending')
      list = orders.filter((o) => account.role === 'approver' && o.status === '進行中')
    if (scope === 'received')
      list = orders.filter((o) => account.role === 'approver' && o.status !== '下書き')
    if (scope === 'mine' || scope === 'drafts' || scope === 'latest') {
      if (account.role !== 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    }
    if (scope === 'pending' || scope === 'received') {
      if (account.role !== 'approver') return send(res, 403, { detail: 'Forbidden.' })
    }
    return send(res, 200, list.map(withCsvState))
  }
  // CR-9: only the requester cancels an order that is not yet approved.
  const cancelRoute = /^\/orders\/([^/]+)\/cancel\/$/.exec(path)
  if (method === 'POST' && cancelRoute) {
    if (account.role !== 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    const target = orders.find((o) => o.no === decodeURIComponent(cancelRoute[1]))
    if (!target) return send(res, 404, { detail: 'Not found.' })
    if (target.ownerId !== account.id)
      return send(res, 403, { detail: 'Only the requester can cancel.' })
    if (target.status !== '進行中' && target.status !== '差し戻し')
      return send(res, 422, { detail: 'order.not_cancellable', code: 'order.not_cancellable' })
    target.status = '取消'
    target.history.push(h(nowStamp(), '取消', displayName(account)))
    return send(res, 200, withCsvState(target))
  }
  if (method === 'POST' && path === '/orders/') {
    const lines = validLines(body.lines)
    const draft = body.draft !== false
    const proxy = body.proxy as { reason?: string; autoApprove?: boolean } | undefined
    if (proxy) {
      if (account.role !== 'approver') return send(res, 403, { detail: 'Forbidden.' })
      if (!String(proxy.reason ?? '').trim())
        return send(res, 422, {
          detail: 'reasonRequired',
          code: 'reasonRequired',
          field: 'reason',
        })
    } else if (account.role !== 'warehouse') {
      return send(res, 403, { detail: 'Forbidden.' })
    }
    const problem = lines.map(lineProblem).find(Boolean)
    if (problem && !draft) return send(res, 422, problemBody(problem))
    // The destination is chosen on the form (required); a proxy entry names its warehouse too.
    const warehouseId = String(body.warehouseId ?? '')
    if (!warehouses.some((w) => w.id === warehouseId))
      return send(res, 422, {
        detail: 'warehouseRequired',
        code: 'warehouseRequired',
        field: 'warehouseId',
      })
    const stamp = nowStamp()
    const created = order(
      nextOrderNo(),
      warehouseId,
      String(body.due ?? ''),
      stamp,
      draft ? '下書き' : '進行中',
      lines,
      account.id,
      {
        note: String(body.note ?? ''),
      },
    )
    created.ownerName = displayName(account)
    if (proxy) {
      created.proxy = true
      created.proxyReason = String(proxy.reason).trim()
      const wname = warehouses.find((w) => w.id === warehouseId)?.name ?? ''
      created.proxyNotice = `${stamp} ${wname} へメールで通知`
      created.history.push(
        h(stamp, '代理申請', `${account.person}（${wname}の代理）`, created.proxyReason),
      )
      created.history.push(h(stamp, '倉庫へ通知', 'システム', `${wname} へメール`))
      if (proxy.autoApprove && !draft) {
        orders.unshift(created)
        notifyWarehouse(
          created,
          `代理申請 ${created.no}`,
          `${warehouseNameOf(created)} の代理で ${created.no} が入力されました（理由: ${created.proxyReason}）。`,
        )
        approveNow(created, account, true)
        return send(res, 200, withCsvState(created))
      }
    } else if (!draft) {
      created.history.push(h(stamp, '申請', displayName(account)))
    }
    if (!draft) {
      notifyApprovers(created)
      if (proxy) {
        notifyWarehouse(
          created,
          `代理申請 ${created.no}`,
          `${warehouseNameOf(created)} の代理で ${created.no} が入力されました（理由: ${created.proxyReason}）。`,
        )
      }
    }
    orders.unshift(created)
    return send(res, 200, withCsvState(created))
  }
  if (path.startsWith('/orders/') && path !== '/orders/') {
    const parts = path.split('/')
    const no = decodeURIComponent(parts[2] ?? '')
    const target = orders.find((o) => o.no === no)
    if (!target || !canSeeOrder(account, target)) return send(res, 404, { detail: 'Not found.' })
    if (method === 'GET' && parts.length === 4 && parts[3] === '')
      return send(res, 200, withCsvState(target))
    if (method === 'GET' && parts.length === 3) return send(res, 200, withCsvState(target))
    if (method === 'DELETE') {
      if (account.role !== 'warehouse' || target.ownerId !== account.id)
        return send(res, 403, { detail: 'Only the owner can delete.' })
      if (target.status !== '下書き')
        return send(res, 422, { detail: 'Only drafts can be deleted.' })
      orders.splice(orders.indexOf(target), 1)
      return send(res, 204)
    }
    if (method === 'PUT') {
      if (account.role !== 'warehouse' || target.ownerId !== account.id)
        return send(res, 403, { detail: 'Only the owner can edit.' })
      if (target.status !== '下書き' && target.status !== '差し戻し')
        return send(res, 422, { detail: 'This order cannot be edited.' })
      const lines = validLines(body.lines)
      const draft = body.draft !== false
      const problem = lines.map(lineProblem).find(Boolean)
      if (problem && !draft) return send(res, 422, problemBody(problem))
      target.lines = lines
      target.due = String(body.due ?? target.due)
      target.note = String(body.note ?? '')
      const stamp = nowStamp()
      if (draft) {
        target.status = target.status === '差し戻し' ? '差し戻し' : '下書き'
      } else {
        const resubmit = target.status === '差し戻し'
        target.status = '進行中'
        target.created = stamp
        if (resubmit) {
          target.round += 1
          target.history.push(h(stamp, '再申請', displayName(account)))
        } else {
          target.history.push(h(stamp, '申請', displayName(account)))
        }
        target.reason = ''
        notifyApprovers(target)
      }
      return send(res, 200, withCsvState(target))
    }
    return send(res, 404, { detail: 'Not found (mock).' })
  }

  // Approvals (approver only)
  if (method === 'POST' && path === '/approvals/approve/') {
    if (account.role !== 'approver')
      return send(res, 403, { detail: 'Only approvers can approve.' })
    const nos = Array.isArray(body.nos) ? (body.nos as string[]) : []
    const selfApprove = body.selfApprove === true
    const approved: Order[] = []
    for (const no of nos) {
      const target = orders.find((o) => o.no === no)
      if (target && target.status === '進行中') {
        approveNow(target, account, selfApprove && target.proxy)
        approved.push(withCsvState(target))
      }
    }
    return send(res, 200, approved)
  }
  // CR-5: the approver reduces quantities, or cancels a line (quantity 0). Reduce only; at least one line stays.
  const adjust = /^\/approvals\/([^/]+)\/adjust\/$/.exec(path)
  if (method === 'POST' && adjust) {
    if (account.role !== 'approver')
      return send(res, 403, { detail: 'Only approvers can change lines.' })
    const target = orders.find((o) => o.no === decodeURIComponent(adjust[1]))
    if (!target) return send(res, 404, { detail: 'Not found.' })
    if (target.status !== '進行中')
      return send(res, 422, { detail: 'order.not_decidable', code: 'order.not_decidable' })
    const changes = (Array.isArray(body.changes) ? body.changes : []) as Array<{
      line: number
      qty: number
    }>
    if (changes.length === 0)
      return send(res, 422, { detail: 'adjustNothingToChange', code: 'adjustNothingToChange' })
    const cancelled = new Set<number>()
    const parts: string[] = []
    for (const c of changes) {
      const idx = Number(c.line) - 1
      const line = target.lines[idx]
      if (!line) return send(res, 422, { detail: 'adjustLineNotFound', code: 'adjustLineNotFound' })
      const qty = Number(c.qty)
      if (!Number.isInteger(qty) || qty < 0)
        return send(res, 422, { detail: 'qtyInvalid', code: 'qtyInvalid' })
      const it = items.find((x) => x.code === line.code)
      if (qty > 0 && it && qty % it.lot !== 0)
        return send(res, 422, {
          detail: 'lotMultiple',
          code: 'lotMultiple',
          params: { lot: it.lot, unit: it.unit },
        })
      if (qty === 0) cancelled.add(idx)
      parts.push(
        qty === 0
          ? `${idx + 1}行目 ${line.code} 取消`
          : `${idx + 1}行目 ${line.code} ${line.qty} → ${qty}`,
      )
    }
    if (cancelled.size >= target.lines.length)
      return send(res, 422, { detail: 'adjustNoLinesLeft', code: 'adjustNoLinesLeft' })
    for (const c of changes) {
      const idx = Number(c.line) - 1
      if (Number(c.qty) > 0) target.lines[idx] = { ...target.lines[idx], qty: Number(c.qty) }
    }
    target.lines = target.lines.filter((_, i) => !cancelled.has(i))
    target.history.push(h(nowStamp(), 'adjusted', displayName(account), parts.join('; ')))
    notifyOwner(target, `${target.no}: 数量を変更しました`, parts.join('; '))
    return send(res, 200, withCsvState(target))
  }
  const decision = /^\/approvals\/([^/]+)\/(return|reject)\/$/.exec(path)
  if (method === 'POST' && decision) {
    if (account.role !== 'approver') return send(res, 403, { detail: 'Only approvers can decide.' })
    const target = orders.find((o) => o.no === decodeURIComponent(decision[1]))
    if (!target) return send(res, 404, { detail: 'Not found.' })
    const reason = String(body.reason ?? '').trim()
    // CR-4: a return reason is optional; a rejection reason is required.
    if (!reason && decision[2] === 'reject')
      return send(res, 422, {
        detail: 'decisionReasonRequired',
        code: 'decisionReasonRequired',
        field: 'reason',
      })
    target.status = decision[2] === 'return' ? '差し戻し' : '却下'
    target.reason = reason
    target.history.push(h(nowStamp(), target.status, displayName(account), reason))
    notifyDecision(
      target,
      `${target.status === '差し戻し' ? '差し戻し' : '却下'} ${target.no}`,
      `${target.no} は${target.status === '差し戻し' ? '差し戻されました' : '却下されました'}（理由: ${reason}）。`,
    )
    return send(res, 200, withCsvState(target))
  }

  // Send log (approver and admin)
  if (method === 'GET' && path === '/mail/outbox/') {
    const mine =
      account.role === 'admin' ? outbox : outbox.filter((m) => m.to === account.mailAddress)
    return send(res, 200, mine)
  }
  if (path === '/sendlog/' && method === 'GET') {
    if (account.role === 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    return send(res, 200, sendLog.map(listedEntry))
  }
  const csv = /^\/sendlog\/(\d+)\/csv\/$/.exec(path)
  if (method === 'GET' && csv) {
    if (account.role === 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    const found = sendLog.find((e) => e.id === Number(csv[1]))
    if (!found) return send(res, 404, { detail: 'Not found.', code: 'send.copy_not_found' })
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.end(found.csvText)
    return
  }
  const retry = /^\/sendlog\/(\d+)\/retry\/$/.exec(path)
  if (method === 'POST' && retry) {
    if (account.role === 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    const source = sendLog.find((e) => e.id === Number(retry[1]))
    if (!source) return send(res, 404, { detail: 'Not found.' })
    const entry: StoredSendLog = {
      ...source,
      id: nextLogId++,
      at: fullStamp(),
      ok: true,
      error: '',
    }
    sendLog.unshift(entry)
    return send(res, 200, listedEntry(entry))
  }

  // Billing (approver and admin)
  if (method === 'GET' && path === '/billing/') {
    if (account.role === 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    const month = url.searchParams.get('month') ?? '2026-11'
    const prefix = month.replace('-', '/')
    const rows = warehouses.map((w) => {
      const mine = orders.filter(
        (o) => o.warehouseId === w.id && o.status === '決裁済' && o.decided.startsWith(prefix),
      )
      const material = mine.reduce(
        (sum, o) =>
          sum +
          o.lines.reduce(
            (s, line) =>
              s + Math.round((items.find((x) => x.code === line.code)?.price ?? 0) * line.qty),
            0,
          ),
        0,
      )
      return {
        warehouseId: w.id,
        warehouseName: w.name,
        destinationCode: w.destinationCode,
        orderCount: mine.length,
        selfApprovedCount: mine.filter((o) => o.selfApproved).length,
        materialAmount: material,
        shippingAmount: mine.length * w.shippingFee,
      }
    })
    return send(res, 200, { month, rows })
  }

  // Reconciliation (CR-13): one row per order line, by submission month, warehouse and status.
  if (method === 'GET' && path === '/reconciliation/') {
    if (account.role === 'warehouse') return send(res, 403, { detail: 'Forbidden.' })
    const from = url.searchParams.get('from') ?? '2026-11'
    const to = url.searchParams.get('to') ?? from
    const warehouse = url.searchParams.get('warehouse') ?? ''
    const statuses = (url.searchParams.get('status') ?? '').split(',').filter(Boolean)
    // Sample orders show their submission as "MM/DD HH:mm" (no year); the sample year is 2026.
    const submittedOn = (o: Order): string => {
      const m = /^(\d{2})\/(\d{2})/.exec(o.created)
      return m ? `2026-${m[1]}-${m[2]}` : o.created
    }
    const rows = orders
      .filter((o) => o.status !== '下書き')
      .filter((o) => submittedOn(o).slice(0, 7) >= from && submittedOn(o).slice(0, 7) <= to)
      .filter((o) => !warehouse || o.warehouseId === warehouse)
      .filter((o) => statuses.length === 0 || statuses.includes(o.status))
      .flatMap((o) => {
        const w = warehouses.find((x) => x.id === o.warehouseId)
        return o.lines.flatMap((line, index) => {
          const it = items.find((x) => x.code === line.code)
          if (!it || !w) return []
          return [
            {
              orderNo: o.no,
              warehouseCode: w.id,
              warehouseName: w.name,
              destinationCode: w.destinationCode,
              submittedDate: submittedOn(o),
              decidedDate: o.decided,
              dueDate: o.due,
              status: o.status,
              proxy: o.proxy,
              selfApproved: o.selfApproved,
              lineNo: index + 1,
              itemCode: it.code,
              itemName: it.name,
              unit: it.unit,
              quantity: line.qty,
              unitPrice: it.price,
              amount: Math.round(it.price * line.qty),
            },
          ]
        })
      })
      .sort((a, b) => a.orderNo.localeCompare(b.orderNo) || a.lineNo - b.lineNo)
    return send(res, 200, rows)
  }
}

// ----- saved demo state -----
// The demo keeps its data in this browser's local storage, so a reload or a second tab
// in the same browser sees the same orders, mail and sign-ins. Other computers start from
// the sample data.

const STORAGE_KEY = 'tenso.demo.state.v1'

type SavedState = {
  items: Item[]
  warehouses: Warehouse[]
  accounts: StoredAccount[]
  orders: Order[]
  sendLog: StoredSendLog[]
  outbox: MailMessage[]
  nextMailId: number
  nextLogId: number
  nextOrderSeq: number
  sessions: [string, string][]
  failedLogins: [string, number][]
}

function savedStorage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

function saveState(): void {
  const storage = savedStorage()
  if (!storage) return
  const state: SavedState = {
    items,
    warehouses,
    accounts,
    orders,
    sendLog,
    outbox,
    nextMailId,
    nextLogId,
    nextOrderSeq,
    sessions: [...sessions],
    failedLogins: [...failedLogins],
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or blocked: the demo keeps working in memory for this visit.
  }
}

function loadState(): void {
  const storage = savedStorage()
  if (!storage) return
  let saved: SavedState
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return
    saved = JSON.parse(raw) as SavedState
  } catch {
    return // Unreadable: start from the sample data.
  }
  items.splice(0, items.length, ...saved.items)
  warehouses.splice(0, warehouses.length, ...saved.warehouses)
  accounts.splice(0, accounts.length, ...saved.accounts)
  orders.splice(0, orders.length, ...saved.orders)
  sendLog.splice(0, sendLog.length, ...saved.sendLog)
  outbox.splice(0, outbox.length, ...saved.outbox)
  nextMailId = saved.nextMailId
  nextLogId = saved.nextLogId
  nextOrderSeq = saved.nextOrderSeq
  sessions.clear()
  for (const [id, accountId] of saved.sessions) sessions.set(id, accountId)
  failedLogins.clear()
  for (const [login, count] of saved.failedLogins) failedLogins.set(login, count)
}

loadState()

/** Handles one demo request, then saves any change so the next page load sees it. */
export async function handleMockRequest(req: MockRequest, res: MockResponse): Promise<void> {
  await routeMockRequest(req, res)
  if (req.method.toUpperCase() !== 'GET') saveState()
}
