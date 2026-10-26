import { apiClient } from '../client'
import type { LoginRequest, RegisterRequest, User } from '../../types/auth'

export async function login(data: LoginRequest): Promise<{ user: User; message: string }> {
  await apiClient.post<{ message: string; user_id: number }>('/auth/login', data)
  const user = await apiClient.get<User>('/auth/me')
  return { user, message: 'Login successful' }
}

export function logout() {
  return apiClient.post<{ message: string }>('/auth/logout')
}

export function register(data: RegisterRequest) {
  if (data.admin_secret) {
    return apiClient.post<User>('/auth/register-admin', {
      username: data.username,
      email: data.email,
      password: data.password,
      password2: data.password,
      admin_secret: data.admin_secret,
    })
  }
  return apiClient.post<User>('/auth/register', {
    username: data.username,
    email: data.email,
    password: data.password,
    password2: data.password,
  })
}

export function getMe() {
  return apiClient.get<User>('/auth/me')
}

export function searchUsers(q: string, limit = 10) {
  return apiClient.get<Array<{ id: number; username: string }>>(
    `/auth/users/search?q=${encodeURIComponent(q)}&limit=${limit}`,
  )
}
