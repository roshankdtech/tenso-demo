import { ApiError } from '@/api'

type Translate = (key: string, params?: Record<string, string | number>) => string

/**
 * Turns an error into a message for the user.
 * A code from the server (for example 'order.not_decidable') is shown first when the translation
 * files have a message for it. Otherwise the HTTP status picks a general message. For validation
 * errors (422) the server's own message is shown as it is sent; a code with no message is never shown raw.
 */
export function describeError(err: unknown, t: Translate, fallbackKey: string): string {
  if (!(err instanceof ApiError)) return t(fallbackKey)

  if (err.code) {
    const key = `serverErrors.${err.code}`
    const message = t(key, err.params ?? {})
    // vue-i18n returns the key itself when there is no translation.
    if (message !== key) return message
  }

  switch (err.status) {
    case 0:
      return t('errors.network')
    case 401:
      return t('errors.session')
    case 403:
      return t('errors.forbidden')
    case 404:
      return t('errors.notFound')
    case 422:
      if (err.code) return t('errors.invalid')
      return err.message || t('errors.invalid')
  }
  return err.status >= 500 ? t('errors.server') : t(fallbackKey)
}
