import { execFileSync } from 'node:child_process'
import path from 'node:path'
import type { APIRequestContext, Page } from '@playwright/test'

export const PASSWORD = 'password'

/**
 * Browser tests against the local Supabase stack (BE-13.4): run with VITE_BACKEND=supabase and the
 * test keys in the environment (SUPABASE_TEST_SECRET_KEY, VITE_SUPABASE_URL). Local only.
 */
const SUPABASE = process.env.VITE_BACKEND === 'supabase'

/** Restore the starting data and log everyone out. Supabase mode resets the local database (about 20 seconds). */
export async function resetMock(request: APIRequestContext): Promise<void> {
  if (SUPABASE) {
    const backend = path.resolve(process.cwd(), '..', 'backend')
    execFileSync('npx', ['supabase', 'db', 'reset'], {
      cwd: backend,
      stdio: 'ignore',
      timeout: 300_000,
    })
    // A reset clears Vault, which the scheduled send job needs (its URL and service key).
    // Set them again from the local stack's own values; nothing is written to the project.
    const status = execFileSync('npx', ['supabase', 'status', '-o', 'env'], {
      cwd: backend,
      encoding: 'utf8',
    })
    const pick = (name: string): string =>
      (status.split('\n').find((l) => l.startsWith(`${name}=`)) ?? '')
        .split('=')
        .slice(1)
        .join('=')
        .replace(/"/g, '')
    const serviceKey = pick('SERVICE_ROLE_KEY') || pick('SECRET_KEY')
    execFileSync(
      'docker',
      [
        'exec',
        '-i',
        'supabase_db_backend',
        'psql',
        '-U',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
        '-f',
        '-',
      ],
      {
        input: `select vault.create_secret('http://supabase_kong_backend:8000', 'project_url');\nselect vault.create_secret('${serviceKey}', 'service_role_key');\n`,
        stdio: ['pipe', 'ignore', 'inherit'],
        timeout: 60_000,
      },
    )
    return
  }
  await request.post('/api/__mock/reset?seed=test')
}

/**
 * The 6-digit sign-in code. The mock accepts any 6 digits. Supabase mode reads the code from the
 * outbox table with the local service key (the mail itself is sent every two minutes).
 */
/** Time of the newest sign-in code in the outbox, taken before a sign-in starts. */
async function latestCodeTime(): Promise<string> {
  if (!SUPABASE) return ''
  const rows = await outboxRows('select=created_at&order=created_at.desc&limit=1')
  return rows[0]?.created_at ?? '1970-01-01T00:00:00Z'
}

async function outboxRows(query: string): Promise<Array<{ body?: string; created_at?: string }>> {
  const url = process.env.VITE_SUPABASE_URL ?? ''
  const key = process.env.SUPABASE_TEST_SECRET_KEY ?? ''
  const response = await fetch(`${url}/rest/v1/mail_outbox?subject=like.${encodeURIComponent('*サインイン*')}&${query}`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
  })
  return (await response.json()) as Array<{ body?: string; created_at?: string }>
}

/** The code from the first sign-in mail sent after `since` (so an older code is never used). */
async function signInCode(since: string): Promise<string> {
  if (!SUPABASE) return '123456'
  for (let attempt = 0; attempt < 20; attempt++) {
    const [row] = await outboxRows(
      `select=body&created_at=gt.${encodeURIComponent(since)}&order=created_at.desc&limit=1`,
    )
    const match = row?.body ? /認証コードは (\d{6})/.exec(row.body) : null
    if (match) return match[1]
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error('No sign-in code found in the outbox')
}

/** Picks the destination on a new warehouse request (required before saving or submitting). */
export async function chooseDestination(page: Page, code = 'W01'): Promise<void> {
  await page.locator('#destination-select').selectOption(code)
}

/** Adds the two sample items (DB-060, then LB-TH1) to a new warehouse request through the catalog. */
export async function addSampleLines(page: Page): Promise<void> {
  await page.locator('#catalog-add-DB-060').click()
  await page.locator('#catalog-add-LB-TH1').click()
}

/** Opens Settings in the header (Change password). */
export async function openUserMenu(page: Page): Promise<void> {
  await page.locator('#settings-button').click()
}

/** Logs out with the Log out button in the header. */
export async function logOut(page: Page): Promise<void> {
  await page.getByRole('banner').getByRole('button', { name: 'Log out' }).click()
}

/** Which role's login page a sample account uses. */
export function roleOf(username: string): 'warehouse' | 'approver' | 'admin' {
  if (username.startsWith('tenso')) return 'approver'
  if (username.startsWith('kumon')) return 'admin'
  return 'warehouse'
}

/**
 * Logs in through the real form. Approvers and admins also enter the email code (any 6 digits in the mock).
 * Warehouse accounts go straight in.
 */
export async function login(page: Page, username: string, password = PASSWORD): Promise<void> {
  await page.goto(`/login/${roleOf(username)}`)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  const since = await latestCodeTime()
  await page.getByRole('button', { name: 'Log in', exact: true }).click()

  if (roleOf(username) !== 'warehouse') {
    await page.locator('#otp-code').fill(await signInCode(since))
    await page.getByRole('button', { name: 'Confirm and log in' }).click()
  }
  // Wait until the app has moved on from the login page.
  await page.waitForURL((url) => !url.pathname.startsWith('/login'))
}
