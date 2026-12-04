import { FunctionsHttpError } from '@supabase/supabase-js'
import type { PostgrestError } from '@supabase/supabase-js'
import { ApiError } from '../client'

/**
 * A database error. RAISE EXCEPTION 'code' arrives as the message with SQLSTATE P0001, and the
 * screens translate the code (src/i18n/errors.ts), so the code is passed on unchanged.
 */
export function fromDb(error: PostgrestError): ApiError {
  if (error.code === 'P0001') return new ApiError(422, error.message, null, error.message)
  if (error.code === '42501') return new ApiError(403, error.message)
  if (error.code === 'PGRST301' || error.code === 'PGRST302')
    return new ApiError(401, error.message)
  return new ApiError(500, error.message)
}

/** An Edge Function error: the status and the body's error code (for example 'login.invalid'). */
export async function fromFunction(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    const body = (await error.context.json().catch(() => ({}))) as {
      error?: string
      tries_left?: number
    }
    const code = body.error ?? null
    const left = typeof body.tries_left === 'number' ? body.tries_left : null
    return new ApiError(error.context.status, code ?? '', null, code, left)
  }
  // Network failure or a request that never reached the function.
  return new ApiError(0, '')
}

/** For a screen action that is not connected to the backend yet (see BE-12.1 notes). */
export function notConnected(): ApiError {
  return new ApiError(501, 'Not connected yet', null, 'notConnected')
}
