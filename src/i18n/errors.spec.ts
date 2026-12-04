import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api'
import { describeError } from './errors'
import { en } from './en'
import { ja } from './ja'

// Returns the key itself, so each test shows which message was chosen.
const t = (key: string) => key

// Looks the key up in the English messages, as vue-i18n does (dots are path separators).
const translateFromEn = (key: string, params: Record<string, string | number> = {}): string => {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en)
  if (typeof value !== 'string') return key
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''))
}

function leafKeys(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([name, child]) =>
    leafKeys(child, prefix ? `${prefix}.${name}` : name),
  )
}

describe('describeError', () => {
  it('uses the network message when the server cannot be reached', () => {
    expect(describeError(new ApiError(0, ''), t, 'fallback')).toBe('errors.network')
  })

  it('uses the session message on 401 and the permission message on 403', () => {
    expect(describeError(new ApiError(401, ''), t, 'fallback')).toBe('errors.session')
    expect(describeError(new ApiError(403, ''), t, 'fallback')).toBe('errors.forbidden')
  })

  it('shows the server text for validation errors', () => {
    expect(describeError(new ApiError(422, 'Too small'), t, 'fallback')).toBe('Too small')
  })

  it('falls back to a generic validation message when the server sends no text', () => {
    expect(describeError(new ApiError(422, ''), t, 'fallback')).toBe('errors.invalid')
  })

  it('uses the server-error message for 5xx responses', () => {
    expect(describeError(new ApiError(503, ''), t, 'fallback')).toBe('errors.server')
  })

  it('uses the given fallback for other API errors and for non-API errors', () => {
    expect(describeError(new ApiError(400, ''), t, 'my.fallback')).toBe('my.fallback')
    expect(describeError(new Error('boom'), t, 'my.fallback')).toBe('my.fallback')
  })

  it('shows the translation for a server code before the status message', () => {
    const err = new ApiError(500, '', null, 'order.not_decidable')
    expect(describeError(err, translateFromEn, 'fallback')).toBe(
      en.serverErrors.order.not_decidable,
    )
  })

  it('fills in the parameters sent with a code', () => {
    const err = new ApiError(422, '', null, 'lotMultiple', null, { lot: 1000, unit: 'pcs' })
    expect(describeError(err, translateFromEn, 'fallback')).toBe('Enter a multiple of 1000 pcs')
  })

  it('shows the generic validation message for a code with no translation, never the raw code', () => {
    const err = new ApiError(422, 'noSuchCode', null, 'noSuchCode')
    expect(describeError(err, translateFromEn, 'fallback')).toBe(en.errors.invalid)
  })

  it('uses the server-error message for an untranslated 5xx code', () => {
    const err = new ApiError(500, '', null, 'noSuchCode')
    expect(describeError(err, translateFromEn, 'fallback')).toBe(en.errors.server)
  })

  it('has the same server-error codes in English and Japanese', () => {
    expect(leafKeys(ja.serverErrors).sort()).toEqual(leafKeys(en.serverErrors).sort())
  })
})
