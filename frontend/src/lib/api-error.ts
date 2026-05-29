import { ApiError } from '@/lib/api'
import { getErrorKey } from '@/lib/error-messages'
import { translations } from '@/lib/translations'

/**
 * Extract a human-readable Vietnamese error message from any thrown value.
 *
 * Priority:
 *   1. ApiError.errorCode  → translations['vi'][getErrorKey(code)]
 *   2. AxiosError detail   → string from response body (FastAPI validation detail)
 *   3. Error.message       → raw message
 *   4. fallback            → provided fallback string
 */
export function getApiErrorMessage(err: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  // ApiError — surfaced by api.ts interceptors; carries errorCode from StandardResponse envelope
  if (err instanceof Error && 'errorCode' in err) {
    const apiErr = err as ApiError
    if (apiErr.errorCode != null) {
      const key = getErrorKey(apiErr.errorCode)
      return translations['vi'][key] ?? fallback
    }
    // ApiError but no errorCode — fall through to message
    return apiErr.message || fallback
  }

  // AxiosError — HTTP-level errors (4xx/5xx not wrapped in StandardResponse)
  // e.g. 422 Unprocessable Entity from FastAPI validation, 429 Rate Limit, 403 Turnstile
  if (isAxiosLike(err)) {
    const body = err.response?.data
    // StandardResponse envelope with message
    if (body?.message && typeof body.message === 'string') return body.message
    // FastAPI validation detail: string
    if (typeof body?.detail === 'string') return body.detail
    // FastAPI validation detail: array [{msg, loc, type}]
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      return String(body.detail[0].msg)
    }
    return fallback
  }

  if (err instanceof Error) return err.message || fallback

  return fallback
}

// Narrow to AxiosError shape without importing axios (avoids circular deps)
interface AxiosLike {
  response?: {
    data?: {
      message?: string
      detail?: string | Array<{ msg?: string }>
      error_code?: number | null
    }
  }
}

function isAxiosLike(err: unknown): err is AxiosLike {
  return (
    typeof err === 'object' &&
    err !== null &&
    'response' in err
  )
}
