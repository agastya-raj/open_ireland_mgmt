import { create } from 'zustand'
import type { User } from '../types/auth'
import * as authApi from '../api/endpoints/auth'

interface AuthState {
  user: User | null
  is_loading: boolean
  set_user: (user: User | null) => void
  set_loading: (loading: boolean) => void
  clear: () => void
  check_session: () => Promise<void>
  login: (username: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  is_loading: true,
  set_user: (user) => set({ user }),
  set_loading: (is_loading) => set({ is_loading }),
  clear: () => set({ user: null, is_loading: false }),

  check_session: async () => {
    set({ is_loading: true })
    try {
      const user = await authApi.getMe()
      set({ user, is_loading: false })
    } catch {
      set({ user: null, is_loading: false })
    }
  },

  login: async (username, password) => {
    const response = await authApi.login({ username, password })
    set({ user: response.user })
    return response.user
  },

  logout: async () => {
    try {
      await authApi.logout()
    } finally {
      set({ user: null })
    }
  },
}))
