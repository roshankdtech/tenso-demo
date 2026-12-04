import { ApiError } from '../client'
import type { LoginResult } from '../auth'
import type { User } from '@/types'
import { db } from './client'
import { fromDb, fromFunction } from './errors'
import { one, roleOf } from './labels'

type SessionTokens = { access_token: string; refresh_token: string }
type SiteRef = { site_code: string; name: string }

async function startSession(tokens: SessionTokens): Promise<void> {
  const { error } = await db().auth.setSession(tokens)
  if (error) throw new ApiError(401, error.message)
}

/** The signed-in person, from their own profile (the database allows reading only that row). */
export async function fetchCurrentUser(): Promise<User> {
  const { data: sessionData } = await db().auth.getSession()
  const session = sessionData.session
  if (!session) throw new ApiError(401, '')
  const { data, error } = await db()
    .from('profiles')
    .select('login_id, person_name, role, email, password_set, site:sites(site_code, name)')
    .eq('id', session.user.id)
    .single()
  if (error) throw fromDb(error)
  const site = one(data.site as unknown as SiteRef | SiteRef[] | null)
  const person = data.person_name as string
  const role = roleOf(data.role as string)
  return {
    id: data.login_id as string,
    person,
    role,
    warehouseId: role === 'warehouse' ? (site?.site_code ?? null) : null,
    label: role === 'warehouse' && site ? `${site.name} ${person}` : person,
    mail: data.email as string,
    mustChangePassword: data.password_set === false,
  }
}

/** Step 1. Approvers and admins get a 6-digit code by email (step 2). */
export async function login(username: string, password: string): Promise<LoginResult> {
  const { data, error } = await db().functions.invoke('login', {
    body: { login_id: username, password },
  })
  if (error) throw await fromFunction(error)
  if (data?.step === 'code_required') {
    // The code step does not return the person's details; LoginView only needs the role.
    return {
      status: 'code-sent',
      user: {
        id: username,
        person: '',
        role: roleOf(data.role),
        warehouseId: null,
        label: '',
        mail: '',
        mustChangePassword: false,
      },
    }
  }
  await startSession(data.session)
  return { status: 'signed-in', user: await fetchCurrentUser() }
}

/** Step 2 for approvers and admins: the 6-digit code from the email. */
export async function verifyCode(username: string, code: string): Promise<User> {
  const { data, error } = await db().functions.invoke('login-verify', {
    body: { login_id: username, code },
  })
  if (error) throw await fromFunction(error)
  await startSession(data.session)
  return fetchCurrentUser()
}

/** Changes the signed-in person's password. The server checks the current one. */
export async function changePassword(current: string, next: string): Promise<void> {
  const { data, error } = await db().functions.invoke('change-password', {
    body: { current_password: current, new_password: next },
  })
  if (error) throw await fromFunction(error)
  // Setting a password ends the old sessions, so the browser keeps the new one the server returns.
  await startSession(data.session)
}

export async function logout(): Promise<void> {
  const { error } = await db().auth.signOut()
  if (error) throw new ApiError(0, error.message)
}
