'use client'

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import { authAPI } from '@/lib/api'
import { User } from '@/types/api'
import { Token } from '@/types'
import { getApiErrorMessage } from '@/lib/api-error'
import { ROUTES } from '@/lib/constants'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  login: (username: string, password: string, turnstileToken?: string) => Promise<Token>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
  clearError: () => void
}

const noop = () => {}
const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  login: async () => {
    throw new Error('AuthProvider is not mounted')
  },
  logout: async () => {},
  checkAuth: async () => {},
  clearError: noop,
})

/**
 * App-wide auth state. A single instance lives here (mounted once in the root
 * layout) so every `useAuth()` consumer shares the same resolved user and we
 * call `/auth/me` once per session instead of once per consumer.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,
  })

  const [hasCheckedAuth, setHasCheckedAuth] = useState(false)
  const router = useRouter()

  const setUser = useCallback((user: User | null) => {
    if (user) {
      localStorage.setItem('user_data', JSON.stringify(user))
    } else {
      localStorage.removeItem('user_data')
    }
  }, [])

  const checkAuth = useCallback(async () => {
    try {
      const token = localStorage.getItem('access_token')
      const userData = localStorage.getItem('user_data')

      if (!token || !userData) {
        setAuthState(prev => ({ ...prev, isLoading: false, isAuthenticated: false }))
        localStorage.clear() // Clear any partial auth state
        return
      }

      try {
        // Verify token is still valid with backend
        const user = await authAPI.getCurrentUser()

        setAuthState({
          user,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        })
      } catch (error) {
        // Token is invalid or expired
        console.error('Auth validation failed:', error)
        localStorage.clear()
        setAuthState({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: 'Authentication failed',
        })
      }
    } catch (error) {
      console.error('Auth check failed:', error)
      localStorage.clear()
      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: 'Authentication failed',
      })
    }
  }, [])

  // Check authentication once when the provider mounts.
  useEffect(() => {
    if (!hasCheckedAuth) {
      checkAuth()
      setHasCheckedAuth(true)
    }
  }, [hasCheckedAuth, checkAuth])

  const login = useCallback(
    async (username: string, password: string, turnstileToken?: string) => {
      try {
        // Clear any existing auth state before attempting login
        localStorage.clear()
        setAuthState(prev => ({ ...prev, isLoading: true, error: null }))

        const response = await authAPI.login({ username, password, turnstileToken })

        if (!response?.access_token || !response?.user) {
          console.error('Invalid login response:', response)
          throw new Error('Invalid login response')
        }

        // Store token and user data
        localStorage.setItem('access_token', response.access_token)
        setUser(response.user)

        setAuthState({
          user: response.user,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        })

        return response
      } catch (error: unknown) {
        console.error('Login error:', error)
        localStorage.clear()
        const errorMessage = getApiErrorMessage(error, 'Login failed')
        setAuthState(prev => ({
          ...prev,
          isLoading: false,
          error: errorMessage,
        }))
        throw error
      }
    },
    [setUser],
  )

  const logout = useCallback(async () => {
    try {
      await authAPI.logout()
    } catch (error) {
      console.error('Logout API call failed:', error)
    } finally {
      // Clear local storage regardless of API call success
      localStorage.removeItem('access_token')
      setUser(null)

      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      })

      router.replace(ROUTES.LOGIN)
    }
  }, [router, setUser])

  const clearError = useCallback(() => {
    setAuthState(prev => ({ ...prev, error: null }))
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        isAuthenticated: authState.isAuthenticated,
        isLoading: authState.isLoading,
        error: authState.error,
        login,
        logout,
        checkAuth,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
