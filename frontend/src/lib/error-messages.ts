/**
 * Maps backend integer error_code values to translation keys.
 * Use with `t(getErrorKey(errorCode))` from useLanguage().
 *
 * Error code ranges:
 *   2000–2999  Success but empty / no data
 *   4000–4999  Client / business logic errors
 *   5000–5999  Server errors
 */

export const ERROR_KEYS: Record<number, string> = {
  2000: 'error.emptyResult',

  4001: 'error.authInvalid',
  4002: 'error.authLocked',
  4003: 'error.authInactive',
  4004: 'error.authTokenInvalid',

  4010: 'error.permDenied',

  4020: 'error.userExists',
  4021: 'error.emailExists',
  4022: 'error.licenseExists',

  4030: 'error.validation',
  4031: 'error.passComplexity',
  4032: 'error.passIncorrect',
  4033: 'error.resetTokenBad',

  4040: 'error.appointmentConflict',
  4041: 'error.cannotSelfDelete',
  4042: 'error.invalidBillOp',
  4043: 'error.leadCreateFail',
  4045: 'error.stockInsufficient',
  4046: 'error.stockBatchHasMovements',
  4047: 'error.stockExpiredBatch',

  5000: 'error.serverError',
}

const FALLBACK_KEY = 'error.unknown'

export function getErrorKey(errorCode: number | null | undefined): string {
  if (errorCode == null) return FALLBACK_KEY
  return ERROR_KEYS[errorCode] ?? FALLBACK_KEY
}
