'use client'

import { useState, useCallback } from 'react'

interface UseTurnstileReturn {
  token: string | null
  /** Spread directly onto <TurnstileWidget /> */
  widgetProps: {
    onSuccess: (token: string) => void
    onExpire: () => void
    onError: () => void
  }
  /** Call on submit error to force re-verification */
  reset: () => void
}

export function useTurnstile(): UseTurnstileReturn {
  const [token, setToken] = useState<string | null>(null)

  const reset = useCallback(() => setToken(null), [])

  const widgetProps = {
    onSuccess: setToken,
    onExpire: reset,
    onError: reset,
  }

  return { token, widgetProps, reset }
}
