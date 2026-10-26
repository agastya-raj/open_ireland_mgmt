export interface User {
  id: number
  username: string
  email: string | null
  is_admin: boolean
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  admin_secret?: string
}
